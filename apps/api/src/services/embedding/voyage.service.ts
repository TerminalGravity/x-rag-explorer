import axios, { AxiosInstance } from 'axios';

/**
 * Voyage AI Multimodal Embedding Service
 *
 * Integrates with Voyage-multimodal-3 API for unified text and image embeddings.
 *
 * Key Features:
 * - 1536-dimension embeddings for text and images
 * - Batch processing (max 128 inputs per request)
 * - Rate limiting handling (300 RPM, 5M tokens/min)
 * - Cost tracking ($0.12 per 1M tokens)
 * - Exponential backoff retry logic
 *
 * API Docs: https://docs.voyageai.com/docs/embeddings
 */

interface VoyageEmbeddingResponse {
  data: Array<{
    embedding: number[];
    index: number;
  }>;
  model: string;
  usage: {
    total_tokens: number;
  };
}

interface TextInput {
  type: 'text';
  content: string;
}

interface ImageInput {
  type: 'image';
  url?: string;      // Image URL
  base64?: string;   // Base64-encoded image
}

type EmbeddingInput = TextInput | ImageInput;

interface EmbeddingResult {
  embedding: number[];
  index: number;
  tokensUsed: number;
}

export class VoyageEmbeddingService {
  private client: AxiosInstance;
  private model = 'voyage-multimodal-3';
  private maxBatchSize = 128;
  private maxRetries = 3;
  private baseDelay = 1000; // 1 second

  constructor(apiKey: string) {
    if (!apiKey) {
      throw new Error('Voyage API key is required');
    }

    this.client = axios.create({
      baseURL: 'https://api.voyageai.com/v1',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 60000, // 60 second timeout
    });
  }

  /**
   * Embed text content (tweets, transcriptions, etc.)
   *
   * @param texts - Array of text strings to embed
   * @param inputType - 'document' for storage, 'query' for search
   * @returns Array of embeddings with usage stats
   */
  async embedTexts(
    texts: string[],
    inputType: 'document' | 'query' = 'document'
  ): Promise<EmbeddingResult[]> {
    if (texts.length === 0) {
      return [];
    }

    if (texts.length > this.maxBatchSize) {
      throw new Error(
        `Batch size ${texts.length} exceeds maximum of ${this.maxBatchSize}`
      );
    }

    const response = await this.makeRequest<VoyageEmbeddingResponse>({
      input: texts,
      model: this.model,
      input_type: inputType,
    });

    return this.processResponse(response);
  }

  /**
   * Embed images (tweet images, video frames)
   *
   * @param images - Array of image URLs or base64 strings
   * @param inputType - 'document' for storage, 'query' for search (usually document)
   * @returns Array of embeddings with usage stats
   */
  async embedImages(
    images: Array<{ url?: string; base64?: string }>,
    inputType: 'document' | 'query' = 'document'
  ): Promise<EmbeddingResult[]> {
    if (images.length === 0) {
      return [];
    }

    if (images.length > this.maxBatchSize) {
      throw new Error(
        `Batch size ${images.length} exceeds maximum of ${this.maxBatchSize}`
      );
    }

    // Format images for API
    const formattedImages = images.map((img) => {
      if (img.base64) {
        return { image: img.base64 };
      } else if (img.url) {
        return { image_url: img.url };
      } else {
        throw new Error('Image must have either url or base64 property');
      }
    });

    const response = await this.makeRequest<VoyageEmbeddingResponse>({
      input: formattedImages,
      model: this.model,
      input_type: inputType,
    });

    return this.processResponse(response);
  }

