import { Queue, Worker, Job } from 'bullmq';
import { QUEUE_CONFIG } from '../../config/queue.config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
import { ChunkingService } from '../vectorization/ChunkingService';
import { EmbeddingService } from '../vectorization/EmbeddingService';
import { VectorStore, VectorUpsertData } from '../vectorization/VectorStore';

// ============================================================================
// Types
// ============================================================================

export interface VectorizationJobData {
  profileId: string;
  username: string;
  batchSize?: number;
}

export interface VectorizationJobResult {
  profileId: string;
  chunksProcessed: number;
  vectorsUpserted: number;
  failed: number;
  duration: number;
}

// ============================================================================
// VectorizationQueue Class
// ============================================================================

export class VectorizationQueue {
  private queue: Queue<VectorizationJobData, VectorizationJobResult>;
  private worker: Worker<VectorizationJobData, VectorizationJobResult>;
  private chunkingService: ChunkingService;
  private embeddingService: EmbeddingService;
  private vectorStore: VectorStore;

  constructor() {
    const redisConnection = {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      maxRetriesPerRequest: null,
    };

    // Initialize queue
    this.queue = new Queue<VectorizationJobData, VectorizationJobResult>(
      QUEUE_CONFIG.VECTORIZATION_QUEUE,
      {
        connection: redisConnection,
        defaultJobOptions: {
          attempts: QUEUE_CONFIG.RETRY_ATTEMPTS,
          backoff: {
            type: 'exponential',
            delay: QUEUE_CONFIG.BACKOFF_DELAY_MS,
          },
          removeOnComplete: {
            count: 100, // Keep last 100 completed jobs
            age: 24 * 3600, // Remove after 24 hours
          },
          removeOnFail: {
            count: 200, // Keep last 200 failed jobs
            age: 7 * 24 * 3600, // Remove after 7 days
          },
        },
      }
    );

    // Initialize services
    this.chunkingService = new ChunkingService();
    this.embeddingService = new EmbeddingService();
    this.vectorStore = new VectorStore();

    // Initialize worker
    this.worker = new Worker<VectorizationJobData, VectorizationJobResult>(
      QUEUE_CONFIG.VECTORIZATION_QUEUE,
      async (job) => this.processVectorizationJob(job),
      {
        connection: redisConnection,
        concurrency: QUEUE_CONFIG.MAX_CONCURRENT_JOBS,
      }
    );

    // Worker event handlers
    this.setupWorkerEventHandlers();
  }

  // ==========================================================================
  // Queue Operations
  // ==========================================================================

  /**
   * Add vectorization job to queue
   */
  async addVectorizationJob(data: VectorizationJobData): Promise<Job<VectorizationJobData>> {
    console.log(`📊 Adding vectorization job for profile ${data.profileId}`);

    const job = await this.queue.add('vectorize-profile', data, {
      jobId: `vectorize-${data.profileId}-${Date.now()}`,
    });

    return job;
  }

