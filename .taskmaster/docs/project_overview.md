# X RAG Explorer - Project Overview

**Created:** 2025-12-30
**Status:** Phase 1 - In Progress
**Version:** 1.0.0-alpha

## Project Vision

X RAG Explorer is an intelligent X (Twitter) profile analysis tool powered by Retrieval-Augmented Generation (RAG). It enables users to:
- Scrape and analyze X profiles and their tweets
- Ask natural language questions about profile content
- Gain insights through data visualization and analytics
- Explore content semantically using vector search

## Architecture

### Technology Stack

**Frontend:**
- React 18 + TypeScript
- Vite (build tool)
- Tailwind CSS + shadcn/ui
- Zustand (state management)
- React Router v6

**Backend:**
- Node.js 20+ + TypeScript
- Express.js (REST API)
- Prisma ORM + PostgreSQL
- BullMQ + Redis (job queue)
- Zod (validation)

**AI/ML:**
- OpenAI GPT-4 (chat completion)
- OpenAI text-embedding-3-small (embeddings)
- Pinecone (vector database)
- Apify (web scraping)

### System Components

1. **Scraping Layer** - Apify integration for X profile/tweet extraction
2. **Data Layer** - PostgreSQL for structured data storage
3. **Vectorization Layer** - OpenAI embeddings + Pinecone for semantic search
4. **RAG Pipeline** - Retrieval + Generation for intelligent Q&A
5. **API Layer** - Express REST endpoints
6. **UI Layer** - React dashboard with chat interface

## Current Status

### ✅ Completed
- Monorepo structure created (apps/, packages/)
- Backend API foundation:
  - Express server with middleware
  - Environment validation (Zod)
  - Prisma client setup
  - Health check endpoint
  - Error handling
- Prisma schema (Profile & Tweet models)
- Project documentation (README, ARCHITECTURE, SETUP, PROJECT_PLAN)
- Serena MCP plugin activated

### 🟡 In Progress
- Phase 1: Project Setup & Foundation

### ⚪ Not Started
- Frontend application (apps/web)
- Shared packages (types, config)
- Scraping infrastructure (Phase 2)
- RAG pipeline (Phase 3)
- UI components (Phase 4)
- Production polish (Phase 5)

## Development Phases

### Phase 1: Foundation (Current)
- Initialize monorepo structure
- Set up backend skeleton
- Set up frontend skeleton
- Create shared packages

### Phase 2: Scraping
- Apify integration
- Job queue system
- Data storage & normalization
- Scraping API endpoints

### Phase 3: RAG Pipeline
- Text chunking strategy
- OpenAI embeddings integration
- Vector database (Pinecone)
- RAG query pipeline
- Chat API endpoints

### Phase 4: Frontend UI
- Profile management interface
- Chat interface with streaming
- Data visualization components
- Navigation & routing
- Real-time updates (WebSocket)

### Phase 5: Production
- Error handling & logging
- Performance optimization
- Testing (unit, integration, E2E)
- Documentation
- Deployment (Railway + Vercel)

## Key Decisions

1. **Monorepo Architecture** - Using pnpm workspaces for code sharing
2. **TypeScript Everywhere** - Full type safety across frontend/backend
3. **Prisma ORM** - Type-safe database queries
4. **Apify for Scraping** - Managed scraping service (handles X rate limits)
5. **Pinecone for Vectors** - Serverless vector database
6. **BullMQ for Jobs** - Reliable job queue for long-running scraping tasks

## Success Metrics

- Successfully scrape 100+ tweets from target profiles
- RAG system answers questions with >80% relevance
- UI loads in <2 seconds
- Support for at least 10 concurrent users
- Vector search latency <500ms

## Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| X API changes | Use Apify (handles API changes) |
| High OpenAI costs | Cache embeddings, limit queries |
| Scraping rate limits | Implement job queue with backoff |
| Vector DB costs | Start with free tier, optimize later |
| Complex state management | Use Zustand for simplicity |

## Timeline

- **Phase 1:** 2-3 hours
- **Phase 2:** 4-5 hours
- **Phase 3:** 5-6 hours
- **Phase 4:** 6-8 hours
- **Phase 5:** 4-6 hours

**Total Estimated:** 21-28 hours

## Resources

- [Architecture Documentation](../../ARCHITECTURE.md)
- [Setup Guide](../../SETUP.md)
- [Project Plan](../../PROJECT_PLAN.md)
- [Tech Stack Rationale](../../TECH_STACK.md)
