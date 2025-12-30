import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { RAGPipeline } from '../services/rag/RAGPipeline';

const router = Router();

// ============================================================================
// Validation Schemas
// ============================================================================

const ChatRequestSchema = z.object({
  query: z.string().min(3, 'Query must be at least 3 characters').max(500, 'Query too long'),
  profileIds: z.array(z.string()).optional(),
  topK: z.number().int().min(1).max(20).optional(),
  minSimilarity: z.number().min(0).max(1).optional(),
  dateRange: z
    .object({
      start: z.string().datetime(),
      end: z.string().datetime(),
    })
    .optional(),
  stream: z.boolean().optional().default(false),
});

type ChatRequest = z.infer<typeof ChatRequestSchema>;

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * POST /api/chat
 * Main RAG chat endpoint
 * 
 * Body:
 *   - query: string (required) - User's question
 *   - profileIds: string[] (optional) - Filter by specific profiles
 *   - topK: number (optional) - Number of similar chunks to retrieve (default: 5)
 *   - minSimilarity: number (optional) - Minimum similarity threshold (default: 0.7)
 *   - dateRange: { start, end } (optional) - Filter by date range
 *   - stream: boolean (optional) - Enable streaming response (default: false)
 * 
 * Response:
 *   - Non-streaming: JSON with answer, sources, confidence
 *   - Streaming: Server-Sent Events (text/event-stream)
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    // Validate request body
    const body = ChatRequestSchema.parse(req.body);

    // Initialize RAG pipeline
    const ragPipeline = new RAGPipeline();

    // Prepare input
    const input = {
      query: body.query,
      profileIds: body.profileIds,
      topK: body.topK,
      minSimilarity: body.minSimilarity,
      dateRange: body.dateRange
        ? {
            start: new Date(body.dateRange.start),
            end: new Date(body.dateRange.end),
          }
        : undefined,
      stream: body.stream,
    };

    // Handle streaming response
    if (body.stream) {
      // Set headers for Server-Sent Events
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no'); // Disable buffering in nginx

      try {
        // Stream the response
        for await (const chunk of ragPipeline.queryStream(input)) {
          // Send each chunk as SSE
          res.write(`data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`);
        }

        // Send completion event
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        res.end();
      } catch (streamError) {
        // Send error event
        const errorMessage =
          streamError instanceof Error ? streamError.message : 'Streaming error occurred';
        res.write(`data: ${JSON.stringify({ type: 'error', message: errorMessage })}\n\n`);
        res.end();
      }
    } else {
      // Handle non-streaming response
      const result = await ragPipeline.query(input);

      res.status(200).json({
        success: true,
        data: result,
      });
    }
  } catch (error) {
    // Handle validation errors
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: error.errors,
      });
    }

    // Handle other errors
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Chat endpoint error:', error);

    res.status(500).json({
      success: false,
      error: 'Failed to process chat request',
      message: errorMessage,
    });
  }
});

/**
 * GET /api/chat/test
 * Test RAG pipeline connectivity
 */
router.get('/test', async (req: Request, res: Response) => {
  try {
    const ragPipeline = new RAGPipeline();
    const isHealthy = await ragPipeline.test();

    if (isHealthy) {
      res.status(200).json({
        success: true,
        message: 'RAG pipeline is healthy',
        components: {
          embeddings: true,
          vectorStore: true,
          chatCompletion: true,
        },
      });
    } else {
      res.status(503).json({
        success: false,
        error: 'RAG pipeline health check failed',
      });
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ RAG test failed:', error);

    res.status(500).json({
      success: false,
      error: 'Health check failed',
      message: errorMessage,
    });
  }
});

/**
 * POST /api/chat/examples
 * Get example queries for a profile
 * 
 * Body:
 *   - profileId: string (required)
 * 
 * Response:
 *   - Array of suggested queries based on profile content
 */
router.post('/examples', async (req: Request, res: Response) => {
  try {
    const { profileId } = req.body;

    if (!profileId) {
      return res.status(400).json({
        success: false,
        error: 'profileId is required',
      });
    }

    // Return example queries
    // TODO: Could be enhanced to generate dynamic examples based on actual profile content
    const examples = [
      'What are the main topics this person tweets about?',
      'What is their opinion on AI and technology?',
      'What projects or products have they mentioned?',
      'What are their most popular tweets?',
      'How do they engage with their audience?',
    ];

    res.status(200).json({
      success: true,
      data: {
        profileId,
        examples,
      },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Examples endpoint error:', error);

    res.status(500).json({
      success: false,
      error: 'Failed to get examples',
      message: errorMessage,
    });
  }
});

export default router;
