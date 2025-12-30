import { OPENAI_CONFIG, RAG_CONFIG } from '../../config/queue.config';
import { prisma } from '../../utils/db';

export interface ChunkMetadata {
  tweetId: string;
  username: string;
  createdAt: Date;
  likes: number;
  retweets: number;
  replies: number;
  engagement: number;
  isThread: boolean;
  threadId?: string;
}

export interface ContentChunkData {
  sourceType: 'text' | 'image' | 'video_frame' | 'video_transcript';
  sourceId: string;
  profileId: string;
  content: string;
  metadata: ChunkMetadata;
  chunkIndex: number;
  tokenCount: number;
}

export class ChunkingService {
  private readonly maxChunkSize: number;
  private readonly chunkOverlap: number;
  private readonly minChunkLength: number;

  constructor() {
    this.maxChunkSize = RAG_CONFIG.CHUNK_SIZE;
    this.chunkOverlap = RAG_CONFIG.CHUNK_OVERLAP;
    this.minChunkLength = RAG_CONFIG.MIN_CHUNK_LENGTH;
  }

  /**
   * Chunk all tweets for a profile
   */
  async chunkProfile(profileId: string): Promise<ContentChunkData[]> {
    console.log(`📝 Starting chunking for profile ${profileId}`);

    // Get all unchunked tweets for this profile
    const tweets = await prisma.tweet.findMany({
      where: {
        profileId,
        vectorized: false,
      },
      include: {
        profile: {
          select: {
            username: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (tweets.length === 0) {
      console.log('⚠️  No tweets to chunk');
      return [];
    }

    const allChunks: ContentChunkData[] = [];

    for (const tweet of tweets) {
      const chunks = this.chunkTweet(tweet);
      allChunks.push(...chunks);
    }

    console.log(`✅ Created ${allChunks.length} chunks from ${tweets.length} tweets`);

    return allChunks;
  }

  /**
   * Chunk a single tweet
   */
  chunkTweet(tweet: any): ContentChunkData[] {
    const text = tweet.text;
    const username = tweet.profile?.username || 'unknown';

    // For single tweets (most common case), create one chunk
    if (!tweet.isThread && text.length <= this.maxChunkSize) {
      return [
        {
          sourceType: 'text',
          sourceId: tweet.id,
          profileId: tweet.profileId,
          content: text,
          metadata: this.buildMetadata(tweet, username),
          chunkIndex: 0,
          tokenCount: this.estimateTokens(text),
        },
      ];
    }

    // For threads or long tweets, split into chunks
    return this.splitIntoChunks(text, tweet, username);
  }

  /**
   * Split text into overlapping chunks
   */
  private splitIntoChunks(text: string, tweet: any, username: string): ContentChunkData[] {
    const chunks: ContentChunkData[] = [];

    // Split by sentences for better semantic boundaries
    const sentences = this.splitIntoSentences(text);

    let currentChunk = '';
    let chunkIndex = 0;

    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i];
      const potentialChunk = currentChunk + (currentChunk ? ' ' : '') + sentence;

      // Check if adding this sentence would exceed max size
      if (this.estimateTokens(potentialChunk) > this.maxChunkSize && currentChunk) {
        // Save current chunk
        if (currentChunk.length >= this.minChunkLength) {
          chunks.push({
            sourceType: 'text',
            sourceId: tweet.id,
            profileId: tweet.profileId,
            content: currentChunk,
            metadata: this.buildMetadata(tweet, username),
            chunkIndex,
            tokenCount: this.estimateTokens(currentChunk),
          });
          chunkIndex++;
        }

        // Start new chunk with overlap
        currentChunk = this.createOverlappingChunk(sentences, i);
      } else {
        currentChunk = potentialChunk;
      }
    }

    // Add final chunk
    if (currentChunk.length >= this.minChunkLength) {
      chunks.push({
        sourceType: 'text',
        sourceId: tweet.id,
        profileId: tweet.profileId,
        content: currentChunk,
        metadata: this.buildMetadata(tweet, username),
        chunkIndex,
        tokenCount: this.estimateTokens(currentChunk),
      });
    }

    return chunks.length > 0 ? chunks : [
      {
        sourceType: 'text',
        sourceId: tweet.id,
        profileId: tweet.profileId,
        content: text,
        metadata: this.buildMetadata(tweet, username),
        chunkIndex: 0,
        tokenCount: this.estimateTokens(text),
      },
    ];
  }

  /**
   * Split text into sentences
   */
  private splitIntoSentences(text: string): string[] {
    // Simple sentence splitting (can be improved with NLP)
    return text
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }

  /**
   * Create overlapping chunk for context continuity
   */
  private createOverlappingChunk(sentences: string[], startIndex: number): string {
    // Include previous sentences for overlap
    const overlapSentences = Math.max(
      0,
      Math.min(2, startIndex) // Include up to 2 previous sentences
    );

    const start = Math.max(0, startIndex - overlapSentences);
    return sentences.slice(start, startIndex + 1).join(' ');
  }

  /**
   * Build metadata for a chunk
   */
  private buildMetadata(tweet: any, username: string): ChunkMetadata {
    const engagement = (tweet.likes || 0) + (tweet.retweets || 0) + (tweet.replies || 0);

    return {
      tweetId: tweet.tweetId,
      username,
      createdAt: tweet.createdAt,
      likes: tweet.likes || 0,
      retweets: tweet.retweets || 0,
      replies: tweet.replies || 0,
      engagement,
      isThread: tweet.isThread || false,
      threadId: tweet.threadId,
    };
  }

  /**
   * Estimate token count (rough approximation: 1 token ≈ 4 characters)
   */
  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  /**
   * Save chunks to database
   */
  async saveChunks(chunks: ContentChunkData[]): Promise<number> {
    console.log(`💾 Saving ${chunks.length} chunks to database`);

    let savedCount = 0;

    for (const chunk of chunks) {
      try {
        await prisma.contentChunk.create({
          data: {
            sourceType: chunk.sourceType,
            sourceId: chunk.sourceId,
            profileId: chunk.profileId,
            content: chunk.content,
            metadata: chunk.metadata as any,
            chunkIndex: chunk.chunkIndex,
            tokenCount: chunk.tokenCount,
            vectorized: false,
          },
        });
        savedCount++;
      } catch (error) {
        console.warn(`⚠️  Failed to save chunk:`, error);
      }
    }

    console.log(`✅ Saved ${savedCount}/${chunks.length} chunks`);

    return savedCount;
  }

  /**
   * Get chunks ready for vectorization
   */
  async getChunksToVectorize(profileId: string, limit: number = 100): Promise<any[]> {
    return prisma.contentChunk.findMany({
      where: {
        profileId,
        vectorized: false,
      },
      take: limit,
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  /**
   * Mark chunks as vectorized
   */
  async markChunksVectorized(chunkIds: string[]): Promise<void> {
    await prisma.contentChunk.updateMany({
      where: {
        id: {
          in: chunkIds,
        },
      },
      data: {
        vectorized: true,
      },
    });
  }
}
