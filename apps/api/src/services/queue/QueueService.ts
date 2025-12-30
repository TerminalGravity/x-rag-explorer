import { Queue, Worker, Job, QueueEvents } from 'bullmq';
import { Redis } from 'ioredis';
import { QUEUE_CONFIG } from '../../config/queue.config';
import { ApifyService } from '../scraper/ApifyService';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface ScrapingJobData {
  profileId: string;
  username: string;
  maxTweets?: number;
}

export interface JobProgress {
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  message?: string;
  tweetsScraped?: number;
  error?: string;
}

export class QueueService {
  private scrapingQueue: Queue<ScrapingJobData>;
  private scrapingWorker: Worker<ScrapingJobData>;
  private queueEvents: QueueEvents;
  private redis: Redis;

  constructor(redisUrl: string = process.env.REDIS_URL || 'redis://localhost:6379') {
    // Create Redis connection
    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      retryStrategy: (times: number) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    });

    // Create scraping queue
    this.scrapingQueue = new Queue<ScrapingJobData>(QUEUE_CONFIG.SCRAPING_QUEUE, {
      connection: this.redis,
      defaultJobOptions: {
        attempts: QUEUE_CONFIG.RETRY_ATTEMPTS,
        backoff: {
          type: 'exponential',
          delay: QUEUE_CONFIG.BACKOFF_DELAY_MS,
        },
        removeOnComplete: false, // Keep completed jobs for history
        removeOnFail: false, // Keep failed jobs for debugging
      },
    });

    // Create worker to process jobs
    this.scrapingWorker = new Worker<ScrapingJobData>(
      QUEUE_CONFIG.SCRAPING_QUEUE,
      async (job: Job<ScrapingJobData>) => await this.processScrapingJob(job),
      {
        connection: this.redis,
        concurrency: QUEUE_CONFIG.MAX_CONCURRENT_JOBS,
      }
    );

    // Create queue events for monitoring
    this.queueEvents = new QueueEvents(QUEUE_CONFIG.SCRAPING_QUEUE, {
      connection: this.redis,
    });

    this.setupEventListeners();
  }

  /**
   * Add a scraping job to the queue
   */
  async addScrapingJob(data: ScrapingJobData): Promise<Job<ScrapingJobData>> {
    console.log(`📝 Adding scraping job for profile ${data.profileId} (@${data.username})`);

    const job = await this.scrapingQueue.add(`scrape-${data.username}`, data, {
      jobId: `scrape-${data.profileId}-${Date.now()}`,
    });

    // Update profile status in database
    await prisma.profile.update({
      where: { id: data.profileId },
      data: { scrapingStatus: 'pending' },
    });

    return job;
  }

  /**
   * Get job status and progress
   */
  async getJobStatus(jobId: string): Promise<JobProgress | null> {
    const job = await this.scrapingQueue.getJob(jobId);

    if (!job) {
      return null;
    }

    const state = await job.getState();
    const progress = job.progress as number || 0;

    return {
      status: this.mapJobState(state),
      progress,
      message: job.data ? `Scraping @${job.data.username}` : undefined,
      tweetsScraped: (job.returnvalue as any)?.tweetsScraped,
      error: job.failedReason,
    };
  }

  /**
   * Get all jobs for a profile
   */
  async getProfileJobs(profileId: string): Promise<Job<ScrapingJobData>[]> {
    const jobs = await this.scrapingQueue.getJobs();
    return jobs.filter((job) => job.data.profileId === profileId);
  }

  /**
   * Process a scraping job
   */
  private async processScrapingJob(job: Job<ScrapingJobData>): Promise<{ tweetsScraped: number }> {
    const { profileId, username, maxTweets } = job.data;

    console.log(`🚀 Processing scraping job ${job.id} for @${username}`);

    try {
      // Update job progress
      await job.updateProgress(10);

      // Update profile status
      await prisma.profile.update({
        where: { id: profileId },
        data: { scrapingStatus: 'in_progress' },
      });

      await job.updateProgress(20);

      // Scrape using Apify
      const apifyService = new ApifyService();
      const result = await apifyService.scrapeProfile({ username, maxTweets });

      await job.updateProgress(60);

      // Save tweets to database
      let tweetsCreated = 0;
      for (const tweet of result.tweets) {
        try {
          await prisma.tweet.upsert({
            where: { tweetId: tweet.id },
            create: {
              tweetId: tweet.id,
              profileId,
              text: tweet.text,
              createdAt: new Date(tweet.createdAt),
              likes: tweet.likes,
              retweets: tweet.retweets,
              replies: tweet.replies,
              isThread: tweet.isThread,
              threadId: tweet.threadId,
            },
            update: {
              likes: tweet.likes,
              retweets: tweet.retweets,
              replies: tweet.replies,
            },
          });
          tweetsCreated++;
        } catch (error) {
          console.warn(`⚠️  Failed to save tweet ${tweet.id}:`, error);
        }
      }

      await job.updateProgress(90);

      // Update profile with latest data
      await prisma.profile.update({
        where: { id: profileId },
        data: {
          displayName: result.profile.displayName,
          bio: result.profile.bio,
          followerCount: result.profile.followersCount,
          followingCount: result.profile.followingCount,
          profileImageUrl: result.profile.profileImageUrl,
          lastScrapedAt: new Date(),
          scrapingStatus: 'completed',
        },
      });

      await job.updateProgress(100);

      console.log(`✅ Scraping job ${job.id} completed: ${tweetsCreated} tweets saved`);

      return { tweetsScraped: tweetsCreated };
    } catch (error) {
      console.error(`❌ Scraping job ${job.id} failed:`, error);

      // Update profile status to failed
      await prisma.profile.update({
        where: { id: profileId },
        data: { scrapingStatus: 'failed' },
      });

      throw error;
    }
  }

  /**
   * Setup event listeners for monitoring
   */
  private setupEventListeners(): void {
    this.scrapingWorker.on('completed', (job) => {
      console.log(`✅ Job ${job.id} completed`);
    });

    this.scrapingWorker.on('failed', (job, error) => {
      console.error(`❌ Job ${job?.id} failed:`, error.message);
    });

    this.scrapingWorker.on('progress', (job, progress) => {
      console.log(`📊 Job ${job.id} progress: ${progress}%`);
    });

    this.queueEvents.on('waiting', ({ jobId }) => {
      console.log(`⏳ Job ${jobId} is waiting`);
    });

    this.queueEvents.on('active', ({ jobId }) => {
      console.log(`🔄 Job ${jobId} is active`);
    });
  }

  /**
   * Map BullMQ job state to our application status
   */
  private mapJobState(state: string): JobProgress['status'] {
    switch (state) {
      case 'completed':
        return 'completed';
      case 'failed':
        return 'failed';
      case 'active':
        return 'processing';
      default:
        return 'queued';
    }
  }

  /**
   * Close all connections
   */
  async close(): Promise<void> {
    await this.scrapingWorker.close();
    await this.scrapingQueue.close();
    await this.queueEvents.close();
    await this.redis.quit();
  }

  /**
   * Check if Redis is connected
   */
  async isConnected(): Promise<boolean> {
    try {
      await this.redis.ping();
      return true;
    } catch (error) {
      return false;
    }
  }
}
