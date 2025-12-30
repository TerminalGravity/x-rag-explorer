import { PrismaClient } from '@prisma/client';

/**
 * pgvector Service for Supabase
 *
 * Handles vector storage and similarity search using Supabase's pgvector extension.
 * This eliminates the need for separate vector databases (ChromaDB/Pinecone).
 *
 * Features:
 * - Store 1536-dimension embeddings from Voyage-multimodal-3
 * - Cosine similarity search with filters
 * - Batch upsert operations
 * - Multi-profile filtering for RAG queries
 */

interface VectorSearchResult {
  id: string;
  sourceType: string;
  sourceId: string;
  profileId: string;
  content: string;
  metadata: any;
  similarity: number;
}

interface VectorUpsertInput {
  chunkId: string;
  embedding: number[];
}

export class PgVectorService {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Upsert a single embedding to the database
   *
   * @param chunkId - ContentChunk ID
   * @param embedding - 1536-dimension vector from Voyage-multimodal-3
   */
  async upsertEmbedding(chunkId: string, embedding: number[]): Promise<void> {
    if (embedding.length !== 1536) {
      throw new Error(`Invalid embedding dimension: expected 1536, got ${embedding.length}`);
    }

    // Convert number array to PostgreSQL vector format
    const vectorString = `[${embedding.join(',')}]`;

    await this.prisma.$executeRaw`
      UPDATE content_chunks
      SET embedding = ${vectorString}::vector,
          vectorized = true
      WHERE id = ${chunkId}
    `;
  }

  /**
   * Batch upsert embeddings (more efficient for bulk operations)
   *
   * @param inputs - Array of chunk IDs with their embeddings
   * @param batchSize - Number of records to process at once (default: 100)
   */
  async batchUpsertEmbeddings(
    inputs: VectorUpsertInput[],
    batchSize: number = 100
  ): Promise<{ processed: number; failed: number }> {
    let processed = 0;
    let failed = 0;

    // Process in batches to avoid overwhelming the database
    for (let i = 0; i < inputs.length; i += batchSize) {
      const batch = inputs.slice(i, i + batchSize);

      try {
        await Promise.all(
          batch.map(({ chunkId, embedding }) =>
            this.upsertEmbedding(chunkId, embedding)
          )
        );
        processed += batch.length;
      } catch (error) {
        console.error(`Failed to upsert batch ${i}-${i + batch.length}:`, error);
        failed += batch.length;
      }
    }

    return { processed, failed };
  }

  /**
   * Perform similarity search using cosine distance
   *
   * @param queryEmbedding - Query vector from Voyage-multimodal-3
   * @param options - Search parameters
   * @returns Array of results sorted by similarity (descending)
   */
  async similaritySearch(
    queryEmbedding: number[],
    options: {
      profileIds?: string[];  // Filter by specific profiles
      sourceTypes?: string[]; // Filter by content type (text, image, video_frame, etc.)
      limit?: number;         // Max results to return (default: 20)
      minSimilarity?: number; // Minimum similarity threshold (0-1)
    } = {}
  ): Promise<VectorSearchResult[]> {
    const {
      profileIds,
      sourceTypes,
      limit = 20,
      minSimilarity = 0.0,
    } = options;

    if (queryEmbedding.length !== 1536) {
      throw new Error(`Invalid query embedding dimension: expected 1536, got ${queryEmbedding.length}`);
    }

    // Build filter conditions
    const filters: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (profileIds && profileIds.length > 0) {
      filters.push(`profile_id = ANY($${paramIndex})`);
      params.push(profileIds);
      paramIndex++;
    }

    if (sourceTypes && sourceTypes.length > 0) {
      filters.push(`source_type = ANY($${paramIndex})`);
      params.push(sourceTypes);
      paramIndex++;
    }

    const whereClause = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    const vectorString = `[${queryEmbedding.join(',')}]`;

    // Perform cosine similarity search
    // Note: pgvector uses <=> for cosine distance (0 = identical, 2 = opposite)
    // We convert to similarity: 1 - (distance / 2)
    const query = `
      SELECT
        id,
        source_type as "sourceType",
        source_id as "sourceId",
        profile_id as "profileId",
        content,
        metadata,
        1 - (embedding <=> $${paramIndex}::vector) / 2 as similarity
      FROM content_chunks
      ${whereClause}
      AND embedding IS NOT NULL
      AND 1 - (embedding <=> $${paramIndex}::vector) / 2 >= $${paramIndex + 1}
      ORDER BY embedding <=> $${paramIndex}::vector
      LIMIT $${paramIndex + 2}
    `;

    params.push(vectorString, minSimilarity, limit);

    const results = await this.prisma.$queryRawUnsafe<VectorSearchResult[]>(
      query,
      ...params
    );

    return results;
  }

  /**
   * Get embedding statistics for a profile
   */
  async getProfileStats(profileId: string): Promise<{
    totalChunks: number;
    vectorizedChunks: number;
    bySourceType: Record<string, number>;
  }> {
    const [totalResult, vectorizedResult, byTypeResults] = await Promise.all([
      this.prisma.contentChunk.count({
        where: { profileId },
      }),
      this.prisma.contentChunk.count({
        where: {
          profileId,
          vectorized: true,
        },
      }),
      this.prisma.contentChunk.groupBy({
        by: ['sourceType'],
        where: { profileId, vectorized: true },
        _count: true,
      }),
    ]);

    const bySourceType: Record<string, number> = {};
    byTypeResults.forEach((result) => {
      bySourceType[result.sourceType] = result._count;
    });

    return {
      totalChunks: totalResult,
      vectorizedChunks: vectorizedResult,
      bySourceType,
    };
  }

  /**
   * Delete all embeddings for a profile (cleanup)
   */
  async deleteProfileEmbeddings(profileId: string): Promise<number> {
    const result = await this.prisma.$executeRaw`
      UPDATE content_chunks
      SET embedding = NULL, vectorized = false
      WHERE profile_id = ${profileId}
    `;

    return result;
  }
}

// Singleton instance
let pgVectorService: PgVectorService | null = null;

export function getPgVectorService(prisma: PrismaClient): PgVectorService {
  if (!pgVectorService) {
    pgVectorService = new PgVectorService(prisma);
  }
  return pgVectorService;
}
