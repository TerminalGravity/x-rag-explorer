import { PrismaClient } from '@prisma/client';
import OpenAI from 'openai';
import { getPgVectorService, PgVectorService } from '../vector/pgvector.service';
import { getVoyageService, VoyageEmbeddingService } from '../embedding/voyage.service';

/**
 * RAG (Retrieval-Augmented Generation) Service
 *
 * Orchestrates the complete RAG pipeline:
 * 1. Embed user query using Voyage-multimodal-3
 * 2. Search pgvector for similar content (text, images, video)
 * 3. Build context with source citations
 * 4. Generate response using OpenAI with streaming
 * 5. Return async iterator for real-time streaming to client
 *
 * Supports multi-profile filtering for analyzing multiple X accounts simultaneously.
 */

interface RAGQueryOptions {
  profileIds?: string[];       // Filter by specific profiles
  sourceTypes?: string[];       // Filter by content type
  topK?: number;                // Number of results to retrieve (default: 20)
  maxContextTokens?: number;    // Max tokens for context (default: 4000)
  temperature?: number;         // LLM temperature (default: 0.7)
  model?: string;               // OpenAI model (default: gpt-4-turbo-preview)
}

interface ContextSource {
  id: string;
  type: string;
  content: string;
  similarity: number;
  metadata: {
    username?: string;
    tweetId?: string;
    createdAt?: string;
    likes?: number;
    [key: string]: any;
  };
}

interface RAGResponse {
  stream: AsyncIterable<string>;
  sources: ContextSource[];
}

export class RAGService {
  private prisma: PrismaClient;
  private openai: OpenAI;
  private vectorService: PgVectorService;
  private embeddingService: VoyageEmbeddingService;

  constructor(
    prisma: PrismaClient,
    openaiApiKey: string,
    voyageApiKey?: string
  ) {
    if (!openaiApiKey) {
      throw new Error('OpenAI API key is required');
    }

    this.prisma = prisma;
    this.openai = new OpenAI({ apiKey: openaiApiKey });
    this.vectorService = getPgVectorService(prisma);
    this.embeddingService = getVoyageService(voyageApiKey);
  }

  /**
   * Query the RAG system with streaming response
   *
   * @param query - User's question
   * @param options - Query options (profiles, filters, etc.)
   * @returns Async iterable stream and source citations
   */
  async query(
    query: string,
    options: RAGQueryOptions = {}
  ): Promise<RAGResponse> {
    const {
      profileIds,
      sourceTypes,
      topK = 20,
      maxContextTokens = 4000,
      temperature = 0.7,
      model = 'gpt-4-turbo-preview',
    } = options;

    // Step 1: Embed the query
    console.log('🔍 Embedding query...');
    const [queryEmbeddingResult] = await this.embeddingService.embedTexts(
      [query],
      'query' // Important: use 'query' input type for search
    );

    // Step 2: Search vector database
    console.log('🔎 Searching vector database...');
    const searchResults = await this.vectorService.similaritySearch(
      queryEmbeddingResult.embedding,
      {
        profileIds,
        sourceTypes,
        limit: topK,
        minSimilarity: 0.5, // Filter out low-relevance results
      }
    );

    console.log(`📊 Found ${searchResults.length} relevant results`);

    if (searchResults.length === 0) {
      throw new Error('No relevant content found. Try adding more profiles or adjusting the query.');
    }

    // Step 3: Build context and collect sources
    const { context, sources } = await this.buildContext(
      searchResults,
      maxContextTokens
    );

    // Step 4: Generate streaming response
    console.log('🤖 Generating response...');
    const stream = this.generateStreamingResponse(query, context, {
      temperature,
      model,
    });

    return {
      stream,
      sources,
    };
  }

