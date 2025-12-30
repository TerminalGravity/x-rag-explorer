import OpenAI from 'openai';
import { PrismaClient } from '@prisma/client';
import axios from 'axios';
import { createWriteStream } from 'fs';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

/**
 * Video Transcription Service
 *
 * Transcribes audio from video URLs using OpenAI Whisper API.
 *
 * Features:
 * - Download video temporarily
 * - Extract audio and transcribe with Whisper
 * - Save transcription to database
 * - Cleanup temporary files
 *
 * Note: For production, consider using FFmpeg to extract audio first
 * to reduce file size and improve transcription quality.
 */

export class TranscriptionService {
  private openai: OpenAI;
  private prisma: PrismaClient;

  constructor(openaiApiKey: string, prisma: PrismaClient) {
    this.openai = new OpenAI({ apiKey: openaiApiKey });
    this.prisma = prisma;
  }

  /**
   * Transcribe all untranscribed videos for a profile
   *
   * @param profileId - Profile to process
   * @returns Number of videos transcribed
   */
  async transcribeProfileVideos(profileId: string): Promise<number> {
    const videos = await this.prisma.tweetVideo.findMany({
      where: {
        tweet: { profileId },
        transcribed: false,
      },
      include: {
        tweet: true,
      },
    });

    console.log(`🎥 Found ${videos.length} videos to transcribe`);

    let transcribed = 0;

    for (const video of videos) {
      try {
        console.log(`🎙️  Transcribing video ${video.id}...`);

        const transcription = await this.transcribeVideo(video.videoUrl);

        await this.prisma.tweetVideo.update({
          where: { id: video.id },
          data: {
            transcription,
            transcribed: true,
          },
        });

        console.log(`✅ Transcribed video ${video.id}`);
        transcribed++;
      } catch (error) {
        console.error(`❌ Failed to transcribe video ${video.id}:`, error);
        // Continue with next video
      }
    }

    return transcribed;
  }

  /**
   * Transcribe a single video
   *
   * @param videoUrl - URL of the video to transcribe
   * @returns Transcription text
   */
  async transcribeVideo(videoUrl: string): Promise<string> {
    let tempFilePath: string | null = null;

    try {
      // Download video to temporary file
      tempFilePath = await this.downloadVideo(videoUrl);

      // Transcribe using Whisper
      const transcription = await this.openai.audio.transcriptions.create({
        file: await this.readFileAsBlob(tempFilePath),
        model: 'whisper-1',
        language: 'en', // Can be auto-detected by removing this
        response_format: 'text',
      });

      return transcription as unknown as string;
    } finally {
      // Cleanup temp file
      if (tempFilePath) {
        try {
          await unlink(tempFilePath);
        } catch (error) {
          console.warn('Failed to delete temp file:', error);
        }
      }
    }
  }

  /**
   * Download video to temporary file
   */
  private async downloadVideo(url: string): Promise<string> {
    const response = await axios({
      method: 'GET',
      url,
      responseType: 'stream',
      timeout: 60000, // 60 second timeout
    });

    const tempFilePath = join(tmpdir(), `video-${Date.now()}.mp4`);
    const writer = createWriteStream(tempFilePath);

    response.data.pipe(writer);

    return new Promise((resolve, reject) => {
      writer.on('finish', () => resolve(tempFilePath));
      writer.on('error', reject);
    });
  }

  /**
   * Read file as Blob for OpenAI API
   */
  private async readFileAsBlob(filePath: string): Promise<Blob> {
    const fs = await import('fs/promises');
    const buffer = await fs.readFile(filePath);

    return new Blob([buffer], { type: 'video/mp4' });
  }

  /**
   * Get transcription statistics
   */
  async getTranscriptionStats(profileId: string): Promise<{
    total: number;
    transcribed: number;
    pending: number;
  }> {
    const total = await this.prisma.tweetVideo.count({
      where: { tweet: { profileId } },
    });

    const transcribed = await this.prisma.tweetVideo.count({
      where: {
        tweet: { profileId },
        transcribed: true,
      },
    });

    return {
      total,
      transcribed,
      pending: total - transcribed,
    };
  }
}

// Singleton instance
let transcriptionService: TranscriptionService | null = null;

export function getTranscriptionService(
  prisma: PrismaClient,
  openaiApiKey?: string
): TranscriptionService {
  if (!transcriptionService) {
    const key = openaiApiKey || process.env.OPENAI_API_KEY;
    if (!key) {
      throw new Error('OPENAI_API_KEY is required for transcription service');
    }
    transcriptionService = new TranscriptionService(key, prisma);
  }
  return transcriptionService;
}
