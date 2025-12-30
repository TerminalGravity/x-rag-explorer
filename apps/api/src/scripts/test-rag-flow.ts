/**
 * End-to-End RAG Flow Test Script
 * 
 * This script tests the complete RAG pipeline:
 * 1. Database connectivity
 * 2. Embedding service
 * 3. Vector store (Pinecone)
 * 4. Chunking service
 * 5. RAG pipeline (retrieval + generation)
 * 6. Chat API simulation
 * 
 * Usage:
 *   pnpm tsx src/scripts/test-rag-flow.ts
 */

import { EmbeddingService } from '../services/vectorization/EmbeddingService';
import { VectorStore } from '../services/vectorization/VectorStore';
import { RAGPipeline } from '../services/rag/RAGPipeline';
import { ChunkingService } from '../services/vectorization/ChunkingService';
import { prisma } from '../utils/db';

// ============================================================================
// Test Helpers
// ============================================================================

let testsPassed = 0;
let testsFailed = 0;

function logTest(name: string, passed: boolean, details?: string) {
  if (passed) {
    console.log(`✅ ${name}`);
    if (details) console.log(`   ${details}`);
    testsPassed++;
  } else {
    console.error(`❌ ${name}`);
    if (details) console.error(`   ${details}`);
    testsFailed++;
  }
}

function logSection(name: string) {
  console.log(`\n${'='.repeat(70)}`);
  console.log(`${name}`);
  console.log(`${'='.repeat(70)}\n`);
}

// ============================================================================
// Test Functions
// ============================================================================

async function testDatabaseConnection() {
  logSection('1️⃣  Database Connection');

  try {
    await prisma.$queryRaw`SELECT 1`;
    logTest('Database connection', true, 'Successfully connected to PostgreSQL');

    // Check for test data
    const profileCount = await prisma.profile.count();
    const tweetCount = await prisma.tweet.count();
    const chunkCount = await prisma.contentChunk.count();

    console.log(`   📊 Database stats:`);
    console.log(`      - Profiles: ${profileCount}`);
    console.log(`      - Tweets: ${tweetCount}`);
    console.log(`      - Chunks: ${chunkCount}`);

    return true;
  } catch (error) {
    logTest('Database connection', false, error instanceof Error ? error.message : 'Unknown error');
    return false;
  }
}

async function testEmbeddingService() {
  logSection('2️⃣  Embedding Service');

  try {
    const embeddingService = new EmbeddingService();

    // Test connection
    const isConnected = await embeddingService.testConnection();
    logTest('OpenAI connection', isConnected, `Using model: text-embedding-3-small`);

    if (!isConnected) return false;

    // Test single embedding
    const testText = 'This is a test tweet about AI and machine learning.';
    const embedding = await embeddingService.embedText(testText);

    const expectedDimensions = embeddingService.getEmbeddingDimensions();
    const dimensionsMatch = embedding.length === expectedDimensions;

    logTest(
      'Generate single embedding',
      dimensionsMatch,
      `Generated ${embedding.length}/${expectedDimensions} dimensions`
    );

    // Test similarity calculation
    const text1 = 'I love artificial intelligence';
    const text2 = 'AI is amazing';
    const text3 = 'The weather is nice today';

    const [emb1, emb2, emb3] = await Promise.all([
      embeddingService.embedText(text1),
      embeddingService.embedText(text2),
      embeddingService.embedText(text3),
    ]);

    const similaritySame = embeddingService.cosineSimilarity(emb1, emb2);
    const similarityDifferent = embeddingService.cosineSimilarity(emb1, emb3);

    const similarityWorks = similaritySame > similarityDifferent;
    logTest(
      'Cosine similarity',
      similarityWorks,
      `Similar: ${similaritySame.toFixed(3)}, Different: ${similarityDifferent.toFixed(3)}`
    );

    return true;
  } catch (error) {
    logTest('Embedding service', false, error instanceof Error ? error.message : 'Unknown error');
    return false;
  }
}

async function testVectorStore() {
  logSection('3️⃣  Vector Store (Pinecone)');

  try {
    const vectorStore = new VectorStore();

    // Test connection
    const isConnected = await vectorStore.testConnection();
    logTest('Pinecone connection', isConnected);

    if (!isConnected) return false;

    // Get stats
    const stats = await vectorStore.getStats();
    if (stats) {
      console.log(`   📊 Pinecone stats:`);
      console.log(`      - Total vectors: ${stats.totalVectors.toLocaleString()}`);
      console.log(`      - Dimensions: ${stats.dimensions}`);
      console.log(`      - Index fullness: ${(stats.indexFullness * 100).toFixed(2)}%`);
    }

    return true;
  } catch (error) {
    logTest('Vector store', false, error instanceof Error ? error.message : 'Unknown error');
    return false;
  }
}

