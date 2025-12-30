import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/db';

const router = Router();

// Validation schemas
const createProfileSchema = z.object({
  username: z
    .string()
    .min(1)
    .max(15)
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
});

const updateProfileSchema = z.object({
  displayName: z.string().optional(),
  bio: z.string().optional(),
});

/**
 * GET /api/profiles
 * List all profiles
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const profiles = await prisma.profile.findMany({
      orderBy: { addedAt: 'desc' },
      include: {
        _count: {
          select: {
            tweets: true,
            scrapeJobs: true,
          },
        },
      },
    });

    res.json({
      success: true,
      data: profiles,
    });
  } catch (error) {
    console.error('Error fetching profiles:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch profiles',
    });
  }
});

/**
 * GET /api/profiles/:id
 * Get a single profile by ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const profile = await prisma.profile.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            tweets: true,
            scrapeJobs: true,
            contentChunks: true,
          },
        },
        scrapeJobs: {
          orderBy: { startedAt: 'desc' },
          take: 5,
        },
      },
    });

    if (!profile) {
      return res.status(404).json({
        success: false,
        error: 'Profile not found',
      });
    }

    res.json({
      success: true,
      data: profile,
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch profile',
    });
  }
});

/**
 * POST /api/profiles
 * Create a new profile
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const body = createProfileSchema.parse(req.body);

    // Check if profile already exists
    const existing = await prisma.profile.findUnique({
      where: { username: body.username },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        error: 'Profile already exists',
      });
    }

    // Create profile
    const profile = await prisma.profile.create({
      data: {
        username: body.username,
        scrapingStatus: 'pending',
      },
    });

    res.status(201).json({
      success: true,
      data: profile,
      message: `Profile @${body.username} created successfully`,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }

    console.error('Error creating profile:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create profile',
    });
  }
});

/**
 * PATCH /api/profiles/:id
 * Update a profile
 */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const body = updateProfileSchema.parse(req.body);

    const profile = await prisma.profile.update({
      where: { id },
      data: body,
    });

    res.json({
      success: true,
      data: profile,
      message: 'Profile updated successfully',
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }

    console.error('Error updating profile:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update profile',
    });
  }
});

/**
 * DELETE /api/profiles/:id
 * Delete a profile and all associated data
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.profile.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Profile deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting profile:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete profile',
    });
  }
});

/**
 * GET /api/profiles/:id/tweets
 * Get tweets for a profile
 */
router.get('/:id/tweets', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const skip = (page - 1) * pageSize;

    const [tweets, total] = await Promise.all([
      prisma.tweet.findMany({
        where: { profileId: id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
        include: {
          images: true,
          videos: true,
        },
      }),
      prisma.tweet.count({
        where: { profileId: id },
      }),
    ]);

    res.json({
      success: true,
      data: {
        items: tweets,
        total,
        page,
        pageSize,
        hasMore: total > page * pageSize,
      },
    });
  } catch (error) {
    console.error('Error fetching tweets:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch tweets',
    });
  }
});

/**
 * GET /api/profiles/:id/stats
 * Get statistics for a profile
 */
router.get('/:id/stats', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const [profile, tweetCount, vectorizedCount, latestTweet, earliestTweet] = await Promise.all([
      prisma.profile.findUnique({ where: { id } }),
      prisma.tweet.count({ where: { profileId: id } }),
      prisma.contentChunk.count({ where: { profileId: id, vectorized: true } }),
      prisma.tweet.findFirst({
        where: { profileId: id },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      prisma.tweet.findFirst({
        where: { profileId: id },
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
    ]);

    if (!profile) {
      return res.status(404).json({
        success: false,
        error: 'Profile not found',
      });
    }

    // Calculate average engagement
    const engagementStats = await prisma.tweet.aggregate({
      where: { profileId: id },
      _avg: {
        likes: true,
        retweets: true,
        replies: true,
      },
    });

    res.json({
      success: true,
      data: {
        profileId: id,
        totalTweets: tweetCount,
        totalVectors: vectorizedCount,
        avgEngagement:
          (engagementStats._avg.likes || 0) +
          (engagementStats._avg.retweets || 0) +
          (engagementStats._avg.replies || 0),
        lastScrapedAt: profile.lastScrapedAt,
        dateRange: {
          earliest: earliestTweet?.createdAt,
          latest: latestTweet?.createdAt,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching profile stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch profile stats',
    });
  }
});

export default router;
