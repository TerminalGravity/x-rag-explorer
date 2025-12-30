# Project Implementation Plan

## Phase 1: Project Setup & Foundation ✓

**Status:** In Progress

### 1.1 Initialize Project Structure
- [ ] Create monorepo with apps/ and packages/
- [ ] Set up TypeScript configurations
- [ ] Configure ESLint + Prettier
- [ ] Set up Git repository
- [ ] Create .env.example template

### 1.2 Initialize Backend
- [ ] Initialize Express.js server
- [ ] Set up Prisma with PostgreSQL
- [ ] Create initial database schema (Profiles, ScrapedContent)
- [ ] Set up environment variable validation (zod)
- [ ] Create health check endpoint

### 1.3 Initialize Frontend
- [ ] Create Vite + React + TypeScript app
- [ ] Set up Tailwind CSS
- [ ] Install shadcn/ui components
- [ ] Create basic routing (React Router)
- [ ] Set up Zustand store

### 1.4 Shared Packages
- [ ] Create `@x-rag/types` package for shared interfaces
- [ ] Create `@x-rag/config` for shared configs
- [ ] Set up monorepo build pipeline

**Estimated Time:** 2-3 hours
**Output:** Runnable skeleton app with frontend + backend connected

---

## Phase 2: Scraping Infrastructure

**Status:** Not Started

### 2.1 Apify Integration
- [ ] Create `ApifyService` class
- [ ] Implement `scrapeProfile()` method
- [ ] Implement `scrapeTweets()` method
- [ ] Add error handling and retries
- [ ] Test with a real X profile

### 2.2 Job Queue System
- [ ] Set up BullMQ with Redis
- [ ] Create `scraping` queue
- [ ] Implement job processor
- [ ] Add job status tracking
- [ ] Create webhook for job completion

### 2.3 Data Storage
- [ ] Create Prisma migrations for scraped data
- [ ] Implement data normalization (Apify → DB schema)
- [ ] Add deduplication logic (avoid re-scraping same tweets)
- [ ] Create indexes for performance

### 2.4 API Endpoints
- [ ] POST `/api/profiles` - Add new profile to scrape
- [ ] GET `/api/profiles` - List all profiles
- [ ] POST `/api/profiles/:id/scrape` - Trigger scraping job
- [ ] GET `/api/jobs/:id` - Get job status
- [ ] GET `/api/profiles/:id/tweets` - Get scraped tweets

**Estimated Time:** 4-5 hours
**Output:** Working scraper that stores tweets in PostgreSQL

---

## Phase 3: Vectorization & RAG Pipeline

**Status:** Not Started

### 3.1 Chunking Strategy
- [ ] Implement text chunking logic
  - Single tweets → 1 chunk
  - Threads → Multiple chunks with context
  - Max 512 tokens per chunk (OpenAI limit)
- [ ] Add metadata extraction (hashtags, mentions, dates)

### 3.2 Embedding Service
- [ ] Create `EmbeddingService` class
- [ ] Integrate OpenAI `text-embedding-3-small`
- [ ] Batch processing (embed multiple chunks at once)
- [ ] Add rate limiting and error handling
- [ ] Cache embeddings (avoid re-embedding same text)

### 3.3 Vector Database Setup
- [ ] Set up Pinecone index
- [ ] Create `VectorStore` abstraction
- [ ] Implement `upsert()` for adding vectors
- [ ] Implement `query()` for similarity search
- [ ] Add metadata filtering (by profile, date range)

### 3.4 RAG Pipeline
- [ ] Create `RAGPipeline` class
- [ ] Implement query flow:
  1. Embed user question
  2. Similarity search (top-K chunks)
  3. Build context from chunks
  4. Send to GPT-5.2 with prompt template
- [ ] Add streaming support for responses
- [ ] Implement conversation history (multi-turn chat)

### 3.5 API Endpoints
- [ ] POST `/api/chat` - Ask question via RAG
- [ ] POST `/api/vectorize/:profileId` - Trigger vectorization
- [ ] GET `/api/vectors/stats` - Vector database statistics

**Estimated Time:** 5-6 hours
**Output:** Working RAG system that answers questions about scraped profiles

---

## Phase 4: Frontend UI

**Status:** Not Started

### 4.1 Profile Management UI
- [ ] Create `ProfileList` component
- [ ] Create `AddProfileForm` component
- [ ] Create `ProfileCard` with scraping status
- [ ] Add profile deletion
- [ ] Show scraping progress (WebSocket updates)

