import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const envSchema = z.object({
  // Server
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().default('3001').transform(Number),
  FRONTEND_URL: z.string().url(),

  // Database
  DATABASE_URL: z.string().url(),

  // Redis
  REDIS_URL: z.string().url(),

  // API Keys (optional for initial setup)
  APIFY_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  VOYAGE_API_KEY: z.string().optional(),
  PINECONE_API_KEY: z.string().optional(),
  PINECONE_ENVIRONMENT: z.string().optional(),
  PINECONE_INDEX_NAME: z.string().default('x-rag-explorer'),

  // Optional Configuration
  RATE_LIMIT_WINDOW_MS: z.string().default('900000').transform(Number),
  RATE_LIMIT_MAX_REQUESTS: z.string().default('100').transform(Number),
  MAX_TWEETS_PER_PROFILE: z.string().default('100').transform(Number),
  SCRAPE_TIMEOUT_MINUTES: z.string().default('10').transform(Number),
  RAG_TOP_K_RESULTS: z.string().default('5').transform(Number),
  RAG_MAX_TOKENS: z.string().default('2000').transform(Number),
  RAG_TEMPERATURE: z.string().default('0.7').transform(Number),
  VECTOR_DIMENSIONS: z.string().default('1536').transform(Number),
  VECTOR_METRIC: z.enum(['cosine', 'euclidean', 'dotproduct']).default('cosine'),
});

export type Env = z.infer<typeof envSchema>;

let env: Env;

try {
  env = envSchema.parse(process.env);
} catch (error) {
  console.error('❌ Invalid environment variables:');
  if (error instanceof z.ZodError) {
    error.errors.forEach((err) => {
      console.error(`  - ${err.path.join('.')}: ${err.message}`);
    });
  }
  process.exit(1);
}

export { env };
