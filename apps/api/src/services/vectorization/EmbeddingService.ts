import OpenAI from 'openai';
import { OPENAI_CONFIG } from '../../config/queue.config';

export interface EmbeddingResult {
  chunkId: string;
  embedding: number[];
  tokenCount: number;
}

export interface BatchEmbeddingResult {
  embeddings: EmbeddingResult[];
  totalTokens: number;
  failed: string[];
}

export class EmbeddingService {
  private client: OpenAI;
  private readonly model: string;
  private readonly batchSize: number;

  constructor(apiKey?: string) {
    const key = apiKey || process.env.OPENAI_API_KEY;
    if (!key) {
      throw new Error('OpenAI API key is required');
    }

    this.client = new OpenAI({ apiKey: key });
    this.model = OPENAI_CONFIG.EMBEDDING_MODEL;
    this.batchSize = OPENAI_CONFIG.BATCH_SIZE;
  }

  /**
   * Generate embedding for a single text
   */
  async embedText(text: string): Promise<number[]> {
    try {
      const response = await this.client.embeddings.create({
        model: this.model,
        input: text,
        encoding_format: 'float',
      });

      return response.data[0].embedding;
    } catch (error) {
      console.error('❌ Error generating embedding:', error);
      throw new Error(
        `Failed to generate embedding: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Generate embeddings for multiple chunks in batch
   */
  async embedChunks(chunks: any[]): Promise<BatchEmbeddingResult> {
    console.log(`🔮 Generating embeddings for ${chunks.length} chunks`);

    const results: EmbeddingResult[] = [];
    const failed: string[] = [];
    let totalTokens = 0;

    // Process in batches to avoid rate limits
    for (let i = 0; i < chunks.length; i += this.batchSize) {
      const batch = chunks.slice(i, i + this.batchSize);
      const batchTexts = batch.map((chunk) => chunk.content);

      try {
        console.log(
          `  Processing batch ${Math.floor(i / this.batchSize) + 1}/${Math.ceil(chunks.length / this.batchSize)}`
        );

        const response = await this.client.embeddings.create({
          model: this.model,
          input: batchTexts,
          encoding_format: 'float',
        });

        // Map embeddings back to chunks
        for (let j = 0; j < batch.length; j++) {
          results.push({
            chunkId: batch[j].id,
            embedding: response.data[j].embedding,
            tokenCount: response.usage?.total_tokens || 0,
          });
        }

        totalTokens += response.usage?.total_tokens || 0;

        // Rate limiting: wait between batches
        if (i + this.batchSize < chunks.length) {
          await this.sleep(200); // 200ms delay
        }
      } catch (error) {
        console.error(`❌ Batch ${i}-${i + batch.length} failed:`, error);

        // Try individual embeddings for this batch
        for (const chunk of batch) {
          try {
            const embedding = await this.embedText(chunk.content);
            results.push({
              chunkId: chunk.id,
              embedding,
              tokenCount: chunk.tokenCount || 0,
            });
            totalTokens += chunk.tokenCount || 0;
          } catch (chunkError) {
            failed.push(chunk.id);
          }
        }
      }
    }

    console.log(`✅ Generated ${results.length} embeddings (${failed.length} failed)`);

    return {
      embeddings: results,
      totalTokens,
      failed,
    };
  }

  /**
   * Test OpenAI connection
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await this.client.embeddings.create({
        model: this.model,
        input: 'test',
        encoding_format: 'float',
      });

      console.log(`✅ OpenAI connection successful (model: ${this.model})`);
      console.log(`   Embedding dimensions: ${response.data[0].embedding.length}`);

      return true;
    } catch (error) {
      console.error('❌ OpenAI connection failed:', error);
      return false;
    }
  }

  /**
   * Get embedding dimensions for the current model
   */
  getEmbeddingDimensions(): number {
    return OPENAI_CONFIG.EMBEDDING_DIMENSIONS;
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Estimate cost for embeddings
   * text-embedding-3-small: $0.02 per 1M tokens
   */
  estimateCost(tokenCount: number): number {
    const costPer1MTokens = 0.02;
    return (tokenCount / 1_000_000) * costPer1MTokens;
  }

  /**
   * Calculate similarity between two embeddings (cosine similarity)
   */
  cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error('Embeddings must have the same dimensions');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}
