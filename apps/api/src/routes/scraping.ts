import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/db';
import { QueueService } from '../services/queue/QueueService';

const router = Router();
let queueService: QueueService;

// Initialize queue service (will be set when Redis is available)
try {
  queueService = new QueueService();
} catch (error) {
  console.warn('⚠️  Queue service not initialized - Redis may not be available');
}

// Validation schema
const scrapeProfileSchema = z.object({
  maxTweets: z.number().min(1).max(1000).optional(),
});

/**
 * POST /api/profiles/:id/scrape
 * Trigger scraping for a profile
 */
router.post('/:id/scrape', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const body = scrapeProfileSchema.parse(req.body);

    // Check if queue service is available
    if (!queueService) {
      return res.status(503).json({
        success: false,
        error: 'Queue service unavailable - Redis not connected',
      });
    }

    // Get profile
    const profile = await prisma.profile.findUnique({
      where: { id },
    });

    if (!profile) {
      return res.status(404).json({
        success: false,
        error: 'Profile not found',
      });
    }

    // Check if already scraping
    if (profile.scrapingStatus === 'in_progress') {
      return res.status(400).json({
        success: false,
        error: 'Profile is already being scraped',
      });
    }

    // Add job to queue
    const job = await queueService.addScrapingJob({
      profileId: id,
      username: profile.username,
      maxTweets: body.maxTweets,
    });

    // Create job record
    await prisma.scrapeJob.create({
      data: {
        profileId: id,
        jobId: job.id!,
        status: 'queued',
      },
    });

    res.json({
      success: true,
      data: {
        jobId: job.id,
        profileId: id,
        username: profile.username,
        status: 'queued',
      },
      message: `Scraping job queued for @${profile.username}`,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }

    console.error('Error triggering scrape:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to trigger scraping',
    });
  }
});

/**
 * GET /api/jobs/:jobId
 * Get job status and progress
 */
router.get('/jobs/:jobId', async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;

    // Check if queue service is available
    if (!queueService) {
      return res.status(503).json({
        success: false,
        error: 'Queue service unavailable',
      });
    }

    // Get job status from queue
    const jobStatus = await queueService.getJobStatus(jobId);

    if (!jobStatus) {
      return res.status(404).json({
        success: false,
        error: 'Job not found',
      });
    }

    // Get job record from database
    const jobRecord = await prisma.scrapeJob.findUnique({
      where: { jobId },
      include: {
        profile: {
          select: {
            username: true,
            displayName: true,
          },
        },
      },
    });

    res.json({
      success: true,
      data: {
        jobId,
        ...jobStatus,
        profile: jobRecord?.profile,
        startedAt: jobRecord?.startedAt,
        completedAt: jobRecord?.completedAt,
      },
    });
  } catch (error) {
    console.error('Error fetching job status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch job status',
    });
  }
});

/**
 * GET /api/jobs
 * Get all jobs (with optional filtering)
 */
router.get('/jobs', async (req: Request, res: Response) => {
  try {
    const status = req.query.status as string | undefined;
    const profileId = req.query.profileId as string | undefined;

    const jobs = await prisma.scrapeJob.findMany({
      where: {
        ...(status && { status }),
        ...(profileId && { profileId }),
      },
      include: {
        profile: {
          select: {
            username: true,
            displayName: true,
          },
        },
      },
      orderBy: { startedAt: 'desc' },
      take: 50,
    });

    res.json({
      success: true,
      data: jobs,
    });
  } catch (error) {
    console.error('Error fetching jobs:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch jobs',
    });
  }
});

/**
 * GET /api/scraping/stats
 * Get scraping statistics
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const [totalJobs, completedJobs, failedJobs, activeJobs] = await Promise.all([
      prisma.scrapeJob.count(),
      prisma.scrapeJob.count({ where: { status: 'completed' } }),
      prisma.scrapeJob.count({ where: { status: 'failed' } }),
      prisma.scrapeJob.count({ where: { status: 'active' } }),
    ]);

    const totalTweetsScraped = await prisma.scrapeJob.aggregate({
      _sum: {
        tweetsScraped: true,
      },
      where: {
        status: 'completed',
      },
    });

    res.json({
      success: true,
      data: {
        totalJobs,
        completedJobs,
        failedJobs,
        activeJobs,
        queuedJobs: totalJobs - completedJobs - failedJobs - activeJobs,
        totalTweetsScraped: totalTweetsScraped._sum.tweetsScraped || 0,
      },
    });
  } catch (error) {
    console.error('Error fetching scraping stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch scraping stats',
    });
  }
});

/**
 * POST /api/test-apify
 * Test Apify connection
 */
router.post('/test-apify', async (req: Request, res: Response) => {
  try {
    const { ApifyService } = await import('../services/scraper/ApifyService');
    const apifyService = new ApifyService();
    const isConnected = await apifyService.testConnection();

    res.json({
      success: isConnected,
      message: isConnected
        ? 'Apify connection successful'
        : 'Apify connection failed - check API key',
    });
  } catch (error) {
    console.error('Error testing Apify:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to test Apify connection',
    });
  }
});

/**
 * GET /api/queue/health
 * Check queue health
 */
router.get('/queue/health', async (req: Request, res: Response) => {
  try {
    if (!queueService) {
      return res.status(503).json({
        success: false,
        connected: false,
        message: 'Queue service not initialized',
      });
    }

    const isConnected = await queueService.isConnected();

    res.json({
      success: isConnected,
      connected: isConnected,
      message: isConnected ? 'Redis connected' : 'Redis not connected',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      connected: false,
      error: 'Failed to check queue health',
    });
  }
});

export default router;
