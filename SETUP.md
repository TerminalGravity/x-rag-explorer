# Setup Guide

## Prerequisites

Before starting, ensure you have:

- **Node.js 20+** installed ([Download](https://nodejs.org/))
- **pnpm** installed (`npm install -g pnpm`)
- **Git** installed
- **Docker** (optional, for local PostgreSQL)
- API keys ready:
  - Apify API key
  - OpenAI API key
  - Pinecone API key (or plan to use ChromaDB locally)

---

## Quick Start

### 1. Navigate to Project
```bash
cd x-rag-explorer
```

### 2. Initialize Monorepo

```bash
# Initialize root package.json
pnpm init

# Create monorepo structure
mkdir -p apps/web apps/api packages/types packages/config

# Set up workspace in package.json (add this):
{
  "name": "x-rag-explorer",
  "private": true,
  "workspaces": [
    "apps/*",
    "packages/*"
  ]
}
```

### 3. Set Up Backend (API)

```bash
cd apps/api
pnpm init

# Install dependencies
pnpm add express cors dotenv zod
pnpm add @prisma/client prisma
pnpm add bullmq ioredis  # Job queue
pnpm add apify-client    # Apify SDK
pnpm add openai          # OpenAI SDK
pnpm add @pinecone-database/pinecone  # Pinecone

# Dev dependencies
pnpm add -D typescript @types/node @types/express @types/cors
pnpm add -D ts-node-dev tsx nodemon
pnpm add -D prisma

# Initialize TypeScript
npx tsc --init

# Initialize Prisma
npx prisma init
```

**Create `apps/api/tsconfig.json`:**
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules"]
}
```

**Add scripts to `apps/api/package.json`:**
```json
{
  "scripts": {
    "dev": "ts-node-dev --respawn --transpile-only src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "prisma:generate": "prisma generate",
    "prisma:migrate": "prisma migrate dev",
    "prisma:studio": "prisma studio"
  }
}
```

### 4. Set Up Frontend (Web)

```bash
cd ../web

# Create Vite React TypeScript app
pnpm create vite . --template react-ts

# Install dependencies
pnpm install

# Install UI libraries
pnpm add react-router-dom zustand
pnpm add @tanstack/react-query axios
pnpm add recharts  # For charts

# Install Tailwind CSS
pnpm add -D tailwindcss postcss autoprefixer
npx tailwindcss init -p

# Install shadcn/ui
pnpm add -D @types/node
npx shadcn-ui@latest init
# Choose: Default style, Zinc color, CSS variables: yes
```

**Configure Tailwind in `apps/web/tailwind.config.js`:**
```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
```

**Add to `apps/web/src/index.css`:**
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

### 5. Set Up Shared Packages

```bash
# Types package
cd ../../packages/types
pnpm init
pnpm add -D typescript

# Config package
cd ../config
pnpm init
```

### 6. Environment Variables

Create `.env` in project root:

```bash
# Copy example
cp .env.example .env

# Edit with your API keys
nano .env  # or use your preferred editor
```

**`.env.example` template:**
```bash
# Apify Configuration
APIFY_API_KEY=your_apify_api_key_here

# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_ORGANIZATION_ID=  # Optional

# Pinecone Configuration (if using Pinecone)
PINECONE_API_KEY=your_pinecone_api_key_here
PINECONE_ENVIRONMENT=us-east1-gcp  # Your Pinecone environment
PINECONE_INDEX_NAME=x-rag-explorer

# PostgreSQL Database
DATABASE_URL=postgresql://user:password@localhost:5432/x_rag_explorer

# Redis (for job queue)
REDIS_URL=redis://localhost:6379

# Server Configuration
NODE_ENV=development
PORT=3001
FRONTEND_URL=http://localhost:5173

# Optional: Vector DB (if using ChromaDB locally)
CHROMA_HOST=localhost
CHROMA_PORT=8000
```

### 7. Set Up PostgreSQL

**Option A: Docker (Recommended for Development)**
```bash
docker run --name x-rag-postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=x_rag_explorer \
  -p 5432:5432 \
  -d postgres:16
```

**Option B: Local Installation**
- Install PostgreSQL from [postgresql.org](https://www.postgresql.org/download/)
- Create database: `createdb x_rag_explorer`

**Update DATABASE_URL in `.env`:**
```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/x_rag_explorer
```

### 8. Set Up Redis (for Job Queue)

**Option A: Docker**
```bash
docker run --name x-rag-redis -p 6379:6379 -d redis:7
```

**Option B: Local Installation**
- macOS: `brew install redis && brew services start redis`
- Ubuntu: `sudo apt install redis-server`

### 9. Create Database Schema

```bash
cd apps/api

# Edit prisma/schema.prisma (see example below)
# Then run migrations
npx prisma migrate dev --name init
npx prisma generate
```

**Example `prisma/schema.prisma`:**
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Profile {
  id              String    @id @default(cuid())
  username        String    @unique
  displayName     String?
  bio             String?
  followerCount   Int       @default(0)
  followingCount  Int       @default(0)
  profileImageUrl String?
  addedAt         DateTime  @default(now())
  lastScrapedAt   DateTime?
  scrapingStatus  String    @default("pending") // pending, in_progress, completed, failed

  tweets          Tweet[]

  @@map("profiles")
}

model Tweet {
  id           String   @id @default(cuid())
  tweetId      String   @unique
  profileId    String
  text         String
  createdAt    DateTime
  likes        Int      @default(0)
  retweets     Int      @default(0)
  replies      Int      @default(0)
  isThread     Boolean  @default(false)
  threadId     String?
  scrapedAt    DateTime @default(now())
  vectorized   Boolean  @default(false)

  profile      Profile  @relation(fields: [profileId], references: [id], onDelete: Cascade)

  @@map("tweets")
  @@index([profileId])
  @@index([createdAt])
}
```

### 10. Initialize Pinecone Index

**Option A: Via Pinecone Console**
1. Go to [pinecone.io](https://www.pinecone.io/)
2. Create a new index:
   - Name: `x-rag-explorer`
   - Dimensions: `1536` (for OpenAI text-embedding-3-small)
   - Metric: `cosine`
   - Environment: Choose your region

**Option B: Via Code (after first run)**
```typescript
// apps/api/src/scripts/init-pinecone.ts
import { Pinecone } from '@pinecone-database/pinecone';

const pinecone = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY!,
});

await pinecone.createIndex({
  name: 'x-rag-explorer',
  dimension: 1536,
  metric: 'cosine',
  spec: {
    serverless: {
      cloud: 'aws',
      region: 'us-east-1',
    },
  },
});
```

---

## Running the Application

### Development Mode

**Terminal 1: Start Redis (if not using Docker)**
```bash
redis-server
```

**Terminal 2: Start Backend**
```bash
cd apps/api
pnpm dev
# Server should start at http://localhost:3001
```

**Terminal 3: Start Frontend**
```bash
cd apps/web
pnpm dev
# Vite dev server should start at http://localhost:5173
```

### Access the Application
- Frontend: http://localhost:5173
- Backend API: http://localhost:3001
- Prisma Studio: `cd apps/api && npx prisma studio` → http://localhost:5555

---

## Verify Setup

### 1. Check Backend Health
```bash
curl http://localhost:3001/health
# Expected: {"status":"ok"}
```

### 2. Check Database Connection
```bash
cd apps/api
npx prisma studio
# Should open at http://localhost:5555
```

### 3. Test Apify Connection
```bash
# In apps/api/src, create a test script
node -e "
const { ApifyClient } = require('apify-client');
const client = new ApifyClient({ token: process.env.APIFY_API_KEY });
client.user().get().then(user => console.log('Apify user:', user.username));
"
```

### 4. Test OpenAI Connection
```bash
node -e "
const OpenAI = require('openai');
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
openai.embeddings.create({ model: 'text-embedding-3-small', input: 'test' })
  .then(() => console.log('OpenAI connected successfully'));
"
```

---

## Troubleshooting

### Issue: "Module not found"
**Solution:** Run `pnpm install` in the affected directory

### Issue: "Database connection error"
**Solution:**
- Ensure PostgreSQL is running
- Check `DATABASE_URL` in `.env`
- Run `npx prisma generate`

### Issue: "Redis connection failed"
**Solution:**
- Ensure Redis is running (`redis-cli ping` should return `PONG`)
- Check `REDIS_URL` in `.env`

### Issue: "Apify API error"
**Solution:**
- Verify API key at [console.apify.com](https://console.apify.com/)
- Check API key has correct permissions

### Issue: "Port already in use"
**Solution:**
```bash
# Kill process on port 3001
lsof -ti:3001 | xargs kill -9

# Or change PORT in .env
PORT=3002
```

---

## Next Steps

Once setup is complete, follow the implementation plan in [`PROJECT_PLAN.md`](./PROJECT_PLAN.md).

Start with:
1. Creating the basic Express server structure
2. Setting up API routes
3. Implementing the Apify scraper service

---

## Useful Commands

```bash
# Monorepo management
pnpm install              # Install all dependencies
pnpm -r build             # Build all packages

# Database
cd apps/api
npx prisma studio         # Open Prisma Studio
npx prisma migrate dev    # Create new migration
npx prisma generate       # Regenerate Prisma Client

# Development
pnpm --filter api dev     # Run only backend
pnpm --filter web dev     # Run only frontend

# Production build
pnpm --filter api build
pnpm --filter web build
```

---

**You're all set! 🎉 Start building in Phase 1 of the PROJECT_PLAN.md**