  /**
   * Embed mixed content (text + images) in a single batch
   *
   * @param inputs - Array of text or image inputs
   * @param inputType - 'document' or 'query'
   * @returns Array of embeddings maintaining input order
   */
  async embedMixed(
    inputs: EmbeddingInput[],
    inputType: 'document' | 'query' = 'document'
  ): Promise<EmbeddingResult[]> {
    if (inputs.length === 0) {
      return [];
    }

    if (inputs.length > this.maxBatchSize) {
      throw new Error(
        `Batch size ${inputs.length} exceeds maximum of ${this.maxBatchSize}`
      );
    }

    // Format inputs for API
    const formattedInputs = inputs.map((input) => {
      if (input.type === 'text') {
        return input.content;
      } else {
        if (input.base64) {
          return { image: input.base64 };
        } else if (input.url) {
          return { image_url: input.url };
        } else {
          throw new Error('Image input must have either url or base64 property');
        }
      }
    });

    const response = await this.makeRequest<VoyageEmbeddingResponse>({
      input: formattedInputs,
      model: this.model,
      input_type: inputType,
    });

    return this.processResponse(response);
  }

  /**
   * Process batches automatically for large datasets
   *
   * @param inputs - Large array of inputs (will be split into batches)
   * @param inputType - 'document' or 'query'
   * @returns All embeddings concatenated in order
   */
  async embedBatch(
    inputs: EmbeddingInput[],
    inputType: 'document' | 'query' = 'document',
    onProgress?: (processed: number, total: number) => void
  ): Promise<EmbeddingResult[]> {
    const results: EmbeddingResult[] = [];
    let processed = 0;

    for (let i = 0; i < inputs.length; i += this.maxBatchSize) {
      const batch = inputs.slice(i, i + this.maxBatchSize);
      const batchResults = await this.embedMixed(batch, inputType);

      // Adjust indices to maintain global order
      batchResults.forEach((result) => {
        result.index = i + result.index;
      });

      results.push(...batchResults);
      processed += batch.length;

      if (onProgress) {
        onProgress(processed, inputs.length);
      }

      // Rate limiting: add delay between batches
      if (i + this.maxBatchSize < inputs.length) {
        await this.delay(200); // 200ms between batches (well under 300 RPM)
      }
    }

    return results;
  }

  /**
   * Make API request with exponential backoff retry
   */
  private async makeRequest<T>(
    payload: any,
    retryCount = 0
  ): Promise<T> {
    try {
      const response = await this.client.post('/embeddings', payload);
      return response.data;
    } catch (error: any) {
      // Handle rate limiting (429) and server errors (5xx)
      if (
        retryCount < this.maxRetries &&
        (error.response?.status === 429 || error.response?.status >= 500)
      ) {
        const delay = this.baseDelay * Math.pow(2, retryCount);
        console.warn(
          `Voyage API error ${error.response?.status}, retrying in ${delay}ms... (attempt ${retryCount + 1}/${this.maxRetries})`
        );
        await this.delay(delay);
        return this.makeRequest<T>(payload, retryCount + 1);
      }

      // Re-throw non-retryable errors
      throw new Error(
        `Voyage API request failed: ${error.response?.data?.message || error.message}`
      );
    }
  }

  /**
   * Process API response and extract embeddings
   */
  private processResponse(response: VoyageEmbeddingResponse): EmbeddingResult[] {
    const tokensPerEmbedding = Math.ceil(
      response.usage.total_tokens / response.data.length
    );

    return response.data.map((item) => ({
      embedding: item.embedding,
      index: item.index,
      tokensUsed: tokensPerEmbedding,
    }));
  }

  /**
   * Helper: Delay execution
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Calculate estimated cost for token usage
   *
   * @param tokens - Total tokens used
   * @returns Cost in USD
   */
  static calculateCost(tokens: number): number {
    return (tokens / 1_000_000) * 0.12; // $0.12 per 1M tokens
  }
}

// Singleton instance
let voyageService: VoyageEmbeddingService | null = null;

export function getVoyageService(apiKey?: string): VoyageEmbeddingService {
  if (!voyageService) {
    const key = apiKey || process.env.VOYAGE_API_KEY;
    if (!key) {
      throw new Error('VOYAGE_API_KEY environment variable is required');
    }
    voyageService = new VoyageEmbeddingService(key);
  }
  return voyageService;
}