### 4.2 Chat Interface
- [ ] Create `ChatInterface` component
- [ ] Message input with auto-resize textarea
- [ ] Message list with user/assistant bubbles
- [ ] Streaming response support
- [ ] Loading states and error handling
- [ ] Profile selector (chat with specific profile's data)

### 4.3 Data Visualization
- [ ] Create `TweetTimeline` component (Recharts line chart)
- [ ] Create `EngagementStats` component (bar chart)
- [ ] Create `TopTweets` component (sorted by engagement)
- [ ] Create `WordCloud` component (most used words)
- [ ] Create `SentimentAnalysis` component (future enhancement)

### 4.4 Navigation & Layout
- [ ] Create `Layout` component with sidebar
- [ ] Create `Navigation` component
- [ ] Set up routes:
  - `/` - Dashboard (overview)
  - `/profiles` - Profile management
  - `/chat` - RAG chat interface
  - `/insights/:profileId` - Profile deep dive
- [ ] Add responsive design (mobile-friendly)

### 4.5 Integration
- [ ] Connect frontend to backend API
- [ ] Set up WebSocket for real-time updates
- [ ] Add error boundaries
- [ ] Add loading skeletons
- [ ] Add toast notifications (sonner)

**Estimated Time:** 6-8 hours
**Output:** Full-featured UI for interacting with the system

---

## Phase 5: Polish & Production Readiness

**Status:** Not Started

### 5.1 Error Handling
- [ ] Global error handler in backend
- [ ] User-friendly error messages
- [ ] Logging infrastructure (Pino or Winston)
- [ ] Error monitoring (Sentry - optional)

### 5.2 Performance Optimization
- [ ] Add caching layer (Redis) for frequent queries
- [ ] Optimize database queries (add indexes)
- [ ] Add pagination for large datasets
- [ ] Lazy load heavy components

### 5.3 Testing
- [ ] Backend unit tests (Vitest)
- [ ] Frontend component tests (React Testing Library)
- [ ] API integration tests
- [ ] E2E tests for critical flows (optional)

### 5.4 Documentation
- [ ] API documentation (Swagger/OpenAPI - optional)
- [ ] README with setup instructions
- [ ] Environment variable documentation
- [ ] Code comments for complex logic

### 5.5 Deployment
- [ ] Set up GitHub Actions for CI/CD
- [ ] Deploy backend to Railway/Render
- [ ] Deploy frontend to Vercel
- [ ] Configure production environment variables
- [ ] Set up database backups

**Estimated Time:** 4-5 hours
**Output:** Production-ready application

---

## Future Enhancements (Post-MVP)

### Additional Scraping Targets
- [ ] Scrape replies to tweets
- [ ] Scrape quoted tweets
- [ ] Scrape user's likes/bookmarks
- [ ] Add LinkedIn profile scraping
- [ ] Add Reddit post/comment scraping

### Advanced RAG Features
- [ ] Multi-profile queries ("Compare @elonmusk and @BillGates")
- [ ] Time-based queries ("What did @user say about X last month?")
- [ ] Sentiment analysis integration
- [ ] Topic clustering with LDA/BERTopic
- [ ] Export chat history as PDF

### UI Enhancements
- [ ] Dark mode toggle
- [ ] Custom themes
- [ ] Advanced filtering and search
- [ ] Profile comparison views
- [ ] Scheduled scraping (cron jobs)

### Scalability
- [ ] Horizontal scaling with load balancer
- [ ] Distributed job queue (Redis Cluster)
- [ ] Vector database sharding
- [ ] CDN for static assets

---

## Success Metrics

### MVP Success Criteria
✓ Can scrape an X profile and store tweets
✓ Can ask questions about scraped content and get relevant answers
✓ UI is intuitive and responsive
✓ System handles errors gracefully
✓ Documentation is clear and complete

### Performance Targets
- Scraping: < 2 minutes for 100 tweets
- Vectorization: < 30 seconds for 100 tweets
- RAG Query: < 3 seconds for response (with streaming)
- UI Load Time: < 2 seconds (First Contentful Paint)

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Apify rate limits | Medium | High | Implement exponential backoff, use Apify proxy rotation |
| OpenAI API costs exceed budget | Medium | Medium | Set spending limits, cache embeddings aggressively |
| Vector DB free tier insufficient | Low | Medium | Start with ChromaDB for dev, migrate to Pinecone later |
| Scraping breaks due to X changes | High | High | Use Apify managed actors (they handle updates) |
| Poor RAG quality (irrelevant results) | Medium | High | Tune chunking strategy, experiment with embedding models |

---

## Timeline Estimate

**Total MVP Time:** 20-25 hours (spread over 1-2 weeks)

- **Week 1:** Phases 1-2 (Setup + Scraping) → ~8 hours
- **Week 2:** Phases 3-4 (RAG + Frontend) → ~12 hours
- **Ongoing:** Phase 5 (Polish) → ~5 hours

**First Milestone:** Working scraper + basic storage (End of Day 2)
**Second Milestone:** RAG pipeline functional (End of Day 5)
**Third Milestone:** Full UI completed (End of Day 8)
**Launch:** MVP deployed to production (End of Week 2)

---

## Next Immediate Steps

When you `cd` into this project in your next session:

1. **Initialize the monorepo:**
   ```bash
   npm init -y
   mkdir -p apps/web apps/api packages/types
   ```

2. **Set up the backend:**
   ```bash
   cd apps/api
   npm init -y
   npm install express prisma @prisma/client zod dotenv
   npm install -D typescript @types/node @types/express ts-node-dev
   npx prisma init
   ```

3. **Set up the frontend:**
   ```bash
   cd apps/web
   npm create vite@latest . -- --template react-ts
   npm install react-router-dom zustand @tanstack/react-query
   npx shadcn-ui@latest init
   ```

4. **Create `.env` file with your API keys**

5. **Start building!** Follow the phases in order.

---

**Happy coding! 🚀**