  /**
   * Build context string from search results with source citations
   */
  private async buildContext(
    searchResults: any[],
    maxTokens: number
  ): Promise<{ context: string; sources: ContextSource[] }> {
    const sources: ContextSource[] = [];
    const contextParts: string[] = [];
    let totalTokens = 0;
    const avgTokensPerChar = 0.25; // Rough estimate: 4 chars per token

    for (let i = 0; i < searchResults.length; i++) {
      const result = searchResults[i];

      // Estimate tokens for this chunk
      const estimatedTokens = Math.ceil(result.content.length * avgTokensPerChar);

      // Stop if we exceed max tokens
      if (totalTokens + estimatedTokens > maxTokens) {
        console.log(`⚠️  Reached max context tokens (${maxTokens}), using ${i} sources`);
        break;
      }

      // Format source citation
      const metadata = result.metadata || {};
      const sourceNumber = i + 1;

      let citation = `[${sourceNumber}] `;

      // Add source type
      citation += `${result.sourceType.toUpperCase()} | `;

      // Add username if available
      if (metadata.username) {
        citation += `@${metadata.username} | `;
      }

      // Add date if available
      if (metadata.createdAt) {
        const date = new Date(metadata.createdAt).toLocaleDateString();
        citation += `${date} | `;
      }

      // Add engagement if available
      if (metadata.likes !== undefined) {
        citation += `${metadata.likes} likes | `;
      }

      citation += `(similarity: ${(result.similarity * 100).toFixed(1)}%)`;

      // Build context entry
      let contentPreview = result.content;

      // For images/videos, add descriptive note
      if (result.sourceType === 'image') {
        contentPreview = `[Image: ${result.content}]`;
      } else if (result.sourceType === 'video_frame') {
        contentPreview = `[Video frame: ${result.content}]`;
      }

      contextParts.push(`${citation}\n${contentPreview}\n`);

      // Track source for citation
      sources.push({
        id: result.id,
        type: result.sourceType,
        content: result.content,
        similarity: result.similarity,
        metadata,
      });

      totalTokens += estimatedTokens;
    }

    const context = contextParts.join('\n---\n\n');
    return { context, sources };
  }

  /**
   * Generate streaming response from OpenAI
   */
  private async *generateStreamingResponse(
    query: string,
    context: string,
    options: {
      temperature: number;
      model: string;
    }
  ): AsyncIterable<string> {
    const systemPrompt = `You are an AI assistant analyzing X (Twitter) profiles using a multimodal RAG system.

You have access to tweets (text), images, video frames, and video transcriptions from the selected profiles.

When answering questions:
1. Cite sources using [1], [2], etc. referring to the provided context
2. Synthesize information across multiple tweets and media types
3. Note when visual content (images/video) provides additional context
4. Be specific about dates, engagement metrics, and usernames when relevant
5. If the context doesn't fully answer the question, acknowledge limitations

The context below contains the most relevant content from the vector database:`;

    const userPrompt = `Context from vector database:

${context}

---

Question: ${query}

Provide a comprehensive answer based on the context above. Cite sources using [1], [2], etc.`;

    const stream = await this.openai.chat.completions.create({
      model: options.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: options.temperature,
      stream: true,
      max_tokens: 2000,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        yield content;
      }
    }
  }

  /**
   * Get available profiles for querying
   */
  async getAvailableProfiles(): Promise<Array<{
    id: string;
    username: string;
    displayName: string | null;
    vectorizedChunks: number;
  }>> {
    const profiles = await this.prisma.profile.findMany({
      where: {
        vectorizedAt: { not: null },
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        _count: {
          select: {
            contentChunks: {
              where: { vectorized: true },
            },
          },
        },
      },
    });

    return profiles.map((profile) => ({
      id: profile.id,
      username: profile.username,
      displayName: profile.displayName,
      vectorizedChunks: profile._count.contentChunks,
    }));
  }

  /**
   * Search for similar content without generating a response
   * (useful for debugging or browsing)
   */
  async searchOnly(
    query: string,
    options: Omit<RAGQueryOptions, 'temperature' | 'model'>
  ): Promise<ContextSource[]> {
    const { profileIds, sourceTypes, topK = 20 } = options;

    // Embed query
    const [queryEmbeddingResult] = await this.embeddingService.embedTexts(
      [query],
      'query'
    );

    // Search
    const searchResults = await this.vectorService.similaritySearch(
      queryEmbeddingResult.embedding,
      { profileIds, sourceTypes, limit: topK, minSimilarity: 0.5 }
    );

    // Return as sources
    return searchResults.map((result) => ({
      id: result.id,
      type: result.sourceType,
      content: result.content,
      similarity: result.similarity,
      metadata: result.metadata || {},
    }));
  }
}

// Singleton instance
let ragService: RAGService | null = null;

export function getRAGService(
  prisma: PrismaClient,
  openaiApiKey?: string,
  voyageApiKey?: string
): RAGService {
  if (!ragService) {
    const openaiKey = openaiApiKey || process.env.OPENAI_API_KEY;
    if (!openaiKey) {
      throw new Error('OPENAI_API_KEY environment variable is required');
    }
    ragService = new RAGService(prisma, openaiKey, voyageApiKey);
  }
  return ragService;
}
