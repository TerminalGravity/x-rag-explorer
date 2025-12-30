# Technology Stack

## Overview

X RAG Explorer uses a modern, type-safe stack optimized for developer experience and production reliability.

---

## Frontend

### Core Framework: **React 18+ with TypeScript**

**Why React?**
- Component reusability for data visualizations
- Rich ecosystem for charting (Recharts, D3.js)
- Excellent TypeScript support
- Large community for AI/ML UI patterns

**Why TypeScript?**
- Type safety for complex data structures (vectors, embeddings)
- Better IDE support for large codebase
- Catch errors at compile time vs runtime
- Self-documenting code

### State Management: **Zustand** (recommended)

**Alternatives considered:**
- Redux Toolkit (too verbose for this project size)
- React Context (insufficient for complex async state)
- Jotai (less mature ecosystem)

**Why Zustand?**
- Minimal boilerplate
- Built-in async support
- DevTools integration
- TypeScript-first design

### UI Framework: **Tailwind CSS + shadcn/ui**

**Why Tailwind?**
- Utility-first approach speeds up development
- Small bundle size with purging
- Consistent design system

**Why shadcn/ui?**
- Accessible components out of the box
- Customizable, not a black box
- Copy-paste approach (no heavy dependency)

### Data Visualization: **Recharts**

**Alternatives considered:**
- D3.js (too low-level for MVP)
- Chart.js (less React-friendly)

**Why Recharts?**
- Declarative React components
- Responsive by default
- Good TypeScript support

---

## Backend

### Runtime: **Node.js 20+ with TypeScript**

**Why Node.js?**
- Same language as frontend (full-stack TypeScript)
- Excellent async I/O for API-heavy workload
- Rich ecosystem for AI/ML tooling

### Framework: **Express.js**

**Alternatives considered:**
- Fastify (overkill for MVP)
- NestJS (too opinionated)
- Hono (less mature)

**Why Express?**
- Battle-tested, minimal bugs
- Massive middleware ecosystem
- Simple to understand and debug
- Easy migration to Fastify later if needed

### Database: **PostgreSQL** (for relational data)

**Schema:**
- Profiles metadata
- Scraping job history
- User settings

**Why PostgreSQL?**
- ACID compliance
- JSON support for flexible schemas
- pgvector extension (optional for small-scale vector storage)
- Excellent TypeScript ORMs (Prisma, Drizzle)

### ORM: **Prisma**

**Why Prisma?**
- Type-safe database client
- Automatic migrations
- Excellent TypeScript integration
- Great DevEx with Prisma Studio

---

## Vector Database

### Recommended: **Pinecone** (Starter Plan)

**Why Pinecone?**
- Managed service (no DevOps overhead)
- Free tier: 1 index, 100K vectors
- Built-in metadata filtering
- Fast similarity search (<100ms)
- Excellent documentation

**Alternative for Local Dev: ChromaDB**
- Runs locally, no cloud dependencies
- Good for testing and development
- Easy migration to Pinecone for production

**Future Consideration: Qdrant**
- If self-hosting is needed
- More cost-effective at scale
- Rust-based (high performance)

---

## External APIs & Services

### Scraping: **Apify**

**Why Apify over DIY scraping?**
- Handles rate limiting automatically
- Manages proxies and anti-bot measures
- Pre-built X/Twitter actors (scrapers)
- Usage-based pricing (pay per scrape)
- Reduces maintenance burden

**Apify Actors to Use:**
- `apify/twitter-scraper` - Profile and tweet scraping
- `apify/twitter-search-scraper` - Keyword search

### AI/ML: **OpenAI API**

**Embeddings: `text-embedding-3-small`**
- Cost-effective: $0.02 per 1M tokens
- 1536 dimensions (good for most use cases)
- Fast inference

**Chat: `gpt-4` or `gpt-5.2` (when available)**
- High-quality RAG responses
- Function calling support (future feature)
- Streaming support

**Why OpenAI over alternatives?**
- Best-in-class models (GPT-5.2)
- Reliable API uptime
- Comprehensive documentation
- Good rate limits on paid tier

**Future Consideration: Anthropic Claude**
- Longer context windows (100K+ tokens)
- May reduce need for vector search in some cases

---

## Development Tools

### Build Tool: **Vite**

**Why Vite over Create React App?**
- Faster dev server (ESBuild)
- Better TypeScript support
- Modern defaults (ES modules)
- CRA is deprecated

### Package Manager: **pnpm**

**Why pnpm over npm/yarn?**
- Faster installs (symlinks)
- Disk space efficient
- Strict dependency resolution (fewer bugs)

### Code Quality

- **ESLint**: Linting (Airbnb config + TypeScript rules)
- **Prettier**: Code formatting
- **Husky + lint-staged**: Pre-commit hooks

### Testing

- **Vitest**: Unit tests (faster than Jest)
- **React Testing Library**: Component tests
- **Playwright**: E2E tests (optional for MVP)

---

## Deployment

### Recommended Stack

**Frontend:** **Vercel** or **Netlify**
- Free tier for MVP
- Automatic deployments from Git
- Edge caching

**Backend:** **Railway** or **Render**
- Easy PostgreSQL provisioning
- Auto-deploy from Git
- Affordable pricing ($5-10/month)

**Vector DB:** **Pinecone** (managed)

### Environment Variables

Store in `.env` files (never commit to Git):
```bash
# Apify
APIFY_API_KEY=

# OpenAI
OPENAI_API_KEY=

# Pinecone
PINECONE_API_KEY=
PINECONE_ENVIRONMENT=
PINECONE_INDEX_NAME=

# Database
DATABASE_URL=

# App Config
NODE_ENV=development
PORT=3001
FRONTEND_URL=http://localhost:5173
```

---

## Cost Estimate (MVP)

| Service | Free Tier | Paid Estimate (MVP) |
|---------|-----------|---------------------|
| Apify | $5 free credits | ~$10/month (100 profiles) |
| OpenAI | - | ~$15/month (embeddings + chat) |
| Pinecone | 1 free index (100K vectors) | Free tier sufficient |
| Railway/Render | Free tier | ~$5/month (PostgreSQL) |
| Vercel | Unlimited | Free tier sufficient |
| **Total** | - | **~$30/month** |

---

## Monorepo Structure

```
x-rag-explorer/
├── apps/
│   ├── web/          # React frontend (Vite)
│   └── api/          # Express backend
├── packages/
│   ├── types/        # Shared TypeScript types
│   ├── config/       # Shared configs (ESLint, TS)
│   └── utils/        # Shared utilities
├── prisma/           # Database schema
├── .env.example      # Example environment variables
└── package.json      # Monorepo root
```

**Why monorepo?**
- Share types between frontend and backend
- Single `npm install` for entire project
- Coordinated versioning
- Easier refactoring

**Tool:** **Turborepo** (optional)
- Intelligent caching
- Parallel task execution
- Used by Vercel (well-maintained)

---

## Key Architectural Decisions

### 1. TypeScript Everywhere
**Benefit:** End-to-end type safety, fewer runtime errors

### 2. API-First Design
**Benefit:** Easy to add mobile app later, clear contracts

### 3. Managed Services Over Self-Hosting
**Benefit:** Focus on features, not infrastructure (for MVP)

### 4. Job Queue for Scraping
**Benefit:** Non-blocking API, better UX for long scrapes

### 5. Vector DB Abstraction
**Benefit:** Easy to switch providers (ChromaDB → Pinecone → Qdrant)

---

## Next Steps

See [`PROJECT_PLAN.md`](./PROJECT_PLAN.md) for implementation roadmap.
