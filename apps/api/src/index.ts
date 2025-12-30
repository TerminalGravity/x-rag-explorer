import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { env } from './utils/env';
import { PrismaClient } from '@prisma/client';

const app: Express = express();
const prisma = new PrismaClient();

// Middleware
app.use(cors({
  origin: env.FRONTEND_URL,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.path} ${res.statusCode} - ${duration}ms`);
  });
  next();
});

// Health check endpoint
app.get('/health', async (req: Request, res: Response) => {
  try {
    // Check database connection
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      environment: env.NODE_ENV,
      database: 'connected',
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      environment: env.NODE_ENV,
      database: 'disconnected',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Import routes
import profilesRouter from './routes/profiles';
import scrapingRouter from './routes/scraping';
import chatRouter from './routes/chat';
import vectorizationRouter from './routes/vectorization';

// API Routes
app.get('/api', (req: Request, res: Response) => {
  res.json({
    name: 'X RAG Explorer API',
    version: '1.0.0',
    description: 'Backend API for X (Twitter) profile analysis with RAG',
    endpoints: {
      health: '/health',
      profiles: '/api/profiles',
      scraping: '/api/scraping',
      jobs: '/api/jobs',
      chat: '/api/chat',
      vectorization: '/api/vectorize',
    },
  });
});

// Mount routers
app.use('/api/profiles', profilesRouter);
app.use('/api', scrapingRouter);
app.use('/api/chat', chatRouter);
app.use('/api/vectorize', vectorizationRouter);

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.path}`,
  });
});

// Error handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: env.NODE_ENV === 'development' ? err.message : 'Something went wrong',
  });
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  await prisma.$disconnect();
  process.exit(0);
});

// Start server
const PORT = env.PORT;
app.listen(PORT, () => {
  console.log('🚀 X RAG Explorer API');
  console.log(`📡 Server running on http://localhost:${PORT}`);
  console.log(`🌍 Environment: ${env.NODE_ENV}`);
  console.log(`🔗 CORS enabled for: ${env.FRONTEND_URL}`);
  console.log('\n📝 Available endpoints:');
  console.log(`   GET  /health - Health check`);
  console.log(`   GET  /api - API information`);
  console.log('\n✨ Ready to accept requests!\n');
});

export { app, prisma };
