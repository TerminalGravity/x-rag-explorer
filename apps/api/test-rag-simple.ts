#!/usr/bin/env tsx

/**
 * Simple RAG Pipeline Test
 *
 * This script tests the RAG pipeline end-to-end:
 * 1. Creates test data (simulated profile and chunks)
 * 2. Generates embeddings
 * 3. Stores in pgvector
 * 4. Performs a test query
 *
 * Run with: pnpm tsx test-rag-simple.ts
 */

import { PrismaClient } from '@prisma/client';
import { getVoyageService } from './src/services/embedding/voyage.service';
import { getPgVectorService } from './src/services/vector/pgvector.service';
import { getRAGService } from './src/services/rag/rag.service';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  console.log('🧪 Testing RAG Pipeline...\n');

  try {
    // Step 1: Check environment variables
    console.log('1️⃣ Checking environment variables...');
    if (!process.env.VOYAGE_API_KEY) {
      throw new Error('VOYAGE_API_KEY not set in .env file');
    }
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY not set in .env file');
    }
    console.log('✅ Environment variables configured\n');

    // Step 2: Create test profile
    console.log('2️⃣ Creating test profile...');
    const testProfile = await prisma.profile.upsert({
      where: { username: 'test_rag_user' },
      create: {
        username: 'test_rag_user',
        displayName: 'RAG Test User',
        bio: 'Test profile for RAG pipeline',
      },
      update: {},
    });
    console.log(`✅ Profile created: @${testProfile.username}\n`);

    // Step 3: Create test content chunks
    console.log('3️⃣ Creating test content chunks...');
    const testContents = [
      'Artificial intelligence is revolutionizing how we approach problem-solving and automation.',
      'Machine learning models can now generate images, text, and even code.',
      'The future of AI includes multimodal systems that understand text, images, and video.',
      'Climate change is one of the most pressing challenges facing humanity today.',
      'Renewable energy sources like solar and wind are becoming more cost-effective.',
    ];

    // Delete existing test chunks
    await prisma.contentChunk.deleteMany({
      where: { profileId: testProfile.id },
    });

    const chunks = await Promise.all(
      testContents.map((content, idx) =>
        prisma.contentChunk.create({
          data: {
            profileId: testProfile.id,
            sourceType: 'text',
            sourceId: `test-tweet-${idx}`,
            content,
            metadata: {
              username: testProfile.username,
              tweetId: `test-${idx}`,
              createdAt: new Date().toISOString(),
              likes: Math.floor(Math.random() * 1000),
            },
            tokenCount: content.split(' ').length * 1.3,
          },
        })
      )
    );
    console.log(`✅ Created ${chunks.length} test chunks\n`);

    // Step 4: Generate embeddings
    console.log('4️⃣ Generating embeddings with Voyage-multimodal-3...');
    const voyageService = getVoyageService();
    const embeddingResults = await voyageService.embedTexts(
      testContents,
      'document'
    );
    console.log(`✅ Generated ${embeddingResults.length} embeddings\n`);

    // Step 5: Store embeddings in pgvector
    console.log('5️⃣ Storing embeddings in pgvector...');
    const vectorService = getPgVectorService(prisma);
    const { processed, failed } = await vectorService.batchUpsertEmbeddings(
      chunks.map((chunk, idx) => ({
        chunkId: chunk.id,
        embedding: embeddingResults[idx].embedding,
      }))
    );
    console.log(`✅ Stored ${processed} embeddings (${failed} failed)\n`);

    // Update profile vectorization status
    await prisma.profile.update({
      where: { id: testProfile.id },
      data: { vectorizedAt: new Date() },
    });

    // Step 6: Perform RAG query
    console.log('6️⃣ Performing RAG query...');
    const ragService = getRAGService(prisma);

    const testQuery = 'What topics are discussed related to AI and technology?';
    console.log(`Query: "${testQuery}"\n`);

    const { stream, sources } = await ragService.query(testQuery, {
      profileIds: [testProfile.id],
      topK: 3,
      temperature: 0.7,
    });

    // Display sources
    console.log('📊 Sources found:');
    sources.forEach((source, idx) => {
      console.log(
        `  [${idx + 1}] Similarity: ${(source.similarity * 100).toFixed(1)}% | ${source.content.substring(0, 60)}...`
      );
    });
    console.log();

    // Stream response
    console.log('🤖 RAG Response (streaming):');
    console.log('─'.repeat(60));
    let fullResponse = '';
    for await (const chunk of stream) {
      process.stdout.write(chunk);
      fullResponse += chunk;
    }
    console.log('\n' + '─'.repeat(60) + '\n');

    // Step 7: Test vector similarity search directly
    console.log('7️⃣ Testing vector similarity search...');
    const searchResults = await ragService.searchOnly(
      'artificial intelligence and machine learning',
      {
        profileIds: [testProfile.id],
        topK: 3,
      }
    );
    console.log(`✅ Found ${searchResults.length} similar results\n`);

    // Display results
    searchResults.forEach((result, idx) => {
      console.log(`  [${idx + 1}] Similarity: ${(result.similarity * 100).toFixed(1)}%`);
      console.log(`      ${result.content.substring(0, 80)}...\n`);
    });

    console.log('✅ RAG Pipeline Test Complete!\n');
    console.log('Next steps:');
    console.log('  1. Add real profiles with scraping');
    console.log('  2. Vectorize scraped content');
    console.log('  3. Test with actual queries via API endpoints');
    console.log('  4. Build frontend integration\n');
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
