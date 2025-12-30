import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/db';
import { vectorizationQueue } from '../services/queue/VectorizationQueue';

const router = Router();

// ============================================================================
// Validation Schemas
// ============================================================================

const VectorizeRequestSchema = z.object({
  batchSize: z.number().int().min(10).max(500).optional().default(100),
});

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * POST /api/vectorize/:profileId
 * Trigger vectorization for a profile
 * 
 * Params:
 *   - profileId: string (required)
 * 
 * Body:
 *   - batchSize: number (optional) - Number of chunks to process per batch (default: 100)
 */
router.post('/:profileId', async (req: Request, res: Response) => {
  try {
    const { profileId } = req.params;

    // Validate request body
    const body = VectorizeRequestSchema.parse(req.body);

    // Get profile
    const profile = await prisma.profile.findUnique({
      where: { id: profileId },
      include: {
        _count: {
          select: {
            tweets: true,
          },
        },
      },
    });

    if (!profile) {
      return res.status(404).json({
        success: false,
        error: 'Profile not found',
      });
    }

    // Check if profile has tweets
    if (profile._count.tweets === 0) {
      return res.status(400).json({
        success: false,
        error: 'Profile has no tweets to vectorize',
        message: 'Please scrape tweets first',
      });
    }

    // Check if vectorization is already in progress
    const existingJobs = await vectorizationQueue.getJobs('active');
    const isInProgress = existingJobs.some((job) => job.data.profileId === profileId);

    if (isInProgress) {
      return res.status(409).json({
        success: false,
        error: 'Vectorization already in progress',
        message: 'Please wait for the current job to complete',
      });
    }

    // Add vectorization job
    const job = await vectorizationQueue.addVectorizationJob({
      profileId,
      username: profile.username,
      batchSize: body.batchSize,
    });

    res.status(202).json({
      success: true,
      message: 'Vectorization job started',
      data: {
        jobId: job.id,
        profileId,
        username: profile.username,
        tweetCount: profile._count.tweets,
        status: 'queued',
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: error.errors,
      });
    }

    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Vectorization endpoint error:', error);

    res.status(500).json({
      success: false,
      error: 'Failed to start vectorization',
      message: errorMessage,
    });
  }
});

/**
 * GET /api/vectorize/jobs/:jobId
 * Get vectorization job status
 */
router.get('/jobs/:jobId', async (req: Request, res: Response) => {
  try {
    const { jobId } = req.params;

    const job = await vectorizationQueue.getJob(jobId);

    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found',
      });
    }

    const state = await job.getState();
    const progress = job.progress;

    res.status(200).json({
      success: true,
      data: {
        jobId: job.id,
        profileId: job.data.profileId,
        username: job.data.username,
        state,
        progress,
        attemptsMade: job.attemptsMade,
        finishedOn: job.finishedOn,
        processedOn: job.processedOn,
        failedReason: job.failedReason,
        returnvalue: job.returnvalue,
      },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Get job error:', error);

    res.status(500).json({
      success: false,
      error: 'Failed to get job status',
      message: errorMessage,
    });
  }
});

/**
 * GET /api/vectorize/jobs
 * Get all vectorization jobs
 */
router.get('/jobs', async (req: Request, res: Response) => {
  try {
    const { status } = req.query;

    const validStatuses = ['completed', 'failed', 'active', 'waiting'] as const;
    const jobStatus =
      status && validStatuses.includes(status as any) ? (status as any) : undefined;

    const jobs = await vectorizationQueue.getJobs(jobStatus);

    const jobsData = await Promise.all(
      jobs.map(async (job) => ({
        jobId: job.id,
        profileId: job.data.profileId,
        username: job.data.username,
        state: await job.getState(),
        progress: job.progress,
        attemptsMade: job.attemptsMade,
        timestamp: job.timestamp,
        finishedOn: job.finishedOn,
        processedOn: job.processedOn,
        failedReason: job.failedReason,
      }))
    );

    res.status(200).json({
      success: true,
      data: {
        jobs: jobsData,
        count: jobsData.length,
      },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Get jobs error:', error);

    res.status(500).json({
      success: false,
      error: 'Failed to get jobs',
      message: errorMessage,
    });
  }
});

/**
 * GET /api/vectorize/stats
 * Get vectorization queue statistics
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const stats = await vectorizationQueue.getStats();

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Get stats error:', error);

    res.status(500).json({
      success: false,
      error: 'Failed to get queue statistics',
      message: errorMessage,
    });
  }
});

/**
 * DELETE /api/vectorize/:profileId
 * Delete all vectors for a profile
 */
router.delete('/:profileId', async (req: Request, res: Response) => {
  try {
    const { profileId } = req.params;

    // Get profile
    const profile = await prisma.profile.findUnique({
      where: { id: profileId },
    });

    if (!profile) {
      return res.status(404).json({
        success: false,
        error: 'Profile not found',
      });
    }

    // Delete vectors from Pinecone
    const { VectorStore } = await import('../services/vectorization/VectorStore');
    const vectorStore = new VectorStore();
    await vectorStore.deleteByProfile(profileId);

    // Reset vectorization status in database
    await prisma.profile.update({
      where: { id: profileId },
      data: {
        isVectorized: false,
        lastVectorizedAt: null,
        vectorizationError: null,
      },
    });

    // Mark all tweets as not vectorized
    await prisma.tweet.updateMany({
      where: { profileId },
      data: { vectorized: false },
    });

    // Mark all chunks as not vectorized
    await prisma.contentChunk.updateMany({
      where: { profileId },
      data: { vectorized: false },
    });

    res.status(200).json({
      success: true,
      message: 'Vectors deleted successfully',
      data: {
        profileId,
        username: profile.username,
      },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Delete vectors error:', error);

    res.status(500).json({
      success: false,
      error: 'Failed to delete vectors',
      message: errorMessage,
    });
  }
});

export default router;