  /**
   * Process vectorization job
   */
  private async processVectorizationJob(
    job: Job<VectorizationJobData, VectorizationJobResult>
  ): Promise<VectorizationJobResult> {
    const startTime = Date.now();
    const { profileId, username, batchSize = 100 } = job.data;

    console.log(`\n🔮 [Job ${job.id}] Starting vectorization for ${username}`);

    try {
      // Update job progress
      await job.updateProgress(10);

      // Step 1: Chunk tweets
      console.log(`  1️⃣  Chunking tweets for profile ${profileId}...`);
      const chunks = await this.chunkingService.chunkProfile(profileId);

      if (chunks.length === 0) {
        console.log(`  ⚠️  No chunks to vectorize for ${username}`);
        return {
          profileId,
          chunksProcessed: 0,
          vectorsUpserted: 0,
          failed: 0,
          duration: Date.now() - startTime,
        };
      }

      await job.updateProgress(30);

      // Step 2: Save chunks to database
      console.log(`  2️⃣  Saving ${chunks.length} chunks to database...`);
      const savedCount = await this.chunkingService.saveChunks(chunks);

      await job.updateProgress(40);

      // Step 3: Get chunks to vectorize (from database)
      console.log(`  3️⃣  Fetching chunks for vectorization...`);
      const chunksToVectorize = await this.chunkingService.getChunksToVectorize(
        profileId,
        batchSize
      );

      if (chunksToVectorize.length === 0) {
        console.log(`  ℹ️  All chunks already vectorized`);
        return {
          profileId,
          chunksProcessed: chunks.length,
          vectorsUpserted: 0,
          failed: 0,
          duration: Date.now() - startTime,
        };
      }

      await job.updateProgress(50);

      // Step 4: Generate embeddings
      console.log(`  4️⃣  Generating embeddings for ${chunksToVectorize.length} chunks...`);
      const embeddingResult = await this.embeddingService.embedChunks(chunksToVectorize);

      await job.updateProgress(70);

      // Step 5: Prepare vectors for Pinecone
      console.log(`  5️⃣  Preparing vectors for upsert...`);
      const vectors: VectorUpsertData[] = embeddingResult.embeddings.map((emb) => {
        const chunk = chunksToVectorize.find((c) => c.id === emb.chunkId);
        if (!chunk) {
          throw new Error(`Chunk ${emb.chunkId} not found`);
        }

        return {
          id: chunk.id,
          values: emb.embedding,
          metadata: {
            chunkId: chunk.id,
            profileId: chunk.profileId,
            username: chunk.metadata.username,
            tweetId: chunk.metadata.tweetId,
            text: chunk.content,
            createdAt: chunk.metadata.createdAt.toISOString(),
            engagement: chunk.metadata.engagement,
            likes: chunk.metadata.likes,
            retweets: chunk.metadata.retweets,
            replies: chunk.metadata.replies,
            isThread: chunk.metadata.isThread,
            threadId: chunk.metadata.threadId,
          },
        };
      });

      await job.updateProgress(80);

      // Step 6: Upsert to Pinecone
      console.log(`  6️⃣  Upserting ${vectors.length} vectors to Pinecone...`);
      await this.vectorStore.upsertVectors(vectors);

      await job.updateProgress(90);

      // Step 7: Mark chunks as vectorized
      console.log(`  7️⃣  Marking chunks as vectorized...`);
      const vectorizedChunkIds = embeddingResult.embeddings.map((emb) => emb.chunkId);
      await this.chunkingService.markChunksVectorized(vectorizedChunkIds);

      // Update profile vectorization status
      await prisma.profile.update({
        where: { id: profileId },
        data: {
          isVectorized: true,
          lastVectorizedAt: new Date(),
        },
      });

      // Update tweets as vectorized
      await prisma.tweet.updateMany({
        where: { profileId },
        data: { vectorized: true },
      });

      await job.updateProgress(100);

      const duration = Date.now() - startTime;
      console.log(
        `✅ [Job ${job.id}] Vectorization complete in ${(duration / 1000).toFixed(2)}s`
      );
      console.log(`   - Chunks processed: ${chunks.length}`);
      console.log(`   - Vectors upserted: ${vectors.length}`);
      console.log(`   - Failed: ${embeddingResult.failed.length}`);
      console.log(`   - Total tokens: ${embeddingResult.totalTokens.toLocaleString()}`);

      return {
        profileId,
        chunksProcessed: chunks.length,
        vectorsUpserted: vectors.length,
        failed: embeddingResult.failed.length,
        duration,
      };
    } catch (error) {
      console.error(`❌ [Job ${job.id}] Vectorization failed:`, error);

      // Update profile with error status
      await prisma.profile.update({
        where: { id: profileId },
        data: {
          vectorizationError: error instanceof Error ? error.message : 'Unknown error',
        },
      });

      throw error;
    }
  }

  // ==========================================================================
  // Worker Event Handlers
  // ==========================================================================

  private setupWorkerEventHandlers(): void {
    this.worker.on('completed', (job, result) => {
      console.log(`✅ Job ${job.id} completed successfully`);
    });

    this.worker.on('failed', (job, error) => {
      console.error(`❌ Job ${job?.id} failed:`, error.message);
    });

    this.worker.on('error', (error) => {
      console.error('❌ Worker error:', error);
    });

    this.worker.on('stalled', (jobId) => {
      console.warn(`⚠️  Job ${jobId} stalled`);
    });
  }

  // ==========================================================================
  // Queue Management
  // ==========================================================================

  /**
   * Get job by ID
   */
  async getJob(jobId: string): Promise<Job<VectorizationJobData> | undefined> {
    return this.queue.getJob(jobId);
  }

  /**
   * Get all jobs with optional status filter
   */
  async getJobs(status?: 'completed' | 'failed' | 'active' | 'waiting'): Promise<Job[]> {
    if (status) {
      return this.queue.getJobs([status]);
    }
    return this.queue.getJobs(['completed', 'failed', 'active', 'waiting']);
  }

  /**
   * Get queue statistics
   */
  async getStats() {
    const [waiting, active, completed, failed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
      total: waiting + active + completed + failed,
    };
  }

  /**
   * Clean old jobs
   */
  async cleanJobs(): Promise<void> {
    await this.queue.clean(24 * 3600 * 1000, 100, 'completed');
    await this.queue.clean(7 * 24 * 3600 * 1000, 100, 'failed');
  }

  /**
   * Pause queue
   */
  async pause(): Promise<void> {
    await this.queue.pause();
    console.log('⏸️  Vectorization queue paused');
  }

  /**
   * Resume queue
   */
  async resume(): Promise<void> {
    await this.queue.resume();
    console.log('▶️  Vectorization queue resumed');
  }

  /**
   * Close queue and worker
   */
  async close(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
    console.log('🔒 Vectorization queue closed');
  }
}

// Export singleton instance
export const vectorizationQueue = new VectorizationQueue();
