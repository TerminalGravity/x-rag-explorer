import { Pinecone, PineconeRecord } from '@pinecone-database/pinecone';
import { VECTOR_CONFIG } from '../../config/queue.config';

export interface VectorMetadata {
  chunkId: string;
  profileId: string;
  username: string;
  tweetId: string;
  text: string;
  createdAt: string;
  engagement: number;
  likes: number;
  retweets: number;
  replies: number;
  isThread: boolean;
  threadId?: string;
}

export interface VectorQueryResult {
  id: string;
  score: number;
  metadata: VectorMetadata;
}

export interface VectorUpsertData {
  id: string;
  values: number[];
  metadata: VectorMetadata;
}

export class VectorStore {
  private client: Pinecone;
  private indexName: string;

  constructor(apiKey?: string) {
    const key = apiKey || process.env.PINECONE_API_KEY;
    if (!key) {
      throw new Error('Pinecone API key is required');
    }

    this.client = new Pinecone({ apiKey: key });
    this.indexName = process.env.PINECONE_INDEX_NAME || VECTOR_CONFIG.INDEX_NAME;
  }

  /**
   * Initialize Pinecone index (if it doesn't exist)
   */
  async initializeIndex(): Promise<void> {
    console.log(`🔧 Initializing Pinecone index: ${this.indexName}`);

    try {
      const indexes = await this.client.listIndexes();
      const indexExists = indexes.indexes?.some((idx) => idx.name === this.indexName);

      if (!indexExists) {
        console.log(`📦 Creating new index: ${this.indexName}`);

        await this.client.createIndex({
          name: this.indexName,
          dimension: VECTOR_CONFIG.DIMENSIONS,
          metric: VECTOR_CONFIG.METRIC,
          spec: {
            serverless: {
              cloud: 'aws',
              region: 'us-east-1',
            },
          },
        });

        // Wait for index to be ready
        await this.waitForIndexReady();

        console.log(`✅ Index created successfully`);
      } else {
        console.log(`✅ Index already exists`);
      }
    } catch (error) {
      console.error('❌ Error initializing index:', error);
      throw new Error(
        `Failed to initialize Pinecone index: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Wait for index to be ready
   */
  private async waitForIndexReady(maxAttempts: number = 30): Promise<void> {
    for (let i = 0; i < maxAttempts; i++) {
      try {
        const description = await this.client.describeIndex(this.indexName);
        if (description.status?.ready) {
          return;
        }
      } catch (error) {
        // Index not ready yet
      }

      await this.sleep(2000); // Wait 2 seconds
      console.log(`  Waiting for index to be ready... (${i + 1}/${maxAttempts})`);
    }

    throw new Error('Index creation timed out');
  }

  /**
   * Upsert vectors to Pinecone
   */
  async upsertVectors(vectors: VectorUpsertData[]): Promise<void> {
    console.log(`📤 Upserting ${vectors.length} vectors to Pinecone`);

    try {
      const index = this.client.index(this.indexName);

      // Convert to Pinecone format
      const records: PineconeRecord[] = vectors.map((v) => ({
        id: v.id,
        values: v.values,
        metadata: v.metadata as Record<string, any>,
      }));

      // Upsert in batches of 100 (Pinecone limit)
      const batchSize = 100;
      for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize);
        await index.upsert(batch);
        console.log(`  Upserted batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(records.length / batchSize)}`);
      }

      console.log(`✅ Successfully upserted ${vectors.length} vectors`);
    } catch (error) {
      console.error('❌ Error upserting vectors:', error);
      throw new Error(
        `Failed to upsert vectors: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Query vectors by similarity
   */
  async query(
    queryVector: number[],
    options: {
      topK?: number;
      filter?: Record<string, any>;
      includeMetadata?: boolean;
    } = {}
  ): Promise<VectorQueryResult[]> {
    const { topK = VECTOR_CONFIG.TOP_K, filter, includeMetadata = true } = options;

    try {
      const index = this.client.index(this.indexName);

      const response = await index.query({
        vector: queryVector,
        topK,
        filter,
        includeMetadata,
      });

      return (
        response.matches?.map((match) => ({
          id: match.id,
          score: match.score || 0,
          metadata: match.metadata as VectorMetadata,
        })) || []
      );
    } catch (error) {
      console.error('❌ Error querying vectors:', error);
      throw new Error(
        `Failed to query vectors: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Query by profile ID
   */
  async queryByProfile(
    queryVector: number[],
    profileId: string,
    topK: number = VECTOR_CONFIG.TOP_K
  ): Promise<VectorQueryResult[]> {
    return this.query(queryVector, {
      topK,
      filter: { profileId },
    });
  }

  /**
   * Query by multiple profiles
   */
  async queryByProfiles(
    queryVector: number[],
    profileIds: string[],
    topK: number = VECTOR_CONFIG.TOP_K
  ): Promise<VectorQueryResult[]> {
    return this.query(queryVector, {
      topK,
      filter: {
        profileId: { $in: profileIds },
      },
    });
  }

  /**
   * Query by date range
   */
  async queryByDateRange(
    queryVector: number[],
    startDate: Date,
    endDate: Date,
    topK: number = VECTOR_CONFIG.TOP_K
  ): Promise<VectorQueryResult[]> {
    return this.query(queryVector, {
      topK,
      filter: {
        createdAt: {
          $gte: startDate.toISOString(),
          $lte: endDate.toISOString(),
        },
      },
    });
  }

  /**
   * Delete vectors by profile ID
   */
  async deleteByProfile(profileId: string): Promise<void> {
    console.log(`🗑️  Deleting vectors for profile ${profileId}`);

    try {
      const index = this.client.index(this.indexName);

      await index.deleteMany({
        filter: { profileId },
      });

      console.log(`✅ Deleted vectors for profile ${profileId}`);
    } catch (error) {
      console.error('❌ Error deleting vectors:', error);
      throw new Error(
        `Failed to delete vectors: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Get index statistics
   */
  async getStats(): Promise<any> {
    try {
      const index = this.client.index(this.indexName);
      const stats = await index.describeIndexStats();

      return {
        totalVectors: stats.totalRecordCount || 0,
        dimensions: stats.dimension || 0,
        indexFullness: stats.indexFullness || 0,
        namespaces: stats.namespaces || {},
      };
    } catch (error) {
      console.error('❌ Error getting stats:', error);
      return null;
    }
  }

  /**
   * Test connection to Pinecone
   */
  async testConnection(): Promise<boolean> {
    try {
      const indexes = await this.client.listIndexes();
      console.log(`✅ Pinecone connection successful`);
      console.log(`   Available indexes:`, indexes.indexes?.map((i) => i.name).join(', '));
      return true;
    } catch (error) {
      console.error('❌ Pinecone connection failed:', error);
      return false;
    }
  }

  /**
   * Sleep helper
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
