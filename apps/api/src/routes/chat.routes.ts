import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { getRAGService } from '../services/rag/rag.service';

/**
 * Chat Routes for RAG System
 *
 * Endpoints:
 * - POST /api/chat/stream - Streaming RAG query with SSE
 * - POST /api/chat/search - Search-only (no generation)
 * - GET /api/chat/profiles - Get available profiles for querying
 */

const router = Router();
const prisma = new PrismaClient();

/**
 * POST /api/chat/stream
 *
 * Stream a RAG response using Server-Sent Events (SSE)
 *
 * Body:
 * {
 *   query: string,
 *   profileIds?: string[],
 *   sourceTypes?: string[],
 *   topK?: number,
 *   temperature?: number,
 *   model?: string
 * }
 *
 * Response: SSE stream with events:
 * - data: { type: 'chunk', content: string }
 * - data: { type: 'sources', sources: ContextSource[] }
 * - data: { type: 'done' }
 * - data: { type: 'error', error: string }
 */
router.post('/stream', async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      query,
      profileIds,
      sourceTypes,
      topK = 20,
      temperature = 0.7,
      model = 'gpt-4-turbo-preview',
    } = req.body;

    // Validation
    if (!query || typeof query !== 'string') {
      res.status(400).json({
        error: 'Query is required and must be a string',
      });
      return;
    }

    if (query.length > 1000) {
      res.status(400).json({
        error: 'Query is too long (max 1000 characters)',
      });
      return;
    }

    // Set up SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    // Initialize RAG service
    const ragService = getRAGService(prisma);

    try {
      // Perform RAG query
      const { stream, sources } = await ragService.query(query, {
        profileIds,
        sourceTypes,
        topK,
        temperature,
        model,
      });

      // Send sources first
      res.write(`data: ${JSON.stringify({
        type: 'sources',
        sources,
      })}\n\n`);

      // Stream response chunks
      for await (const chunk of stream) {
        res.write(`data: ${JSON.stringify({
          type: 'chunk',
          content: chunk,
        })}\n\n`);
      }

      // Send completion signal
      res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      res.end();
    } catch (error: any) {
      console.error('RAG query error:', error);

      // Send error event
      res.write(`data: ${JSON.stringify({
        type: 'error',
        error: error.message || 'An error occurred during RAG query',
      })}\n\n`);
      res.end();
    }
  } catch (error: any) {
    console.error('Chat stream error:', error);

    // If headers not sent, return JSON error
    if (!res.headersSent) {
      return res.status(500).json({
        error: 'Internal server error',
        message: error.message,
      });
    }

    // Otherwise send error event
    res.write(`data: ${JSON.stringify({
      type: 'error',
      error: error.message || 'Internal server error',
    })}\n\n`);
    res.end();
  }
});

/**
 * POST /api/chat/search
 *
 * Search for similar content without generating a response
 *
 * Body:
 * {
 *   query: string,
 *   profileIds?: string[],
 *   sourceTypes?: string[],
 *   topK?: number
 * }
 *
 * Response:
 * {
 *   results: ContextSource[]
 * }
 */
router.post('/search', async (req: Request, res: Response) => {
  try {
    const { query, profileIds, sourceTypes, topK = 20 } = req.body;

    // Validation
    if (!query || typeof query !== 'string') {
      return res.status(400).json({
        error: 'Query is required and must be a string',
      });
    }

    // Initialize RAG service
    const ragService = getRAGService(prisma);

    // Perform search
    const results = await ragService.searchOnly(query, {
      profileIds,
      sourceTypes,
      topK,
    });

    return res.json({ results });
  } catch (error: any) {
    console.error('Search error:', error);
    return res.status(500).json({
      error: 'Search failed',
      message: error.message,
    });
  }
});

/**
 * GET /api/chat/profiles
 *
 * Get all profiles available for querying (with vectorized content)
 *
 * Response:
 * {
 *   profiles: Array<{
 *     id: string,
 *     username: string,
 *     displayName: string | null,
 *     vectorizedChunks: number
 *   }>
 * }
 */
router.get('/profiles', async (req: Request, res: Response) => {
  try {
    const ragService = getRAGService(prisma);
    const profiles = await ragService.getAvailableProfiles();

    return res.json({ profiles });
  } catch (error: any) {
    console.error('Get profiles error:', error);
    return res.status(500).json({
      error: 'Failed to fetch profiles',
      message: error.message,
    });
  }
});

/**
 * POST /api/chat/query
 *
 * Non-streaming RAG query (returns full response at once)
 *
 * Body:
 * {
 *   query: string,
 *   profileIds?: string[],
 *   sourceTypes?: string[],
 *   topK?: number,
 *   temperature?: number,
 *   model?: string
 * }
 *
 * Response:
 * {
 *   response: string,
 *   sources: ContextSource[]
 * }
 */
router.post('/query', async (req: Request, res: Response) => {
  try {
    const {
      query,
      profileIds,
      sourceTypes,
      topK = 20,
      temperature = 0.7,
      model = 'gpt-4-turbo-preview',
    } = req.body;

    // Validation
    if (!query || typeof query !== 'string') {
      return res.status(400).json({
        error: 'Query is required and must be a string',
      });
    }

    // Initialize RAG service
    const ragService = getRAGService(prisma);

    // Perform RAG query
    const { stream, sources } = await ragService.query(query, {
      profileIds,
      sourceTypes,
      topK,
      temperature,
      model,
    });

    // Collect all chunks
    let fullResponse = '';
    for await (const chunk of stream) {
      fullResponse += chunk;
    }

    return res.json({
      response: fullResponse,
      sources,
    });
  } catch (error: any) {
    console.error('Query error:', error);
    return res.status(500).json({
      error: 'Query failed',
      message: error.message,
    });
  }
});

export default router;
