import { useProfiles, useScrapingJobs, useVectorizationJobs, useHealth } from '../lib/queries';
import { Link } from 'react-router-dom';

export function Dashboard() {
  const { data: profiles = [] } = useProfiles();
  const { data: health } = useHealth();
  const { data: scrapingJobs = [] } = useScrapingJobs();
  const { data: vectorizationJobs = [] } = useVectorizationJobs();

  const stats = {
    totalProfiles: profiles.length,
    scrapedProfiles: profiles.filter((p) => p.isScraped).length,
    vectorizedProfiles: profiles.filter((p) => p.isVectorized).length,
    totalTweets: profiles.reduce((sum, p) => sum + (p._count?.tweets || 0), 0),
    activeScraping: scrapingJobs.filter((j) => j.state === 'active').length,
    activeVectorizing: vectorizationJobs.filter((j) => j.state === 'active').length,
  };

  const recentProfiles = profiles
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const activeJobs = [
    ...scrapingJobs.filter((j) => j.state === 'active').map((j) => ({ ...j, type: 'SCRAPING' })),
    ...vectorizationJobs.filter((j) => j.state === 'active').map((j) => ({ ...j, type: 'VECTORIZING' })),
  ].slice(0, 10);

  return (
    <div className="space-y-8">
      {/* Hero Header */}
      <div className="relative">
        <div className="absolute inset-0 bg-gradient-to-r from-cyber-500/20 via-neon-pink/20 to-neon-purple/20 blur-3xl" />
        <div className="relative card-brutal bg-space-900/50 backdrop-blur-sm p-8 border-cyber-500">
          <div className="font-display text-5xl font-black text-cyber-500 mb-2 uppercase tracking-tight">
            X.RAG_EXPLORER
          </div>
          <div className="font-mono text-terminal-dim text-sm uppercase tracking-[0.2em]">
            NEURAL_PROFILE_ANALYSIS_SYSTEM
          </div>
          <div className="mt-4 flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className={`status-dot ${health?.status === 'ok' ? 'status-active' : 'status-error'}`} />
              <span className="font-mono text-xs text-terminal-dim uppercase tracking-wider">
                {health?.status === 'ok' ? 'SYSTEM_OPERATIONAL' : 'SYSTEM_OFFLINE'}
              </span>
            </div>
            <div className="font-mono text-xs text-terminal-dim">
              <span className="text-cyber-500 font-bold">GPT-5.2</span> · PINECONE · REDIS
            </div>
          </div>
        </div>
      </div>

      {/* Key Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Profiles */}
        <Link to="/profiles" className="card-brutal bg-space-900 p-6 group hover:scale-[1.02] transition-transform">
          <div className="flex items-start justify-between mb-4">
            <div className="w-12 h-12 bg-cyber-500/20 border-2 border-cyber-500 flex items-center justify-center">
              <span className="text-2xl">◈</span>
            </div>
            <div className="font-mono text-xs text-terminal-dim uppercase tracking-wider">
              PROFILES
            </div>
          </div>
          <div className="font-display text-4xl font-black text-cyber-500 tabular-nums mb-2">
            {stats.totalProfiles}
          </div>
          <div className="flex items-center gap-2 text-sm text-terminal-dim">
            <span className="text-neon-green">{stats.vectorizedProfiles} VECTORIZED</span>
            <span className="opacity-50">·</span>
            <span>{stats.scrapedProfiles} SCRAPED</span>
          </div>
        </Link>

        {/* Tweets */}
        <div className="card-brutal bg-space-900 p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="w-12 h-12 bg-neon-purple/20 border-2 border-neon-purple flex items-center justify-center">
              <span className="text-2xl">◢</span>
            </div>
            <div className="font-mono text-xs text-terminal-dim uppercase tracking-wider">
              TWEETS_INDEXED
            </div>
          </div>
          <div className="font-display text-4xl font-black text-neon-purple tabular-nums mb-2">
            {stats.totalTweets.toLocaleString()}
          </div>
          <div className="text-sm text-terminal-dim">
            VECTORIZED_AND_SEARCHABLE
          </div>
        </div>

        {/* Active Jobs */}
        <div className="card-brutal bg-space-900 p-6 border-neon-orange">
          <div className="flex items-start justify-between mb-4">
            <div className="w-12 h-12 bg-neon-orange/20 border-2 border-neon-orange flex items-center justify-center">
              <span className="text-2xl">◉</span>
            </div>
            <div className="font-mono text-xs text-terminal-dim uppercase tracking-wider">
              ACTIVE_JOBS
            </div>
          </div>
          <div className="font-display text-4xl font-black text-neon-orange tabular-nums mb-2">
            {stats.activeScraping + stats.activeVectorizing}
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-neon-orange">{stats.activeScraping} SCRAPING</span>
            <span className="text-terminal-dim opacity-50">·</span>
            <span className="text-neon-purple">{stats.activeVectorizing} VECTORIZING</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Profiles */}
        <div className="card-brutal bg-space-900 p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-6 bg-cyber-500" />
            <h2 className="font-display text-xl font-bold text-cyber-500 uppercase tracking-tight">
              RECENT_PROFILES
            </h2>
          </div>

          {recentProfiles.length === 0 ? (
            <div className="text-center py-8 text-terminal-dim font-mono text-xs">
              <div>NO_PROFILES_YET</div>
              <Link to="/profiles" className="mt-2 inline-block text-cyber-500 hover:underline">
                ADD_YOUR_FIRST_PROFILE →
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {recentProfiles.map((profile) => (
                <div
                  key={profile.id}
                  className="flex items-center justify-between p-3 bg-space-800 border-2 border-terminal-border
                    hover:border-cyber-500 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`status-dot ${profile.isVectorized ? 'status-active' : 'status-idle'}`} />
                    <div className="min-w-0">
                      <div className="font-mono text-sm text-terminal-text truncate">
                        @{profile.username}
                      </div>
                      <div className="font-mono text-xs text-terminal-dim">
                        {profile._count?.tweets || 0} tweets
                      </div>
                    </div>
                  </div>
                  <div className="font-mono text-xs text-terminal-dim uppercase tracking-wider">
                    {profile.isVectorized ? 'READY' : profile.isScraped ? 'SCRAPED' : 'NEW'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Jobs Monitor */}
        <div className="card-brutal bg-space-900 p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-6 bg-neon-orange" />
            <h2 className="font-display text-xl font-bold text-neon-orange uppercase tracking-tight">
              ACTIVE_JOBS
            </h2>
          </div>

          {activeJobs.length === 0 ? (
            <div className="text-center py-8 text-terminal-dim font-mono text-xs">
              <div>NO_ACTIVE_JOBS</div>
              <div className="mt-2">SYSTEM_IDLE</div>
            </div>
          ) : (
            <div className="space-y-3">
              {activeJobs.map((job) => (
                <div
                  key={job.jobId}
                  className="p-3 bg-space-800 border-2 border-terminal-border"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="status-dot status-pending" />
                      <span className="font-mono text-xs text-terminal-text">
                        @{job.username}
                      </span>
                    </div>
                    <span className={`font-mono text-xs uppercase tracking-wider ${
                      job.type === 'SCRAPING' ? 'text-neon-orange' : 'text-neon-purple'
                    }`}>
                      {job.type}
                    </span>
                  </div>
                  
                  {/* Progress bar */}
                  <div className="h-1 bg-space-950 border border-terminal-border overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        job.type === 'SCRAPING' ? 'bg-neon-orange' : 'bg-neon-purple'
                      }`}
                      style={{ width: `${job.progress || 0}%` }}
                    />
                  </div>
                  
                  <div className="mt-2 font-mono text-[10px] text-terminal-dim">
                    {job.progress || 0}% COMPLETE
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/profiles"
          className="card-brutal bg-space-900 p-6 group hover:border-cyber-500 transition-colors text-center"
        >
          <div className="text-3xl mb-2">◈</div>
          <div className="font-mono text-sm text-terminal-text uppercase tracking-wider">
            MANAGE_PROFILES
          </div>
        </Link>

        <Link
          to="/chat"
          className="card-brutal bg-space-900 p-6 group hover:border-neon-pink transition-colors text-center"
        >
          <div className="text-3xl mb-2">◉</div>
          <div className="font-mono text-sm text-terminal-text uppercase tracking-wider">
            START_CHAT
          </div>
        </Link>

        <div className="card-brutal bg-space-900 p-6 text-center opacity-50 cursor-not-allowed">
          <div className="text-3xl mb-2">◢</div>
          <div className="font-mono text-sm text-terminal-dim uppercase tracking-wider">
            ANALYTICS_[SOON]
          </div>
        </div>
      </div>
    </div>
  );
}
