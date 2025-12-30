# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

X RAG Explorer is a full-stack RAG (Retrieval-Augmented Generation) application that scrapes X (Twitter) profiles, vectorizes the content, and enables intelligent Q&A through OpenAI GPT. The project is currently in the planning phase with comprehensive documentation but minimal code implementation.

## Architecture

### Monorepo Structure
```
x-rag-explorer/
├── apps/
│   ├── api/          # Express.js backend (Node.js + TypeScript)
│   └── web/          # React frontend (Vite + TypeScript)
├── packages/
│   ├── types/        # Shared TypeScript interfaces
│   ├── config/       # Shared configurations
│   └── utils/        # Shared utilities
└── prisma/           # Database schema (PostgreSQL)
```

### Core Components

1. **Scraping Pipeline**: Apify → Raw data → PostgreSQL → Chunking → OpenAI embeddings → Vector DB
2. **RAG Pipeline**: User query → Embed question → Vector similarity search → Context building → GPT-5.2 → Streamed response
3. **Frontend**: React components with Zustand state management, shadcn/ui components, Recharts visualizations

### Key Design Patterns

- **Factory Pattern**: `ScraperFactory` interface allows adding new social platforms (LinkedIn, Reddit) by implementing `IScraper`
- **Strategy Pattern**: Swappable chunking and embedding strategies via `ChunkingStrategy` and `EmbeddingService`
- **Service-Oriented**: Each service has single responsibility (ApifyService, EmbeddingService, VectorStore, RAGPipeline)
- **Job Queue**: Asynchronous scraping with BullMQ and Redis to avoid blocking API

## Development Commands

### Initial Setup (Project Not Yet Implemented)
```bash
# Initialize monorepo structure
pnpm init
mkdir -p apps/web apps/api packages/types packages/config

# Setup backend
cd apps/api
pnpm init
pnpm add express prisma @prisma/client apify-client openai @pinecone-database/pinecone bullmq ioredis
pnpm add -D typescript @types/node @types/express ts-node-dev

# Setup frontend
cd ../web
pnpm create vite . --template react-ts
pnpm add react-router-dom zustand @tanstack/react-query recharts
pnpm add -D tailwindcss

# Initialize Prisma
cd ../api
npx prisma init
```

### Development Workflow (Once Implemented)
```bash
# Start PostgreSQL (Docker)
docker run --name x-rag-postgres -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:16

# Start Redis (Docker)
docker run --name x-rag-redis -p 6379:6379 -d redis:7

# Database migrations
cd apps/api
npx prisma migrate dev           # Apply migrations
npx prisma generate              # Regenerate Prisma Client
npx prisma studio                # Open database GUI

# Run backend
cd apps/api
pnpm dev                         # Starts on http://localhost:3001

# Run frontend
cd apps/web
pnpm dev                         # Starts on http://localhost:5173

# Build for production
pnpm --filter api build
pnpm --filter web build
```

### Testing (When Implemented)
```bash
# Unit tests
pnpm --filter api test
pnpm --filter web test

# E2E tests (optional)
pnpm --filter web test:e2e
```

## Database Schema

### Key Models (from ARCHITECTURE.md)

**Profile**
- Stores X profile metadata (username, bio, follower counts)
- Links to tweets via one-to-many relationship
- Tracks scraping status: `pending | in_progress | completed | failed`

**ScrapedTweet**
- Individual tweets with engagement metrics
- Thread support via `isThread` and `threadId`
- Links to Profile via foreign key
- `vectorized` flag tracks embedding status

**VectorDocument** (stored in Pinecone/ChromaDB)
- Links to ScrapedTweet via `contentId`
- Contains 1536-dimensional embedding vector
- Metadata for filtering: username, createdAt, engagement score

## Tech Stack Rationale

### Backend
- **Express.js**: Simple, battle-tested, massive middleware ecosystem
- **Prisma**: Type-safe ORM with excellent TypeScript integration
- **BullMQ + Redis**: Job queue for async scraping tasks
- **Apify**: Managed scraping (handles rate limits, proxies, anti-bot measures)

### Frontend
- **Vite**: Faster dev server than CRA, better TypeScript support
- **Zustand**: Minimal state management with async support
- **shadcn/ui**: Accessible, customizable components (copy-paste, not dependency)
- **Recharts**: Declarative React charting library

### AI/ML
- **OpenAI**: `text-embedding-3-small` for embeddings ($0.02/1M tokens), GPT-4/5.2 for chat
- **Pinecone**: Managed vector DB (free tier: 100K vectors) - ChromaDB for local dev

