/**
 * Shared configuration constants for X RAG Explorer
 * Used by both frontend and backend
 */

// ============================================================================
// API Configuration
// ============================================================================

export const API_CONFIG = {
  DEFAULT_PORT: 3001,
  DEFAULT_HOST: 'localhost',
  CORS_ORIGINS: ['http://localhost:5173', 'http://localhost:3000'],
  REQUEST_TIMEOUT: 30000, // 30 seconds
  MAX_REQUEST_SIZE: '10mb',
} as const;

// ============================================================================
// OpenAI Configuration
// ============================================================================

export const OPENAI_CONFIG = {
  EMBEDDING_MODEL: 'text-embedding-3-small', // Latest embedding model
  CHAT_MODEL: 'gpt-5.2', // GPT-5.2 for advanced reasoning
  EMBEDDING_DIMENSIONS: 1536,
  MAX_TOKENS: 8192,
  TEMPERATURE: 0.7,
  BATCH_SIZE: 100, // Max embeddings per batch
} as const;

// ============================================================================
// Apify Configuration
// ============================================================================

export const APIFY_CONFIG = {
  ACTOR_ID: 'apify/twitter-scraper',
  MAX_TWEETS_PER_PROFILE: 100,
  TIMEOUT_MINUTES: 10,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY_MS: 5000,
} as const;

// ============================================================================
// Vector Database Configuration
// ============================================================================

export const VECTOR_CONFIG = {
  DEFAULT_PROVIDER: 'pinecone' as const,
  INDEX_NAME: 'x-rag-explorer',
  DIMENSIONS: 1536,
  METRIC: 'cosine' as const,
  TOP_K: 5,
  SIMILARITY_THRESHOLD: 0.7,
} as const;

// ============================================================================
// RAG Configuration
// ============================================================================

export const RAG_CONFIG = {
  CHUNK_SIZE: 512,
  CHUNK_OVERLAP: 50,
  MIN_CHUNK_LENGTH: 50,
  MAX_CONTEXT_CHUNKS: 10,
  CONTEXT_TEMPLATE: `You are an AI assistant analyzing X (Twitter) profiles.
Answer the user's question based on the following tweets and profile information.

Context:
{context}

Question: {question}

Provide a clear, concise answer based on the context provided. If the context doesn't contain relevant information, say so.`,
} as const;

// ============================================================================
// Job Queue Configuration
// ============================================================================

export const QUEUE_CONFIG = {
  SCRAPING_QUEUE: 'scraping',
  VECTORIZATION_QUEUE: 'vectorization',
  MAX_CONCURRENT_JOBS: 3,
  JOB_TIMEOUT_MS: 600000, // 10 minutes
  RETRY_ATTEMPTS: 2,
  BACKOFF_DELAY_MS: 10000,
} as const;

// ============================================================================
// Pagination Configuration
// ============================================================================

export const PAGINATION_CONFIG = {
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
  DEFAULT_PAGE: 1,
} as const;

// ============================================================================
// Rate Limiting Configuration
// ============================================================================

export const RATE_LIMIT_CONFIG = {
  WINDOW_MS: 900000, // 15 minutes
  MAX_REQUESTS: 100,
  SKIP_SUCCESSFUL_REQUESTS: false,
} as const;

// ============================================================================
// Frontend Configuration
// ============================================================================

export const FRONTEND_CONFIG = {
  DEFAULT_API_BASE_URL: 'http://localhost:3001',
  DEFAULT_WEBSOCKET_URL: 'ws://localhost:3001',
  QUERY_STALE_TIME: 300000, // 5 minutes
  QUERY_CACHE_TIME: 600000, // 10 minutes
} as const;

// ============================================================================
// Application Constants
// ============================================================================

export const APP_CONSTANTS = {
  APP_NAME: 'X RAG Explorer',
  APP_VERSION: '1.0.0-alpha',
  APP_DESCRIPTION: 'AI-Powered X (Twitter) Profile Analysis with RAG',
  SUPPORTED_PLATFORMS: ['x', 'twitter'] as const,
} as const;

// ============================================================================
// Validation Constants
// ============================================================================

export const VALIDATION = {
  USERNAME_MIN_LENGTH: 1,
  USERNAME_MAX_LENGTH: 15,
  USERNAME_PATTERN: /^[a-zA-Z0-9_]+$/,
  QUERY_MIN_LENGTH: 3,
  QUERY_MAX_LENGTH: 500,
} as const;

// ============================================================================
// Type Exports
// ============================================================================

export type VectorProvider = typeof VECTOR_CONFIG.DEFAULT_PROVIDER;
export type VectorMetric = typeof VECTOR_CONFIG.METRIC;
export type SupportedPlatform = typeof APP_CONSTANTS.SUPPORTED_PLATFORMS[number];
