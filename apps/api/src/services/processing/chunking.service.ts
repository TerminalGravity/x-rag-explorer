import { PrismaClient } from '@prisma/client';

/**
 * Content Chunking Service
 *
 * Processes scraped content into chunks ready for embedding:
 * - Text: 512-token chunks with 50-token overlap
 * - Images: One chunk per image (URL reference)
 * - Video frames: One chunk per frame
 * - Video transcripts: Chunked like text
 *
 * Creates ContentChunk records for vectorization.
 */

interface ChunkOptions {
  maxTokens?: number;
  overlapTokens?: number;
}

interface TextChunk {
  content: string;
  tokenCount: number;
  chunkIndex: number;
}

export class ChunkingService {
  private prisma: PrismaClient;
  private defaultMaxTokens = 512;
  private defaultOverlap = 50;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Process all content for a profile into chunks
   *
   * @param profileId - Profile to process
   * @returns Number of chunks created
   */
  async processProfile(profileId: string): Promise<{
    textChunks: number;
    imageChunks: number;
    videoChunks: number;
  }> {
    console.log(`📝 Processing content for profile ${profileId}`);

    let textChunks = 0;
    let imageChunks = 0;
    let videoChunks = 0;

    // Process text from tweets
    textChunks += await this.processTweetText(profileId);

    // Process images
    imageChunks += await this.processTweetImages(profileId);

    // Process video transcriptions (if available)
    videoChunks += await this.processVideoTranscripts(profileId);

    console.log(
      `✅ Created ${textChunks} text chunks, ${imageChunks} image chunks, ${videoChunks} video chunks`
    );

    return { textChunks, imageChunks, videoChunks };
  }

