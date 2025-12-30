# Quick Start Guide

**Welcome to X RAG Explorer!** 🚀

This is your project directory. Everything is documented and ready for you to start building.

---

## 📖 What to Read First

**Start here →** [`README.md`](./README.md)
- Overview of the project
- What it does and why it's cool

**Then read →** [`ARCHITECTURE.md`](./ARCHITECTURE.md)
- How everything fits together
- Component design and data flow

**Check this →** [`TECH_STACK.md`](./TECH_STACK.md)
- Why we chose each technology
- Alternatives considered
- Cost estimates

**Follow this →** [`PROJECT_PLAN.md`](./PROJECT_PLAN.md)
- Step-by-step implementation roadmap
- Time estimates for each phase
- Success metrics

**When ready to code →** [`SETUP.md`](./SETUP.md)
- Detailed setup instructions
- Environment configuration
- Troubleshooting guide

---

## ⚡ TL;DR - Get Started in 5 Minutes

```bash
# 1. You're already here!
cd x-rag-explorer

# 2. Initialize monorepo
pnpm init

# 3. Create structure
mkdir -p apps/web apps/api packages/types

# 4. Set up backend
cd apps/api
pnpm init
pnpm add express prisma @prisma/client apify-client openai
pnpm add -D typescript @types/node @types/express ts-node-dev

# 5. Set up frontend
cd ../web
pnpm create vite . --template react-ts
pnpm install
pnpm add react-router-dom zustand recharts

# 6. Create .env file
cd ../..
cp .env.example .env
# Add your API keys to .env

# 7. Start PostgreSQL and Redis (Docker)
docker run --name x-rag-postgres -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:16
docker run --name x-rag-redis -p 6379:6379 -d redis:7

# 8. Set up database
cd apps/api
npx prisma migrate dev --name init

# 9. Start development
cd apps/api && pnpm dev  # Terminal 1
cd apps/web && pnpm dev  # Terminal 2

# 10. Open http://localhost:5173 and start building!
```

---

## 🎯 Your First Tasks

When you're ready to start coding, here's what to do:

### Phase 1: Basic Setup (Do this first!)
1. ✅ Initialize the monorepo structure
2. ✅ Set up Express.js backend with TypeScript
3. ✅ Set up React frontend with Vite
4. ✅ Create `.env` file with API keys
5. ✅ Get PostgreSQL and Redis running
6. ✅ Create initial database schema with Prisma

### Phase 2: Build the Scraper
1. Create `ApifyService` to scrape X profiles
2. Set up job queue with BullMQ
3. Store scraped tweets in PostgreSQL
4. Test with a real X profile

### Phase 3: Build RAG Pipeline
1. Implement text chunking strategy
2. Generate embeddings with OpenAI
3. Store vectors in Pinecone
4. Build query pipeline (embed → search → GPT)

### Phase 4: Build the UI
1. Create profile management interface
2. Create chat interface for RAG
3. Add data visualizations (charts, timelines)
4. Connect everything together

---

## 🔑 API Keys You'll Need

Before starting, make sure you have:

1. **Apify API Key**
   - Get it at: https://console.apify.com/
   - Free tier: $5 credits
   - Needed for: Scraping X profiles

2. **OpenAI API Key**
   - Get it at: https://platform.openai.com/
   - Needed for: Embeddings and GPT-5.2
   - Estimated cost: ~$15/month for MVP

3. **Pinecone API Key** (optional for MVP)
   - Get it at: https://www.pinecone.io/
   - Free tier: 1 index, 100K vectors
   - Alternative: Use ChromaDB locally (free)

---

## 📁 Project Structure (After Setup)

```
x-rag-explorer/
├── apps/
│   ├── api/              # Express backend
│   │   ├── src/
│   │   │   ├── services/    # Apify, OpenAI, Pinecone
│   │   │   ├── routes/      # API endpoints
│   │   │   └── index.ts     # Server entry
│   │   └── prisma/          # Database schema
│   └── web/              # React frontend
│       └── src/
│           ├── components/  # UI components
│           ├── hooks/       # Custom React hooks
│           └── stores/      # Zustand state
├── packages/
│   ├── types/            # Shared TypeScript types
│   └── config/           # Shared configs
├── .env                  # Your API keys (DO NOT COMMIT)
├── .gitignore
└── Documentation files (you are here!)
```

---

## 🎓 Learning Opportunities

As you build this project, you'll learn:

✨ **RAG Architecture** - How to build retrieval-augmented generation systems
🔍 **Vector Search** - Semantic similarity and embeddings
🌐 **Full-Stack TypeScript** - End-to-end type safety
📊 **Data Pipeline Design** - ETL for social media data
🚀 **Production Deployment** - Hosting, monitoring, scaling

---

## 💡 Pro Tips

1. **Start small**: Get one profile scraping before building the whole UI
2. **Test early**: Use Prisma Studio to inspect your database
3. **Check costs**: Monitor OpenAI API usage to avoid surprises
4. **Use the docs**: All four documentation files have valuable info
5. **Ask questions**: The architecture decisions are all documented

---

## 🆘 Need Help?

- **Setup issues?** → See [`SETUP.md`](./SETUP.md) Troubleshooting section
- **Architecture questions?** → See [`ARCHITECTURE.md`](./ARCHITECTURE.md)
- **What to build next?** → See [`PROJECT_PLAN.md`](./PROJECT_PLAN.md)
- **Why this tech?** → See [`TECH_STACK.md`](./TECH_STACK.md)

---

## 🎬 Ready to Start?

```bash
# Open the full setup guide
cat SETUP.md

# Or jump straight to Phase 1 of the project plan
cat PROJECT_PLAN.md

# Happy coding! 🚀
```

---

**Last Updated:** 2025-12-30
**Status:** 🟢 Documentation Complete - Ready to Build!
