import OpenAI from 'openai';
import { OPENAI_CONFIG, RAG_CONFIG } from '../../config/queue.config';
import { EmbeddingService } from '../vectorization/EmbeddingService';
import { VectorStore, VectorQueryResult } from '../vectorization/VectorStore';

export interface RAGQueryInput {
  query: string;
  profileIds?: string[];
  topK?: number;
  minSimilarity?: number;
  dateRange?: {
    start: Date;
    end: Date;
  };
  stream?: boolean;
}

export interface RAGSource {
  tweetId: string;
  text: string;
  username: string;
  createdAt: Date;
  similarity: number;
  engagement: number;
  url: string;
}

export interface RAGResponse {
  answer: string;
  sources: RAGSource[];
  confidence: number;
  tokensUsed?: number;
  model: string;
}

export class RAGPipeline {
  private openai: OpenAI;
  private embeddingService: EmbeddingService;
  private vectorStore: VectorStore;
  private readonly model: string;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OpenAI API key is required');
    }

    this.openai = new OpenAI({ apiKey });
    this.embeddingService = new EmbeddingService(apiKey);
    this.vectorStore = new VectorStore();
    this.model = OPENAI_CONFIG.CHAT_MODEL;
  }

  /**
   * Main RAG query method
   */
  async query(input: RAGQueryInput): Promise<RAGResponse> {
    console.log(`🤖 Processing RAG query: "${input.query}"`);

    // Step 1: Embed the query
    console.log('  1️⃣  Embedding query...');
    const queryEmbedding = await this.embeddingService.embedText(input.query);

    // Step 2: Retrieve relevant chunks from vector store
    console.log('  2️⃣  Retrieving relevant content...');
    const results = await this.retrieve(queryEmbedding, input);

    // Step 3: Filter by similarity threshold
    const minSimilarity = input.minSimilarity || RAG_CONFIG.SIMILARITY_THRESHOLD;
    const filteredResults = results.filter((r) => r.score >= minSimilarity);

    if (filteredResults.length === 0) {
      return {
        answer: "I don't have enough relevant information to answer that question based on the available tweets.",
        sources: [],
        confidence: 0,
        model: this.model,
      };
    }

    console.log(`  3️⃣  Found ${filteredResults.length} relevant chunks`);

    // Step 4: Build context from retrieved chunks
    const context = this.buildContext(filteredResults);
    const sources = this.buildSources(filteredResults);

    // Step 5: Generate answer using GPT-5.2
    console.log('  4️⃣  Generating answer with GPT-5.2...');
    const answer = await this.generate(input.query, context, sources);

    // Step 6: Calculate confidence based on similarity scores
    const confidence = this.calculateConfidence(filteredResults);

    console.log(`✅ RAG query complete (confidence: ${(confidence * 100).toFixed(1)}%)`);

    return {
      answer,
      sources,
      confidence,
      model: this.model,
    };
  }

  /**
   * Stream RAG response (for real-time chat)
   */
  async *queryStream(input: RAGQueryInput): AsyncGenerator<string> {
    // Step 1-4: Same as query method
    const queryEmbedding = await this.embeddingService.embedText(input.query);
    const results = await this.retrieve(queryEmbedding, input);
    const minSimilarity = input.minSimilarity || RAG_CONFIG.SIMILARITY_THRESHOLD;
    const filteredResults = results.filter((r) => r.score >= minSimilarity);

    if (filteredResults.length === 0) {
      yield "I don't have enough relevant information to answer that question.";
      return;
    }

    const context = this.buildContext(filteredResults);
    const sources = this.buildSources(filteredResults);

    // Step 5: Stream answer from GPT-5.2
    const stream = await this.openai.chat.completions.create({
      model: this.model,
      messages: [
        {
          role: 'system',
          content: this.buildSystemPrompt(),
        },
        {
          role: 'user',
          content: this.buildUserPrompt(input.query, context, sources),
        },
      ],
      temperature: OPENAI_CONFIG.TEMPERATURE,
      max_tokens: OPENAI_CONFIG.MAX_TOKENS,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        yield content;
      }
    }
  }

  /**
   * Retrieve relevant chunks from vector store
   */
  private async retrieve(
    queryEmbedding: number[],
    input: RAGQueryInput
  ): Promise<VectorQueryResult[]> {
    const topK = input.topK || RAG_CONFIG.TOP_K;

    // Query based on filters
    if (input.profileIds && input.profileIds.length > 0) {
      return this.vectorStore.queryByProfiles(queryEmbedding, input.profileIds, topK);
    }

    if (input.dateRange) {
      return this.vectorStore.queryByDateRange(
        queryEmbedding,
        input.dateRange.start,
        input.dateRange.end,
        topK
      );
    }

    // Default: query all vectors
    return this.vectorStore.query(queryEmbedding, { topK });
  }

  /**
   * Build context string from retrieved chunks
   */
  private buildContext(results: VectorQueryResult[]): string {
    return results
      .map((result, index) => {
        const metadata = result.metadata;
        const date = new Date(metadata.createdAt).toLocaleDateString();
        return `[${index + 1}] @${metadata.username} (${date}, ${metadata.engagement} engagements):
"${metadata.text}"`;
      })
      .join('\n\n');
  }

  /**
   * Build sources array from retrieved chunks
   */
  private buildSources(results: VectorQueryResult[]): RAGSource[] {
    return results.map((result) => ({
      tweetId: result.metadata.tweetId,
      text: result.metadata.text,
      username: result.metadata.username,
      createdAt: new Date(result.metadata.createdAt),
      similarity: result.score,
      engagement: result.metadata.engagement,
      url: `https://twitter.com/${result.metadata.username}/status/${result.metadata.tweetId}`,
    }));
  }

  /**
   * Generate answer using GPT-5.2
   */
  private async generate(query: string, context: string, sources: RAGSource[]): Promise<string> {
    const response = await this.openai.chat.completions.create({
      model: this.model,
      messages: [
        {
          role: 'system',
          content: this.buildSystemPrompt(),
        },
        {
          role: 'user',
          content: this.buildUserPrompt(query, context, sources),
        },
      ],
      temperature: OPENAI_CONFIG.TEMPERATURE,
      max_tokens: OPENAI_CONFIG.MAX_TOKENS,
    });

    return response.choices[0]?.message?.content || 'Unable to generate response';
  }

  /**
   * Build system prompt
   */
  private buildSystemPrompt(): string {
    return `You are an AI assistant analyzing X (Twitter) profiles using GPT-5.2.

Your role:
- Answer questions based ONLY on the provided tweet context
- Cite specific tweets using their reference numbers [1], [2], etc.
- Synthesize information across multiple tweets when relevant
- Be concise but comprehensive
- If the context doesn't contain relevant information, say so explicitly

Guidelines:
- Quote directly from tweets when appropriate
- Consider engagement metrics (likes, retweets) as signals of importance
- Note patterns or trends across tweets
- Maintain objectivity - present what the tweets say, not your interpretation`;
  }

  /**
   * Build user prompt with context
   */
  private buildUserPrompt(query: string, context: string, sources: RAGSource[]): string {
    return `Context from relevant tweets:

${context}

Question: ${query}

Instructions:
- Base your answer ONLY on the tweets provided above
- Cite specific tweet numbers [1], [2], etc. when referencing information
- If multiple tweets discuss the topic, synthesize the information
- If the context doesn't answer the question, state that clearly
- Keep your response focused and relevant

Answer:`;
  }

  /**
   * Calculate confidence score based on similarity scores
   */
  private calculateConfidence(results: VectorQueryResult[]): number {
    if (results.length === 0) return 0;

    // Average of top similarities, weighted by rank
    let weightedSum = 0;
    let totalWeight = 0;

    results.forEach((result, index) => {
      const weight = 1 / (index + 1); // Higher weight for top results
      weightedSum += result.score * weight;
      totalWeight += weight;
    });

    return weightedSum / totalWeight;
  }

  /**
   * Test RAG pipeline
   */
  async test(): Promise<boolean> {
    try {
      console.log('🧪 Testing RAG pipeline...');

      // Test embedding service
      console.log('  Testing embedding service...');
      const isEmbeddingOk = await this.embeddingService.testConnection();
      if (!isEmbeddingOk) {
        console.error('  ❌ Embedding service failed');
        return false;
      }

      // Test vector store
      console.log('  Testing vector store...');
      const isVectorStoreOk = await this.vectorStore.testConnection();
      if (!isVectorStoreOk) {
        console.error('  ❌ Vector store failed');
        return false;
      }

      // Test chat completion
      console.log('  Testing chat completion...');
      const response = await this.openai.chat.completions.create({
        model: this.model,
        messages: [{ role: 'user', content: 'Hello' }],
        max_tokens: 10,
      });

      if (!response.choices[0]?.message?.content) {
        console.error('  ❌ Chat completion failed');
        return false;
      }

      console.log('✅ RAG pipeline test successful');
      return true;
    } catch (error) {
      console.error('❌ RAG pipeline test failed:', error);
      return false;
    }
  }
}
