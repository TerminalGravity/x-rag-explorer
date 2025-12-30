import axios from 'axios';

// API base URL from environment or default
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

// Create axios instance
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds
});

// Request interceptor
apiClient.interceptors.request.use(
  (config) => {
    // Add any auth tokens here if needed
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    // Handle errors globally
    const message = error.response?.data?.message || error.message || 'An error occurred';
    console.error('API Error:', message);
    return Promise.reject(error);
  }
);

// ============================================================================
// API Types
// ============================================================================

export interface Profile {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  followersCount: number;
  followingCount: number;
  tweetsCount: number;
  isVerified: boolean;
  isScraped: boolean;
  isVectorized: boolean;
  lastScrapedAt: Date | null;
  lastVectorizedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  source: string;
  _count?: {
    tweets: number;
  };
}

export interface Tweet {
  id: string;
  tweetId: string;
  profileId: string;
  text: string;
  createdAt: Date;
  likes: number;
  retweets: number;
  replies: number;
  isThread: boolean;
  threadId: string | null;
  url: string;
  vectorized: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
  confidence?: number;
  timestamp: Date;
}

export interface ChatSource {
  tweetId: string;
  text: string;
  username: string;
  createdAt: Date;
  similarity: number;
  engagement: number;
  url: string;
}

export interface Job {
  jobId: string;
  profileId: string;
  username: string;
  state: 'waiting' | 'active' | 'completed' | 'failed';
  progress: number;
  attemptsMade: number;
  timestamp: number;
  finishedOn: number | null;
  processedOn: number | null;
  failedReason: string | null;
}

// ============================================================================
// API Functions
// ============================================================================

// Profiles
export const profilesApi = {
  list: async (): Promise<Profile[]> => {
    const response = await apiClient.get('/api/profiles');
    return response.data;
  },

  get: async (id: string): Promise<Profile> => {
    const response = await apiClient.get(`/api/profiles/${id}`);
    return response.data;
  },

  create: async (data: { username: string; source?: string }): Promise<Profile> => {
    const response = await apiClient.post('/api/profiles', data);
    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/profiles/${id}`);
  },

  scrape: async (id: string, options?: { maxTweets?: number }): Promise<Job> => {
    const response = await apiClient.post(`/api/profiles/${id}/scrape`, options);
    return response.data;
  },
};

// Scraping Jobs
export const scrapingApi = {
  getJob: async (jobId: string): Promise<Job> => {
    const response = await apiClient.get(`/api/jobs/${jobId}`);
    return response.data;
  },

  listJobs: async (status?: string): Promise<Job[]> => {
    const response = await apiClient.get('/api/jobs', { params: { status } });
    return response.data?.jobs || [];
  },

  getStats: async () => {
    const response = await apiClient.get('/api/stats');
    return response.data;
  },
};

// Vectorization
export const vectorizationApi = {
  vectorize: async (profileId: string, options?: { batchSize?: number }): Promise<Job> => {
    const response = await apiClient.post(`/api/vectorize/${profileId}`, options);
    return response.data;
  },

  getJob: async (jobId: string): Promise<Job> => {
    const response = await apiClient.get(`/api/vectorize/jobs/${jobId}`);
    return response.data;
  },

  listJobs: async (status?: string): Promise<Job[]> => {
    const response = await apiClient.get('/api/vectorize/jobs', { params: { status } });
    return response.data?.jobs || [];
  },

  getStats: async () => {
    const response = await apiClient.get('/api/vectorize/stats');
    return response.data;
  },

  deleteVectors: async (profileId: string): Promise<void> => {
    await apiClient.delete(`/api/vectorize/${profileId}`);
  },
};

// Chat
export const chatApi = {
  query: async (data: {
    query: string;
    profileIds?: string[];
    topK?: number;
    minSimilarity?: number;
    stream?: boolean;
  }) => {
    const response = await apiClient.post('/api/chat', data);
    return response.data;
  },

  test: async () => {
    const response = await apiClient.get('/api/chat/test');
    return response.data;
  },

  getExamples: async (profileId: string) => {
    const response = await apiClient.post('/api/chat/examples', { profileId });
    return response.data;
  },

  // Streaming chat
  stream: async function* (data: {
    query: string;
    profileIds?: string[];
    topK?: number;
    minSimilarity?: number;
  }): AsyncGenerator<string> {
    const response = await fetch(`${API_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...data, stream: true }),
    });

    if (!response.ok) {
      throw new Error('Streaming request failed');
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (!reader) {
      throw new Error('No response body');
    }

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.type === 'chunk') {
              yield data.content;
            } else if (data.type === 'done') {
              return;
            } else if (data.type === 'error') {
              throw new Error(data.message);
            }
          } catch (e) {
            // Skip invalid JSON
          }
        }
      }
    }
  },
};

// Health
export const healthApi = {
  check: async () => {
    const response = await apiClient.get('/health');
    return response.data;
  },
};
