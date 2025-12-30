/**
 * Queue Configuration for BullMQ
 *
 * Centralized configuration for job queues, workers, and retry logic.
 */

export const QUEUE_CONFIG = {
  // Queue names
  SCRAPING_QUEUE: 'scraping-queue',
  EMBEDDING_QUEUE: 'embedding-queue',
  VECTORIZATION_QUEUE: 'vectorization-queue',

  // Retry configuration
  RETRY_ATTEMPTS: 3,
  BACKOFF_DELAY_MS: 5000, // 5 seconds

  // Worker configuration
  MAX_CONCURRENT_JOBS: 2, // Process 2 jobs at a time

  // Job timeouts (in milliseconds)
  SCRAPING_TIMEOUT: 600000, // 10 minutes
  EMBEDDING_TIMEOUT: 300000, // 5 minutes
  VECTORIZATION_TIMEOUT: 900000, // 15 minutes

  // Batch sizes
  EMBEDDING_BATCH_SIZE: 100,
  VECTOR_UPSERT_BATCH_SIZE: 100,
} as const;

export const OPENAI_CONFIG = {
  MODEL: 'gpt-4-turbo-preview',
  MAX_TOKENS: 2000,
  TEMPERATURE: 0.7,
  EMBEDDING_MODEL: 'text-embedding-3-small',
  EMBEDDING_DIMENSIONS: 1536,
} as const;

export const APIFY_CONFIG = {
  ACTOR_ID: 'apidojo/tweet-scraper', // Popular Twitter scraper on Apify
  MAX_TWEETS_PER_PROFILE: 100,
  DEFAULT_MAX_TWEETS: 100,
  TIMEOUT_MINUTES: 10,
  MAX_RETRIES: 3,
} as const;

export const RAG_CONFIG = {
  TOP_K_RESULTS: 20,
  MAX_CONTEXT_TOKENS: 4000,
  TEMPERATURE: 0.7,
  MIN_SIMILARITY: 0.5,
} as const;

export const VECTOR_CONFIG = {
  DIMENSIONS: 1536,
  METRIC: 'cosine' as const,
  INDEX_TYPE: 'ivfflat' as const,
  LISTS: 100, // For IVFFlat index
} as const;
