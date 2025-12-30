# X RAG Explorer

**Intelligent X (Twitter) Profile Analysis with Retrieval-Augmented Generation**

## 🎯 Project Overview

X RAG Explorer is a full-stack application that scrapes X (Twitter) profiles, vectorizes the content, and enables intelligent Q&A through RAG (Retrieval-Augmented Generation) powered by OpenAI GPT-5.2.

### Key Features

- **Apify-Powered Scraping**: Reliable, managed scraping of X profiles, posts, and threads
- **Vector Database Storage**: Semantic search capabilities across scraped content
- **RAG-Based Q&A**: Ask questions about any profile's content and get contextual answers
- **React Dashboard**: Intuitive UI for managing profiles, visualizing data, and interacting with the RAG system
- **Extensible Architecture**: Designed to easily add more social platforms (LinkedIn, Reddit, etc.)

## 🏗️ Architecture

```
┌─────────────────┐
│   React UI      │  ← User interacts here
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Backend API    │  ← Express/FastAPI server
└────────┬────────┘
         │
    ┌────┴────────────────┬─────────────┐
    ▼                     ▼             ▼
┌─────────┐        ┌──────────┐   ┌─────────┐
│  Apify  │        │ Vector   │   │ OpenAI  │
│ Scraper │        │ Database │   │   API   │
└─────────┘        └──────────┘   └─────────┘
```

## 📋 Current Status

**Project Phase**: Initial Setup

The project structure and documentation are ready. Next steps will include:
1. Backend service implementation
2. Frontend React application
3. Vector database integration
4. RAG pipeline setup

## 📚 Documentation

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) - Detailed technical architecture
- [`TECH_STACK.md`](./TECH_STACK.md) - Technology choices and rationale
- [`PROJECT_PLAN.md`](./PROJECT_PLAN.md) - Implementation roadmap
- [`SETUP.md`](./SETUP.md) - Setup and installation guide

## 🚀 Quick Start

```bash
# Navigate to project
cd x-rag-explorer

# Install dependencies (once implemented)
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your API keys

# Start development
npm run dev
```

## 🔑 Required API Keys

- **Apify API Key**: For X profile scraping
- **OpenAI API Key**: For embeddings and GPT-5.2
- **Vector DB Credentials**: Depending on chosen provider (Pinecone/Weaviate/ChromaDB)

## 🎓 Learning Goals

This project demonstrates:
- Modern RAG architecture patterns
- Social media data processing pipelines
- Vector search and semantic retrieval
- Full-stack TypeScript development
- Scalable scraping infrastructure

---

**Created**: 2025-12-30
**Status**: 🟡 Planning Phase