## Environment Variables

Required API keys (see `.env.example` for full configuration):
- `APIFY_API_KEY`: For X profile scraping
- `OPENAI_API_KEY`: For embeddings and GPT
- `PINECONE_API_KEY`, `PINECONE_ENVIRONMENT`, `PINECONE_INDEX_NAME`: Vector database
- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis connection for job queue

## Code Guidelines

### TypeScript Standards
- **Strict mode enabled**: All TypeScript must pass strict type checking
- **Shared types**: Define interfaces in `packages/types/` for cross-app usage
- **No implicit any**: Always provide explicit types

### API Design
- RESTful endpoints with clear resource naming
- Standard HTTP status codes
- Request validation using Zod schemas
- Error responses follow consistent format: `{ error: string, details?: any }`

### Component Architecture (Frontend)
- **Custom hooks**: Encapsulate business logic (e.g., `useRAG`, `useProfiles`)
- **Component composition**: Prefer small, focused components
- **Tailwind CSS**: Use utility classes for styling
- **No prop drilling**: Use Zustand for global state

### Service Layer (Backend)
- Each service is a class with single responsibility
- Services are injected, not globally imported (supports testing)
- All external API calls must have error handling and retries
- Use factory pattern for abstraction (VectorStore, Scraper)

## Extensibility Points

### Adding New Social Platforms
Implement the `IScraper` interface:
```typescript
interface IScraper {
  scrapeProfile(profileUrl: string): Promise<ScrapedContent[]>;
  scrapePost(postUrl: string): Promise<ScrapedContent>;
}
```

Then add to `ScraperFactory`:
```typescript
class LinkedInScraper implements IScraper { /* ... */ }
class RedditScraper implements IScraper { /* ... */ }
```

### Switching Vector Databases
The `VectorStore` interface allows swapping providers:
- Pinecone (managed, serverless)
- Weaviate (self-hosted, GraphQL API)
- ChromaDB (lightweight, local)
- Qdrant (high performance, Rust-based)

Implement the interface and update dependency injection.

### Custom Embedding Models
Modify `EmbeddingService` to use alternatives:
- OpenAI Ada v3
- Cohere embeddings
- Open-source models (Sentence Transformers)

## Common Pitfalls to Avoid

1. **Don't re-scrape**: Always check if tweets already exist in DB before fetching
2. **Chunking strategy**: Tweets are small (280 chars) - single tweets = 1 chunk, threads = multiple chunks with context
3. **Rate limiting**: Apify handles X rate limits, but you must rate-limit OpenAI API calls
4. **Vector metadata**: Always store profile/date metadata for filtering similarity search
5. **Environment separation**: Use ChromaDB locally, Pinecone in production (avoid dev costs)
6. **Prisma migrations**: Always generate client after schema changes (`npx prisma generate`)

## Implementation Phases

The project follows a 5-phase implementation plan (see PROJECT_PLAN.md):

1. **Phase 1**: Project setup and foundation (monorepo, TypeScript, basic skeleton)
2. **Phase 2**: Scraping infrastructure (Apify integration, job queue, data storage)
3. **Phase 3**: Vectorization & RAG pipeline (chunking, embeddings, vector DB, GPT integration)
4. **Phase 4**: Frontend UI (profile management, chat interface, visualizations)
5. **Phase 5**: Polish & production (error handling, testing, deployment)

## Current Status

**Status**: Planning phase - no code implemented yet

The repository contains comprehensive documentation but no actual implementation. When starting development:
1. Begin with Phase 1 (monorepo initialization)
2. Follow the step-by-step setup in SETUP.md
3. Refer to ARCHITECTURE.md for design decisions
4. Use PROJECT_PLAN.md for task breakdown and time estimates

## Cost Estimates

MVP estimated monthly costs (from TECH_STACK.md):
- Apify: ~$10/month (100 profiles)
- OpenAI: ~$15/month (embeddings + chat)
- Pinecone: Free tier (100K vectors)
- Railway/Render: ~$5/month (PostgreSQL)
- Vercel: Free tier
- **Total**: ~$30/month

## Additional Documentation

- **ARCHITECTURE.md**: Detailed component design, data models, scalability considerations
- **TECH_STACK.md**: Technology choices and rationale, alternatives considered
- **PROJECT_PLAN.md**: 5-phase implementation roadmap with time estimates
- **SETUP.md**: Step-by-step setup instructions and troubleshooting
- **QUICK_START.md**: TL;DR guide to get started in 5 minutes