async function testChunkingService() {
  logSection('4️⃣  Chunking Service');

  try {
    const chunkingService = new ChunkingService();

    // Test chunking logic with sample tweet
    const sampleTweet = {
      id: 'test-tweet-1',
      tweetId: '1234567890',
      profileId: 'test-profile',
      text: 'This is a test tweet about RAG systems. RAG combines retrieval with generation for better AI responses.',
      isThread: false,
      likes: 10,
      retweets: 5,
      replies: 2,
      createdAt: new Date(),
      profile: {
        username: 'testuser',
      },
    };

    const chunks = chunkingService.chunkTweet(sampleTweet);

    logTest(
      'Text chunking',
      chunks.length > 0,
      `Generated ${chunks.length} chunk(s) from sample tweet`
    );

    if (chunks.length > 0) {
      console.log(`   📄 Sample chunk:`);
      console.log(`      - Content: "${chunks[0].content.substring(0, 50)}..."`);
      console.log(`      - Tokens: ${chunks[0].tokenCount}`);
      console.log(`      - Engagement: ${chunks[0].metadata.engagement}`);
    }

    return true;
  } catch (error) {
    logTest('Chunking service', false, error instanceof Error ? error.message : 'Unknown error');
    return false;
  }
}

async function testRAGPipeline() {
  logSection('5️⃣  RAG Pipeline');

  try {
    const ragPipeline = new RAGPipeline();

    // Test pipeline health
    const isHealthy = await ragPipeline.test();
    logTest('RAG pipeline health', isHealthy);

    if (!isHealthy) return false;

    // Check if we have any vectorized data
    const vectorStore = new VectorStore();
    const stats = await vectorStore.getStats();

    if (!stats || stats.totalVectors === 0) {
      console.log(`   ⚠️  No vectors in database - skipping query test`);
      console.log(`   ℹ️  To test queries, first scrape and vectorize a profile`);
      return true;
    }

    // Test a sample query
    console.log(`\n   🔍 Testing sample query...`);
    const result = await ragPipeline.query({
      query: 'What topics does this person tweet about?',
      topK: 3,
      minSimilarity: 0.5,
    });

    const hasAnswer = result.answer && result.answer.length > 0;
    logTest(
      'RAG query execution',
      hasAnswer,
      `Generated answer with ${result.sources.length} sources`
    );

    if (hasAnswer) {
      console.log(`\n   📝 Sample response:`);
      console.log(`      Answer: "${result.answer.substring(0, 100)}..."`);
      console.log(`      Confidence: ${(result.confidence * 100).toFixed(1)}%`);
      console.log(`      Sources: ${result.sources.length}`);
      console.log(`      Model: ${result.model}`);
    }

    return true;
  } catch (error) {
    logTest('RAG pipeline', false, error instanceof Error ? error.message : 'Unknown error');
    return false;
  }
}

async function testStreamingQuery() {
  logSection('6️⃣  Streaming Query');

  try {
    const ragPipeline = new RAGPipeline();

    // Check if we have vectorized data
    const vectorStore = new VectorStore();
    const stats = await vectorStore.getStats();

    if (!stats || stats.totalVectors === 0) {
      console.log(`   ⚠️  No vectors in database - skipping streaming test`);
      return true;
    }

    console.log(`   🌊 Testing streaming response...`);
    let chunkCount = 0;
    let totalLength = 0;

    const startTime = Date.now();

    for await (const chunk of ragPipeline.queryStream({
      query: 'What are the main themes in these tweets?',
      topK: 3,
    })) {
      chunkCount++;
      totalLength += chunk.length;
      // Don't log each chunk to avoid clutter
    }

    const duration = Date.now() - startTime;
    const hasStreamed = chunkCount > 0;

    logTest(
      'Streaming query',
      hasStreamed,
      `Received ${chunkCount} chunks (${totalLength} chars) in ${duration}ms`
    );

    return true;
  } catch (error) {
    logTest('Streaming query', false, error instanceof Error ? error.message : 'Unknown error');
    return false;
  }
}

// ============================================================================
// Main Test Runner
// ============================================================================

async function runTests() {
  console.log('\n🧪 X RAG Explorer - End-to-End Test Suite');
  console.log('==========================================\n');

  const startTime = Date.now();

  // Run tests sequentially
  await testDatabaseConnection();
  await testEmbeddingService();
  await testVectorStore();
  await testChunkingService();
  await testRAGPipeline();
  await testStreamingQuery();

  // Summary
  const duration = Date.now() - startTime;

  logSection('📊 Test Summary');
  console.log(`✅ Passed: ${testsPassed}`);
  console.log(`❌ Failed: ${testsFailed}`);
  console.log(`⏱️  Duration: ${(duration / 1000).toFixed(2)}s`);

  const allPassed = testsFailed === 0;
  if (allPassed) {
    console.log(`\n🎉 All tests passed! RAG pipeline is ready to use.\n`);
  } else {
    console.log(`\n⚠️  Some tests failed. Please check the errors above.\n`);
  }

  // Cleanup
  await prisma.$disconnect();

  process.exit(allPassed ? 0 : 1);
}

// Run tests
runTests().catch((error) => {
  console.error('❌ Test suite failed:', error);
  process.exit(1);
});
