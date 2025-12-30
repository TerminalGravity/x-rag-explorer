import { ApifyClient, ActorRun } from 'apify-client';
import { APIFY_CONFIG } from '../../config/queue.config';

export interface ScrapeProfileInput {
  username: string;
  maxTweets?: number;
}

export interface ScrapedTweetData {
  id: string;
  text: string;
  createdAt: string;
  likes: number;
  retweets: number;
  replies: number;
  isThread: boolean;
  threadId?: string;
  author: {
    username: string;
    displayName: string;
    bio?: string;
    followersCount: number;
    followingCount: number;
    profileImageUrl?: string;
  };
}

export interface ScrapeResult {
  tweets: ScrapedTweetData[];
  profile: {
    username: string;
    displayName: string;
    bio?: string;
    followersCount: number;
    followingCount: number;
    profileImageUrl?: string;
  };
}

export class ApifyService {
  private client: ApifyClient;

  constructor(apiKey?: string) {
    const key = apiKey || process.env.APIFY_API_KEY;
    if (!key) {
      throw new Error('Apify API key is required');
    }
    this.client = new ApifyClient({ token: key });
  }

  /**
   * Scrape a Twitter/X profile and return tweets and profile data
   */
  async scrapeProfile(input: ScrapeProfileInput): Promise<ScrapeResult> {
    const { username, maxTweets = APIFY_CONFIG.MAX_TWEETS_PER_PROFILE } = input;

    console.log(`🔍 Starting scrape for @${username} (max ${maxTweets} tweets)`);

    try {
      // Start the Apify actor
      const run = await this.client.actor(APIFY_CONFIG.ACTOR_ID).call({
        handles: [username],
        maxTweets,
        includeReplies: true,
        includeRetweets: false,
      });

      console.log(`✅ Apify run completed: ${run.id}`);

      // Get the results
      const { items } = await this.client.dataset(run.defaultDatasetId).listItems();

      if (!items || items.length === 0) {
        throw new Error(`No data returned for @${username}. Profile may not exist or be private.`);
      }

      // Transform Apify data to our format
      const result = this.transformApifyData(items, username);

      console.log(`📊 Scraped ${result.tweets.length} tweets from @${username}`);

      return result;
    } catch (error) {
      console.error(`❌ Error scraping @${username}:`, error);
      throw new Error(
        `Failed to scrape profile @${username}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Get the status of an Apify run
   */
  async getRunStatus(runId: string): Promise<ActorRun> {
    try {
      return await this.client.run(runId).get();
    } catch (error) {
      throw new Error(`Failed to get run status: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Wait for an Apify run to complete
   */
  async waitForRun(runId: string, timeoutMs: number = APIFY_CONFIG.TIMEOUT_MINUTES * 60 * 1000): Promise<ActorRun> {
    try {
      return await this.client.run(runId).waitForFinish({ waitSecs: timeoutMs / 1000 });
    } catch (error) {
      throw new Error(`Run timed out or failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Transform Apify's data format to our application format
   */
  private transformApifyData(items: any[], username: string): ScrapeResult {
    // Extract profile info from first item
    const firstItem = items[0];
    const profile = {
      username: firstItem.author?.userName || username,
      displayName: firstItem.author?.name || username,
      bio: firstItem.author?.description,
      followersCount: firstItem.author?.followers || 0,
      followingCount: firstItem.author?.following || 0,
      profileImageUrl: firstItem.author?.profilePicture,
    };

    // Transform tweets
    const tweets: ScrapedTweetData[] = items.map((item) => ({
      id: item.id || item.tweetId || String(Date.now()),
      text: item.text || item.fullText || '',
      createdAt: item.createdAt || new Date().toISOString(),
      likes: item.likeCount || item.favoriteCount || 0,
      retweets: item.retweetCount || 0,
      replies: item.replyCount || 0,
      isThread: item.isThread || false,
      threadId: item.conversationId,
      author: {
        username: item.author?.userName || username,
        displayName: item.author?.name || username,
        bio: item.author?.description,
        followersCount: item.author?.followers || 0,
        followingCount: item.author?.following || 0,
        profileImageUrl: item.author?.profilePicture,
      },
    }));

    return { profile, tweets };
  }

  /**
   * Test the Apify connection
   */
  async testConnection(): Promise<boolean> {
    try {
      const user = await this.client.user().get();
      console.log(`✅ Apify connection successful: ${user.username}`);
      return true;
    } catch (error) {
      console.error('❌ Apify connection failed:', error);
      return false;
    }
  }
}