  /**
   * Process tweet text into chunks
   */
  private async processTweetText(profileId: string): Promise<number> {
    // Get all tweets for the profile that haven't been chunked
    const tweets = await this.prisma.tweet.findMany({
      where: {
        profileId,
        // Only process tweets that don't have chunks yet
        NOT: {
          id: {
            in: (
              await this.prisma.contentChunk.findMany({
                where: {
                  profileId,
                  sourceType: 'text',
                },
                select: { sourceId: true },
              })
            ).map((c) => c.sourceId),
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    let chunksCreated = 0;

    for (const tweet of tweets) {
      // Skip empty tweets
      if (!tweet.text || tweet.text.trim().length === 0) continue;

      // Chunk the tweet text
      const chunks = this.chunkText(tweet.text);

      // Create ContentChunk records
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];

        await this.prisma.contentChunk.create({
          data: {
            sourceType: 'text',
            sourceId: tweet.id,
            profileId,
            content: chunk.content,
            chunkIndex: chunk.chunkIndex,
            tokenCount: chunk.tokenCount,
            metadata: {
              tweetId: tweet.tweetId,
              createdAt: tweet.createdAt.toISOString(),
              likes: tweet.likes,
              retweets: tweet.retweets,
              isThread: tweet.isThread,
              threadId: tweet.threadId,
            },
          },
        });

        chunksCreated++;
      }
    }

    return chunksCreated;
  }

  /**
   * Process tweet images into chunks
   */
  private async processTweetImages(profileId: string): Promise<number> {
    // Get all images for the profile's tweets
    const images = await this.prisma.tweetImage.findMany({
      where: {
        tweet: { profileId },
        vectorized: false,
      },
      include: {
        tweet: true,
      },
    });

    let chunksCreated = 0;

    for (const image of images) {
      // Check if chunk already exists
      const existingChunk = await this.prisma.contentChunk.findFirst({
        where: {
          sourceType: 'image',
          sourceId: image.id,
        },
      });

      if (existingChunk) continue;

      // Create chunk with image URL
      await this.prisma.contentChunk.create({
        data: {
          sourceType: 'image',
          sourceId: image.id,
          profileId,
          content: image.imageUrl,
          chunkIndex: 0,
          tokenCount: 50, // Estimated token cost for image
          metadata: {
            tweetId: image.tweet.tweetId,
            createdAt: image.tweet.createdAt.toISOString(),
            likes: image.tweet.likes,
            altText: image.altText,
            width: image.width,
            height: image.height,
            position: image.position,
          },
        },
      });

      chunksCreated++;
    }

    return chunksCreated;
  }

  /**
   * Process video transcriptions into chunks
   */
  private async processVideoTranscripts(profileId: string): Promise<number> {
    // Get all transcribed videos for the profile's tweets
    const videos = await this.prisma.tweetVideo.findMany({
      where: {
        tweet: { profileId },
        transcribed: true,
        transcription: { not: null },
      },
      include: {
        tweet: true,
      },
    });

    let chunksCreated = 0;

    for (const video of videos) {
      if (!video.transcription) continue;

      // Check if already chunked
      const existingChunk = await this.prisma.contentChunk.findFirst({
        where: {
          sourceType: 'video_transcript',
          sourceId: video.id,
        },
      });

      if (existingChunk) continue;

      // Chunk the transcription
      const chunks = this.chunkText(video.transcription);

      // Create chunks
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];

        await this.prisma.contentChunk.create({
          data: {
            sourceType: 'video_transcript',
            sourceId: video.id,
            profileId,
            content: chunk.content,
            chunkIndex: chunk.chunkIndex,
            tokenCount: chunk.tokenCount,
            metadata: {
              tweetId: video.tweet.tweetId,
              createdAt: video.tweet.createdAt.toISOString(),
              likes: video.tweet.likes,
              videoUrl: video.videoUrl,
              duration: video.duration,
            },
          },
        });

        chunksCreated++;
      }
    }

    return chunksCreated;
  }

  /**
   * Chunk text into overlapping segments
   *
   * @param text - Text to chunk
   * @param options - Chunking options
   * @returns Array of text chunks
   */
  private chunkText(
    text: string,
    options: ChunkOptions = {}
  ): TextChunk[] {
    const maxTokens = options.maxTokens || this.defaultMaxTokens;
    const overlapTokens = options.overlapTokens || this.defaultOverlap;

    // Simple tokenization: ~4 characters per token (approximation)
    const charsPerToken = 4;
    const maxChars = maxTokens * charsPerToken;
    const overlapChars = overlapTokens * charsPerToken;

    // If text is short enough, return as single chunk
    if (text.length <= maxChars) {
      return [
        {
          content: text,
          tokenCount: Math.ceil(text.length / charsPerToken),
          chunkIndex: 0,
        },
      ];
    }

    const chunks: TextChunk[] = [];
    let startIndex = 0;
    let chunkIndex = 0;

    while (startIndex < text.length) {
      const endIndex = Math.min(startIndex + maxChars, text.length);

      // Try to break at sentence boundary
      let chunkEnd = endIndex;
      if (endIndex < text.length) {
        // Look for sentence ending punctuation
        const searchText = text.substring(startIndex, endIndex);
        const lastSentenceEnd = Math.max(
          searchText.lastIndexOf('. '),
          searchText.lastIndexOf('! '),
          searchText.lastIndexOf('? '),
          searchText.lastIndexOf('\n')
        );

        if (lastSentenceEnd > maxChars * 0.7) {
          // Only use sentence boundary if we're at least 70% through
          chunkEnd = startIndex + lastSentenceEnd + 1;
        }
      }

      const chunkText = text.substring(startIndex, chunkEnd).trim();

      if (chunkText.length > 0) {
        chunks.push({
          content: chunkText,
          tokenCount: Math.ceil(chunkText.length / charsPerToken),
          chunkIndex,
        });
        chunkIndex++;
      }

      // Move start index forward, with overlap
      startIndex = chunkEnd - overlapChars;

      // Ensure we make progress
      if (startIndex <= chunks[chunks.length - 1]?.content.length || 0) {
        startIndex = chunkEnd;
      }
    }

    return chunks;
  }

  /**
   * Get chunking statistics for a profile
   */
  async getChunkingStats(profileId: string): Promise<{
    totalChunks: number;
    bySourceType: Record<string, number>;
    vectorized: number;
    pending: number;
  }> {
    const chunks = await this.prisma.contentChunk.findMany({
      where: { profileId },
    });

    const bySourceType: Record<string, number> = {};
    let vectorized = 0;

    for (const chunk of chunks) {
      bySourceType[chunk.sourceType] = (bySourceType[chunk.sourceType] || 0) + 1;
      if (chunk.vectorized) vectorized++;
    }

    return {
      totalChunks: chunks.length,
      bySourceType,
      vectorized,
      pending: chunks.length - vectorized,
    };
  }

  /**
   * Delete all chunks for a profile (cleanup)
   */
  async deleteProfileChunks(profileId: string): Promise<number> {
    const result = await this.prisma.contentChunk.deleteMany({
      where: { profileId },
    });

    return result.count;
  }
}

// Singleton instance
let chunkingService: ChunkingService | null = null;

export function getChunkingService(prisma: PrismaClient): ChunkingService {
  if (!chunkingService) {
    chunkingService = new ChunkingService(prisma);
  }
  return chunkingService;
}
