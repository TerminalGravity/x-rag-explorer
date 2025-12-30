import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  profilesApi,
  scrapingApi,
  vectorizationApi,
  chatApi,
  healthApi,
  type Profile,
  type Job,
} from './api-client';

// ============================================================================
// Query Keys
// ============================================================================

export const queryKeys = {
  profiles: ['profiles'] as const,
  profile: (id: string) => ['profiles', id] as const,
  scrapingJobs: (status?: string) => ['scraping-jobs', status] as const,
  scrapingJob: (id: string) => ['scraping-jobs', id] as const,
  scrapingStats: ['scraping-stats'] as const,
  vectorizationJobs: (status?: string) => ['vectorization-jobs', status] as const,
  vectorizationJob: (id: string) => ['vectorization-jobs', id] as const,
  vectorizationStats: ['vectorization-stats'] as const,
  chatExamples: (profileId: string) => ['chat-examples', profileId] as const,
  health: ['health'] as const,
};

// ============================================================================
// Profile Queries
// ============================================================================

export function useProfiles() {
  return useQuery({
    queryKey: queryKeys.profiles,
    queryFn: profilesApi.list,
    staleTime: 30000, // 30 seconds
  });
}

export function useProfile(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.profile(id!),
    queryFn: () => profilesApi.get(id!),
    enabled: !!id,
  });
}

export function useCreateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: profilesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.profiles });
    },
  });
}

export function useDeleteProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: profilesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.profiles });
    },
  });
}

export function useScrapeProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, options }: { id: string; options?: { maxTweets?: number } }) =>
      profilesApi.scrape(id, options),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.profile(variables.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.scrapingJobs() });
    },
  });
}

// ============================================================================
// Scraping Job Queries
// ============================================================================

export function useScrapingJobs(status?: string) {
  return useQuery({
    queryKey: queryKeys.scrapingJobs(status),
    queryFn: () => scrapingApi.listJobs(status),
    refetchInterval: 5000, // Poll every 5 seconds
  });
}

export function useScrapingJob(jobId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.scrapingJob(jobId!),
    queryFn: () => scrapingApi.getJob(jobId!),
    enabled: !!jobId,
    refetchInterval: 2000, // Poll every 2 seconds
  });
}

export function useScrapingStats() {
  return useQuery({
    queryKey: queryKeys.scrapingStats,
    queryFn: scrapingApi.getStats,
    refetchInterval: 10000, // Poll every 10 seconds
  });
}

// ============================================================================
// Vectorization Job Queries
// ============================================================================

export function useVectorizationJobs(status?: string) {
  return useQuery({
    queryKey: queryKeys.vectorizationJobs(status),
    queryFn: () => vectorizationApi.listJobs(status),
    refetchInterval: 5000, // Poll every 5 seconds
  });
}

export function useVectorizationJob(jobId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.vectorizationJob(jobId!),
    queryFn: () => vectorizationApi.getJob(jobId!),
    enabled: !!jobId,
    refetchInterval: 2000, // Poll every 2 seconds
  });
}

export function useVectorizationStats() {
  return useQuery({
    queryKey: queryKeys.vectorizationStats,
    queryFn: vectorizationApi.getStats,
    refetchInterval: 10000, // Poll every 10 seconds
  });
}

export function useVectorizeProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ profileId, options }: { profileId: string; options?: { batchSize?: number } }) =>
      vectorizationApi.vectorize(profileId, options),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.profile(variables.profileId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.vectorizationJobs() });
    },
  });
}

export function useDeleteVectors() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: vectorizationApi.deleteVectors,
    onSuccess: (data, profileId) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.profile(profileId) });
    },
  });
}

// ============================================================================
// Chat Queries
// ============================================================================

export function useChatQuery() {
  return useMutation({
    mutationFn: chatApi.query,
  });
}

export function useChatTest() {
  return useQuery({
    queryKey: ['chat-test'],
    queryFn: chatApi.test,
    staleTime: 60000, // 1 minute
  });
}

export function useChatExamples(profileId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.chatExamples(profileId!),
    queryFn: () => chatApi.getExamples(profileId!),
    enabled: !!profileId,
  });
}

// ============================================================================
// Health Query
// ============================================================================

export function useHealth() {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: healthApi.check,
    staleTime: 60000, // 1 minute
    retry: 1,
  });
}
