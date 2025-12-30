#!/bin/bash

# X RAG Explorer - Phase 2 Setup Script
# This script helps set up PostgreSQL, Redis, and run database migrations

set -e

echo "🚀 X RAG Explorer - Phase 2 Setup"
echo "=================================="
echo ""

# Colors for output
GREEN='\033[0.32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker is not installed. Please install Docker first.${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Docker is installed${NC}"
echo ""

# Function to start PostgreSQL
start_postgres() {
    echo "📦 Starting PostgreSQL container..."

    if docker ps -a | grep -q x-rag-postgres; then
        echo -e "${YELLOW}⚠️  PostgreSQL container already exists${NC}"
        docker start x-rag-postgres || true
    else
        docker run --name x-rag-postgres \
            -e POSTGRES_USER=postgres \
            -e POSTGRES_PASSWORD=postgres \
            -e POSTGRES_DB=x_rag_explorer \
            -p 5432:5432 \
            -d postgres:16
    fi

    echo -e "${GREEN}✓ PostgreSQL started on port 5432${NC}"
    echo "  Database: x_rag_explorer"
    echo "  User: postgres"
    echo "  Password: postgres"
    echo ""
}

# Function to start Redis
start_redis() {
    echo "📦 Starting Redis container..."

    if docker ps -a | grep -q x-rag-redis; then
        echo -e "${YELLOW}⚠️  Redis container already exists${NC}"
        docker start x-rag-redis || true
    else
        docker run --name x-rag-redis \
            -p 6379:6379 \
            -d redis:7
    fi

    echo -e "${GREEN}✓ Redis started on port 6379${NC}"
    echo ""
}

# Function to check .env file
check_env() {
    echo "🔍 Checking .env file..."

    if [ ! -f "../../.env" ]; then
        echo -e "${YELLOW}⚠️  .env file not found. Creating from .env.example...${NC}"
        cp ../../.env.example ../../.env
        echo -e "${RED}❗ Please edit .env and add your API keys before continuing${NC}"
        echo "   Required: APIFY_API_KEY, OPENAI_API_KEY (for Phase 3)"
        echo ""
        exit 1
    fi

    echo -e "${GREEN}✓ .env file exists${NC}"
    echo ""
}

# Function to run Prisma migrations
run_migrations() {
    echo "🔄 Running Prisma migrations..."

    # Wait for PostgreSQL to be ready
    echo "Waiting for PostgreSQL to be ready..."
    sleep 3

    # Generate Prisma Client
    pnpm prisma generate

    # Run migrations
    pnpm prisma migrate dev --name init

    echo -e "${GREEN}✓ Database migrations complete${NC}"
    echo ""
}

# Main setup flow
main() {
    echo "What would you like to do?"
    echo "1) Full setup (PostgreSQL + Redis + Migrations)"
    echo "2) Start PostgreSQL only"
    echo "3) Start Redis only"
    echo "4) Run migrations only"
    echo "5) Check service status"
    echo ""
    read -p "Enter choice [1-5]: " choice

    case $choice in
        1)
            start_postgres
            start_redis
            check_env
            run_migrations
            echo -e "${GREEN}✅ Setup complete!${NC}"
            echo ""
            echo "Next steps:"
            echo "  1. Edit .env with your API keys"
            echo "  2. Run: pnpm dev"
            echo "  3. Test: curl http://localhost:3001/health"
            ;;
        2)
            start_postgres
            echo -e "${GREEN}✅ PostgreSQL started${NC}"
            ;;
        3)
            start_redis
            echo -e "${GREEN}✅ Redis started${NC}"
            ;;
        4)
            check_env
            run_migrations
            echo -e "${GREEN}✅ Migrations complete${NC}"
            ;;
        5)
            echo "Checking service status..."
            echo ""
            echo "PostgreSQL:"
            docker ps --filter "name=x-rag-postgres" --format "  Status: {{.Status}}"
            echo ""
            echo "Redis:"
            docker ps --filter "name=x-rag-redis" --format "  Status: {{.Status}}"
            ;;
        *)
            echo -e "${RED}Invalid choice${NC}"
            exit 1
            ;;
    esac
}

main
