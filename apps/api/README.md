# X RAG Explorer - Backend API

Backend API service for X (Twitter) profile analysis with Retrieval-Augmented Generation.

## Quick Start

```bash
# Install dependencies
pnpm install

# Set up environment variables
# Edit apps/api/.env with your configuration

# Set up database (requires PostgreSQL running)
pnpm prisma:generate
pnpm prisma:migrate

# Start development server
pnpm dev
```

The server will start at http://localhost:3001

## Available Scripts

- `pnpm dev` - Start development server with hot reload
- `pnpm build` - Build for production
- `pnpm start` - Start production server
- `pnpm prisma:generate` - Generate Prisma Client
- `pnpm prisma:migrate` - Run database migrations
- `pnpm prisma:studio` - Open Prisma Studio (database GUI)

## Environment Variables

See `apps/api/.env` for configuration. Required variables:

- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string
- `FRONTEND_URL` - Frontend URL for CORS
- `PORT` - Server port (default: 3001)

Optional API keys (needed for full functionality):
- `APIFY_API_KEY` - For X profile scraping
- `OPENAI_API_KEY` - For embeddings and GPT
- `PINECONE_API_KEY` - For vector database

## API Endpoints

### Health Check
```
GET /health
```

Returns server health status and database connection.

### API Info
```
GET /api
```

Returns API information and available endpoints.

## Database

The API uses PostgreSQL with Prisma ORM. Schema includes:

- **Profile** - X user profiles
- **Tweet** - Scraped tweets with engagement metrics

## Architecture

```
src/
├── index.ts          # Express server entry point
├── routes/           # API route handlers
├── services/         # Business logic (Apify, OpenAI, Vector DB)
├── models/           # Data models
└── utils/            # Utilities (env validation, etc.)
```

## Next Steps

1. Implement profile routes (`/api/profiles`)
2. Set up Apify scraping service
3. Implement job queue with BullMQ
4. Add vectorization pipeline
5. Implement RAG chat endpoint
