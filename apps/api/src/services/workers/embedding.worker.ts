import { PrismaClient } from '@prisma/client';
import { getChunkingService } from '../processing/chunking.service';
import { getVoyageService } from '../embedding/voyage.service';
import { getPgVectorService } from '../vector/pgvector.service';

/**
 * Embedding Worker
 *
 * Orchestrates the complete vectorization pipeline:
 * 1. Content chunking (text, images, videos)
 * 2. Embedding generation (Voyage-multimodal-3)
 * 3. Vector storage (pgvector)
 * 4. Progress tracking (EmbeddingJob)
 *
 * Designed to be called by BullMQ worker or HTTP endpoint.
 */

interface EmbeddingJobData {
  profileId: string;
  jobId: string;
}

interface EmbeddingProgress {
  phase: 'chunking' | 'embedding' | 'storing' | 'completed';
  progress: number; // 0-100
  chunksTotal: number;
  chunksProcessed: number;
  message: string;
}

export class EmbeddingWorker {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Process a complete embedding job for a profile
   *
   * @param data - Job data with profileId and jobId
   * @param onProgress - Optional callback for progress updates
   * @returns Job completion stats
   */
  async processEmbeddingJob(
    data: EmbeddingJobData,
    onProgress?: (progress: EmbeddingProgress) => void
  ): Promise<{
    chunksProcessed: number;
    embeddings Generated: number;
    vectorsStored: number;
  }> {
    const { profileId, jobId } = data;

    console.log(`🚀 Starting embedding job ${jobId} for profile ${profileId}`);

    try {
      // Phase 1: Content Chunking (0-30%)
      this.updateProgress(onProgress, {
        phase: 'chunking',
        progress: 5,
        chunksTotal: 0,
        chunksProcessed: 0,
        message: 'Analyzing content...',
      });

      const chunkingService = getChunkingService(this.prisma);
      const chunkResult = await chunkingService.processProfile(profileId);

      const totalChunks =
        chunkResult.textChunks +
        chunkResult.imageChunks +
        chunkResult.videoChunks;

      console.log(`📊 Created ${totalChunks} total chunks`);

      this.updateProgress(onProgress, {
        phase: 'chunking',
        progress: 30,
        chunksTotal: totalChunks,
        chunksProcessed: totalChunks,
        message: `Chunked ${totalChunks} pieces of content`,
      });

      // Update job in database
      await this.prisma.embeddingJob.upsert({
        where: { jobId },
        create: {
          jobId,
          profileId,
          status: 'active',
          progress: 30,
          chunksTotal: totalChunks,
          chunksProcessed: 0,
        },
        update: {
          status: 'active',
          progress: 30,
          chunksTotal: totalChunks,
        },
      });

      // Phase 2: Embedding Generation (30-80%)
      this.updateProgress(onProgress, {
        phase: 'embedding',
        progress: 35,
        chunksTotal: totalChunks,
        chunksProcessed: 0,
        message: 'Generating embeddings...',
      });

      const embeddingsGenerated = await this.generateEmbeddings(
        profileId,
        totalChunks,
        (processed) => {
          const embeddingProgress = 30 + (processed / totalChunks) * 50;
          this.updateProgress(onProgress, {
            phase: 'embedding',
            progress: Math.min(embeddingProgress, 80),
            chunksTotal: totalChunks,
            chunksProcessed: processed,
            message: `Generated ${processed}/${totalChunks} embeddings`,
          });

          // Update database
          this.prisma.embeddingJob.update({
            where: { jobId },
            data: {
              progress: Math.min(embeddingProgress, 80),
              chunksProcessed: processed,
            },
          }).catch(console.error);
        }
      );

      console.log(`✅ Generated ${embeddingsGenerated} embeddings`);

      // Phase 3: Vector Storage (80-95%)
      this.updateProgress(onProgress, {
        phase: 'storing',
        progress: 85,
        chunksTotal: totalChunks,
        chunksProcessed: embeddingsGenerated,
        message: 'Storing vectors...',
      });

      const vectorsStored = embeddingsGenerated; // Already stored during embedding

      this.updateProgress(onProgress, {
        phase: 'storing',
        progress: 95,
        chunksTotal: totalChunks,
        chunksProcessed: vectorsStored,
        message: 'Finalizing...',
      });

      // Phase 4: Completion (95-100%)
      await this.prisma.profile.update({
        where: { id: profileId },
        data: { vectorizedAt: new Date() },
      });

      await this.prisma.embeddingJob.update({
        where: { jobId },
        data: {
          status: 'completed',
          progress: 100,
          chunksProcessed: totalChunks,
          completedAt: new Date(),
        },
      });

      this.updateProgress(onProgress, {
        phase: 'completed',
        progress: 100,
        chunksTotal: totalChunks,
        chunksProcessed: totalChunks,
        message: 'Embedding complete!',
      });

      console.log(`✅ Embedding job ${jobId} completed successfully`);

      return {
        chunksProcessed: totalChunks,
        embeddingsGenerated,
        vectorsStored,
      };
    } catch (error) {
      console.error(`❌ Embedding job ${jobId} failed:`, error);

      // Update job status
      await this.prisma.embeddingJob.update({
        where: { jobId },
        data: {
          status: 'failed',
          error: error instanceof Error ? error.message : 'Unknown error',
          completedAt: new Date(),
        },
      });

      throw error;
    }
  }

