/**
 * Shared TypeScript type definitions for X RAG Explorer
 * Used by both frontend (@x-rag/web) and backend (@x-rag/api)
 */

// ============================================================================
// Profile Types
// ============================================================================

export interface XProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  followerCount: number;
  followingCount: number;
  profileImageUrl?: string;
  addedAt: Date;
  lastScrapedAt?: Date;
  scrapingStatus: 'pending' | 'in_progress' | 'completed' | 'failed';
}

export interface CreateProfileInput {
  username: string;
  displayName?: string;
  bio?: string;
}

// ============================================================================
// Tweet/Content Types
// ============================================================================

export interface ScrapedTweet {
  id: string;
  profileId: string;
  tweetId: string;
  text: string;
  createdAt: Date;
  likes: number;
  retweets: number;
  replies: number;
  isThread: boolean;
  threadId?: string;
  scrapedAt: Date;
  vectorized: boolean;
}

export interface TweetMetadata {
  hashtags: string[];
  mentions: string[];
  urls: string[];
  engagement: number; // likes + retweets + replies
}

// ============================================================================
// Vector/RAG Types
// ============================================================================

export interface VectorDocument {
  id: string;
  contentId: string; // References ScrapedTweet.id
  profileId: string;
  text: string;
  vector: number[];
  metadata: {
    username: string;
    createdAt: Date;
    engagement: number;
    hashtags?: string[];
    mentions?: string[];
  };
}

export interface RAGQuery {
  query: string;
  profileIds?: string[]; // Filter by specific profiles
  topK?: number; // Number of results to retrieve (default: 5)
  dateRange?: {
    start: Date;
    end: Date;
  };
}

export interface RAGResponse {
  answer: string;
  sources: RAGSource[];
  confidence: number;
  tokensUsed?: number;
}

export interface RAGSource {
  tweetId: string;
  text: string;
  username: string;
  createdAt: Date;
  similarity: number;
  engagement: number;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// ============================================================================
// Job Queue Types
// ============================================================================

export interface ScrapingJob {
  id: string;
  profileId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number; // 0-100
  startedAt?: Date;
  completedAt?: Date;
  error?: string;
  tweetsScraped?: number;
}

export interface VectorizationJob {
  id: string;
  profileId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  startedAt?: Date;
  completedAt?: Date;
  error?: string;
  chunksProcessed?: number;
  vectorsCreated?: number;
}

// ============================================================================
// Statistics Types
// ============================================================================

export interface ProfileStats {
  profileId: string;
  totalTweets: number;
  totalVectors: number;
  avgEngagement: number;
  lastScrapedAt?: Date;
  dateRange?: {
    earliest: Date;
    latest: Date;
  };
}

export interface SystemStats {
  totalProfiles: number;
  totalTweets: number;
  totalVectors: number;
  activeJobs: number;
  queuedJobs: number;
}
