# Architecture Overview

## System Design Philosophy

X RAG Explorer follows a **layered architecture** pattern with clear separation of concerns:

1. **Presentation Layer** (React UI)
2. **API Layer** (REST/GraphQL Backend)
3. **Service Layer** (Business Logic)
4. **Data Layer** (Vector DB, Scraped Data Storage)
5. **External Integrations** (Apify, OpenAI)

---

## Component Architecture

### 1. Frontend (React + TypeScript)

```
src/
├── components/
│   ├── ProfileManager/      # Add/manage X profiles to scrape
│   ├── ChatInterface/       # RAG-powered Q&A interface
│   ├── DataVisualization/   # Charts, timelines, sentiment analysis
│   └── ProfileInsights/     # Profile statistics and trends
├── services/
│   ├── api.ts               # Backend API client
│   └── websocket.ts         # Real-time scraping updates
├── hooks/
│   ├── useRAG.ts            # Custom hook for RAG interactions
│   └── useProfiles.ts       # Profile management logic
└── stores/
    └── profileStore.ts      # State management (Zustand/Redux)
```

**Key Design Decisions:**
- **Component-based architecture**: Reusable, testable UI components
- **Custom hooks**: Encapsulate business logic and API interactions
- **State management**: Centralized store for profiles and scraped data
- **Real-time updates**: WebSocket for live scraping progress

---

### 2. Backend (Node.js + TypeScript)

```
server/
├── api/
│   ├── routes/
│   │   ├── profiles.ts      # CRUD for X profiles
│   │   ├── scrape.ts        # Trigger scraping jobs
│   │   └── chat.ts          # RAG Q&A endpoint
│   └── middleware/
│       └── auth.ts          # API key validation
├── services/
│   ├── scraper/
│   │   ├── ApifyService.ts  # Apify integration
│   │   └── ScraperFactory.ts # Abstract scraper interface
│   ├── vectorization/
│   │   ├── ChunkingStrategy.ts  # Text chunking logic
│   │   ├── EmbeddingService.ts  # OpenAI embeddings
│   │   └── VectorStore.ts       # Vector DB operations
│   └── rag/
│       ├── RAGPipeline.ts   # Retrieval + Generation
│       └── ContextBuilder.ts # Build context from vectors
├── models/
│   ├── Profile.ts           # X profile schema
│   └── ScrapedContent.ts    # Tweet/post schema
└── utils/
    └── queue.ts             # Job queue for scraping
```

**Key Design Decisions:**
- **Service-oriented**: Each service has a single responsibility
- **Factory pattern**: Easy to add new scraper types (LinkedIn, Reddit, etc.)
- **Strategy pattern**: Swappable chunking and embedding strategies
- **Job queue**: Handle long-running scraping tasks asynchronously

---

### 3. Data Flow

#### Scraping Pipeline

```
User adds profile → API validates → Job queued
                                        ↓
                            Apify scraper fetches posts
                                        ↓
                            Raw data saved to DB
                                        ↓
                          Text chunked semantically
                                        ↓
                     Chunks embedded via OpenAI API
                                        ↓
                        Vectors stored in Vector DB
                                        ↓
                    WebSocket notifies frontend
```

#### RAG Query Pipeline

```
User asks question → Embed question text
                            ↓
              Similarity search in Vector DB
                            ↓
              Top-K relevant chunks retrieved
                            ↓
       Context + Question sent to GPT-5.2
                            ↓
              Response streamed to frontend
```

---

## Data Models

### Profile Schema
```typescript
interface XProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  followerCount: number;
  followingCount: number;
  addedAt: Date;
  lastScrapedAt?: Date;
  scrapingStatus: 'pending' | 'in_progress' | 'completed' | 'failed';
}
```

### Scraped Content Schema
```typescript
interface ScrapedTweet {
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
  embeddings?: number[]; // Vector representation
}
```

### Vector Document Schema
```typescript
interface VectorDocument {
  id: string;
  contentId: string; // Links to ScrapedTweet
  profileId: string;
  text: string;
  vector: number[];
  metadata: {
    username: string;
    createdAt: Date;
    engagement: number; // likes + retweets + replies
  };
}
```

---

## Scalability Considerations

### Current Phase (MVP)
- Single server deployment
- Local/managed vector DB
- Synchronous job processing

### Future Scaling
- **Horizontal scaling**: Load balancer + multiple API servers
- **Distributed job queue**: Redis/RabbitMQ for scraping jobs
- **Vector DB sharding**: Partition by profile or date range
- **Caching layer**: Redis for frequently accessed profiles
- **CDN**: Static asset delivery for React app

---

## Security Architecture

1. **API Key Management**: Environment variables, never committed to git
2. **Rate Limiting**: Protect API endpoints from abuse
3. **Input Validation**: Sanitize user inputs (profile URLs, queries)
4. **CORS Configuration**: Restrict frontend origins
5. **Secret Rotation**: Regular rotation of API keys

---

## Extensibility Points

### Adding New Platforms

The `ScraperFactory` pattern makes it easy to add new social platforms:

```typescript
interface IScraper {
  scrapeProfile(profileUrl: string): Promise<ScrapedContent[]>;
  scrapePost(postUrl: string): Promise<ScrapedContent>;
}

class LinkedInScraper implements IScraper { /* ... */ }
class RedditScraper implements IScraper { /* ... */ }
```

### Custom Embedding Models

The `EmbeddingService` can be swapped to use different models:
- OpenAI Ada v3
- Cohere embeddings
- Open-source models (Sentence Transformers)

### Vector Database Options

The `VectorStore` interface allows switching providers:
- **Pinecone**: Managed, serverless
- **Weaviate**: Self-hosted, GraphQL API
- **ChromaDB**: Lightweight, local development
- **Qdrant**: High performance, Rust-based

---

## Tech Stack Rationale

See [`TECH_STACK.md`](./TECH_STACK.md) for detailed technology choices.