  /**
   * Generate embeddings for all unvectorized chunks
   */
  private async generateEmbeddings(
    profileId: string,
    totalChunks: number,
    onProgress?: (processed: number) => void
  ): Promise<number> {
    const voyageService = getVoyageService();
    const vectorService = getPgVectorService(this.prisma);

    // Get all unvectorized chunks
    const chunks = await this.prisma.contentChunk.findMany({
      where: {
        profileId,
        vectorized: false,
      },
      orderBy: { createdAt: 'asc' },
    });

    if (chunks.length === 0) {
      console.log('ℹ️  No chunks to vectorize');
      return 0;
    }

    console.log(`📝 Processing ${chunks.length} chunks for embedding`);

    let processed = 0;
    const batchSize = 100; // Process 100 chunks at a time

    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);

      // Separate text and image chunks (Voyage handles them differently)
      const textChunks = batch.filter(
        (c) => c.sourceType === 'text' || c.sourceType === 'video_transcript'
      );
      const imageChunks = batch.filter((c) => c.sourceType === 'image');

      // Process text chunks
      if (textChunks.length > 0) {
        try {
          const textContents = textChunks.map((c) => c.content);
          const embeddingResults = await voyageService.embedTexts(
            textContents,
            'document'
          );

          // Store embeddings
          for (let j = 0; j < textChunks.length; j++) {
            const chunk = textChunks[j];
            const embedding = embeddingResults[j].embedding;

            await vectorService.upsertEmbedding(chunk.id, embedding);
            processed++;

            if (onProgress) {
              onProgress(processed);
            }
          }
        } catch (error) {
          console.error('Failed to embed text batch:', error);
          // Continue with next batch
        }
      }

      // Process image chunks
      if (imageChunks.length > 0) {
        try {
          const imageInputs = imageChunks.map((c) => ({
            url: c.content, // Image URL
          }));
          const embeddingResults = await voyageService.embedImages(
            imageInputs,
            'document'
          );

          // Store embeddings
          for (let j = 0; j < imageChunks.length; j++) {
            const chunk = imageChunks[j];
            const embedding = embeddingResults[j].embedding;

            await vectorService.upsertEmbedding(chunk.id, embedding);
            processed++;

            if (onProgress) {
              onProgress(processed);
            }
          }
        } catch (error) {
          console.error('Failed to embed image batch:', error);
          // Continue with next batch
        }
      }

      // Small delay between batches to respect rate limits
      if (i + batchSize < chunks.length) {
        await this.delay(200);
      }
    }

    return processed;
  }

  /**
   * Update progress callback
   */
  private updateProgress(
    callback: ((progress: EmbeddingProgress) => void) | undefined,
    progress: EmbeddingProgress
  ): void {
    if (callback) {
      callback(progress);
    }
  }

  /**
   * Helper: Delay execution
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get embedding job status
   */
  async getJobStatus(jobId: string): Promise<{
    status: string;
    progress: number;
    chunksTotal: number;
    chunksProcessed: number;
    error?: string;
  } | null> {
    const job = await this.prisma.embeddingJob.findUnique({
      where: { jobId },
    });

    if (!job) return null;

    return {
      status: job.status,
      progress: job.progress,
      chunksTotal: job.chunksTotal,
      chunksProcessed: job.chunksProcessed,
      error: job.error || undefined,
    };
  }

  /**
   * Cancel an embedding job
   */
  async cancelJob(jobId: string): Promise<void> {
    await this.prisma.embeddingJob.update({
      where: { jobId },
      data: {
        status: 'failed',
        error: 'Cancelled by user',
        completedAt: new Date(),
      },
    });
  }
}

// Singleton instance
let embeddingWorker: EmbeddingWorker | null = null;

export function getEmbeddingWorker(prisma: PrismaClient): EmbeddingWorker {
  if (!embeddingWorker) {
    embeddingWorker = new EmbeddingWorker(prisma);
  }
  return embeddingWorker;
}
