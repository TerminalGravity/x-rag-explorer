import { useState } from 'react';
import {
  useProfiles,
  useCreateProfile,
  useDeleteProfile,
  useScrapeProfile,
  useVectorizeProfile,
  useScrapingJobs,
  useVectorizationJobs,
} from '../lib/queries';
import type { Profile } from '../lib/api-client';

export function Profiles() {
  const [newUsername, setNewUsername] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const { data: profiles = [], isLoading } = useProfiles();
  const { data: scrapingJobs = [] } = useScrapingJobs('active');
  const { data: vectorizationJobs = [] } = useVectorizationJobs('active');
  
  const createProfile = useCreateProfile();
  const deleteProfile = useDeleteProfile();
  const scrapeProfile = useScrapeProfile();
  const vectorizeProfile = useVectorizeProfile();

  const handleAddProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim()) return;

    try {
      await createProfile.mutateAsync({
        username: newUsername.trim().replace('@', ''),
        source: 'x',
      });
      setNewUsername('');
      setShowAddModal(false);
    } catch (error) {
      console.error('Failed to add profile:', error);
    }
  };

  const handleScrape = async (profile: Profile) => {
    try {
      await scrapeProfile.mutateAsync({
        id: profile.id,
        options: { maxTweets: 100 },
      });
    } catch (error) {
      console.error('Failed to start scraping:', error);
    }
  };

  const handleVectorize = async (profile: Profile) => {
    try {
      await vectorizeProfile.mutateAsync({
        profileId: profile.id,
        options: { batchSize: 100 },
      });
    } catch (error) {
      console.error('Failed to start vectorization:', error);
    }
  };

  const handleDelete = async (profileId: string) => {
    if (!confirm('Delete this profile? This will also delete all associated tweets and vectors.')) {
      return;
    }

    try {
      await deleteProfile.mutateAsync(profileId);
    } catch (error) {
      console.error('Failed to delete profile:', error);
    }
  };

  const getProfileStatus = (profile: Profile) => {
    const isScraping = scrapingJobs.some((job) => job.profileId === profile.id);
    const isVectorizing = vectorizationJobs.some((job) => job.profileId === profile.id);

    if (isScraping) return { label: 'SCRAPING', color: 'neon-orange', dot: 'status-pending' };
    if (isVectorizing) return { label: 'VECTORIZING', color: 'neon-purple', dot: 'status-pending' };
    if (profile.isVectorized) return { label: 'READY', color: 'neon-green', dot: 'status-active' };
    if (profile.isScraped) return { label: 'SCRAPED', color: 'cyber-500', dot: 'status-idle' };
    return { label: 'NEW', color: 'terminal-dim', dot: 'status-idle' };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-display text-4xl font-black text-cyber-500 uppercase tracking-tight">
            PROFILE_DATABASE
          </h1>
          <div className="font-mono text-sm text-terminal-dim mt-2 uppercase tracking-wider">
            {profiles.length} PROFILES_INDEXED
          </div>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="btn-brutal"
        >
          + ADD_PROFILE
        </button>
      </div>

      {/* Active jobs indicator */}
      {(scrapingJobs.length > 0 || vectorizationJobs.length > 0) && (
        <div className="card-brutal bg-space-900 p-4 border-neon-orange">
          <div className="flex items-center gap-3">
            <span className="status-dot status-pending" />
            <span className="font-mono text-xs text-terminal-text uppercase tracking-wider">
              {scrapingJobs.length} SCRAPING · {vectorizationJobs.length} VECTORIZING
            </span>
          </div>
        </div>
      )}

      {/* Profiles grid */}
      {isLoading ? (
        <div className="text-center py-20">
          <div className="font-mono text-terminal-dim animate-pulse">
            LOADING_PROFILES...
          </div>
        </div>
      ) : profiles.length === 0 ? (
        <div className="card-brutal bg-space-900 p-12 text-center">
          <div className="font-display text-2xl font-bold text-terminal-dim mb-2">
            NO_PROFILES_FOUND
          </div>
          <div className="font-mono text-sm text-terminal-dim">
            Add your first profile to get started
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6">
          {profiles.map((profile) => {
            const status = getProfileStatus(profile);
            const isBusy = status.dot === 'status-pending';

            return (
              <div
                key={profile.id}
                className="card-brutal bg-space-900 p-6 group"
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`status-dot ${status.dot}`} />
                      <span className={`font-mono text-xs uppercase tracking-wider text-${status.color}`}>
                        {status.label}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-terminal-text truncate">
                      @{profile.username}
                    </h3>
                    {profile.displayName && (
                      <div className="text-sm text-terminal-dim truncate">
                        {profile.displayName}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => handleDelete(profile.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity
                      px-2 py-1 text-xs font-mono text-neon-pink hover:bg-neon-pink hover:text-space-950
                      border border-neon-pink"
                  >
                    DEL
                  </button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-3 mb-4 pb-4 border-b-2 border-terminal-border">
                  <div className="text-center">
                    <div className="font-mono text-2xl font-bold text-cyber-500 tabular-nums">
                      {profile._count?.tweets || 0}
                    </div>
                    <div className="font-mono text-[10px] text-terminal-dim uppercase tracking-wider">
                      Tweets
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="font-mono text-2xl font-bold text-cyber-500 tabular-nums">
                      {(profile.followersCount / 1000).toFixed(1)}K
                    </div>
                    <div className="font-mono text-[10px] text-terminal-dim uppercase tracking-wider">
                      Followers
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="font-mono text-2xl font-bold text-cyber-500 tabular-nums">
                      {(profile.followingCount / 1000).toFixed(1)}K
                    </div>
                    <div className="font-mono text-[10px] text-terminal-dim uppercase tracking-wider">
                      Following
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="space-y-2">
                  {!profile.isScraped && (
                    <button
                      onClick={() => handleScrape(profile)}
                      disabled={isBusy || scrapeProfile.isPending}
                      className="w-full px-4 py-2 font-mono text-xs uppercase tracking-wider
                        bg-cyber-500 text-space-950 border-2 border-cyber-600
                        hover:shadow-brutal transition-all duration-150
                        disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      ◤ SCRAPE_TWEETS
                    </button>
                  )}

                  {profile.isScraped && !profile.isVectorized && (
                    <button
                      onClick={() => handleVectorize(profile)}
                      disabled={isBusy || vectorizeProfile.isPending}
                      className="w-full px-4 py-2 font-mono text-xs uppercase tracking-wider
                        bg-neon-purple text-white border-2 border-neon-purple
                        hover:shadow-brutal-pink transition-all duration-150
                        disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      ◥ VECTORIZE
                    </button>
                  )}

                  {profile.isVectorized && (
                    <div className="text-center py-2 font-mono text-xs text-neon-green uppercase tracking-wider">
                      ✓ READY_FOR_QUERIES
                    </div>
                  )}
                </div>

                {/* Timestamps */}
                <div className="mt-4 pt-4 border-t-2 border-terminal-border space-y-1">
                  {profile.lastScrapedAt && (
                    <div className="font-mono text-[10px] text-terminal-dim">
                      SCRAPED: {new Date(profile.lastScrapedAt).toLocaleString()}
                    </div>
                  )}
                  {profile.lastVectorizedAt && (
                    <div className="font-mono text-[10px] text-terminal-dim">
                      VECTORIZED: {new Date(profile.lastVectorizedAt).toLocaleString()}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Profile Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-space-950/90 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card-brutal bg-space-900 p-8 max-w-md w-full shadow-brutal-lg">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-1 h-8 bg-cyber-500" />
              <h2 className="font-display text-2xl font-bold text-cyber-500 uppercase tracking-tight">
                ADD_PROFILE
              </h2>
            </div>

            <form onSubmit={handleAddProfile} className="space-y-6">
              <div>
                <label className="block font-mono text-xs text-terminal-dim uppercase tracking-wider mb-2">
                  X/TWITTER_USERNAME
                </label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="elonmusk"
                  className="input-terminal w-full"
                  autoFocus
                />
                <div className="mt-2 font-mono text-[10px] text-terminal-dim">
                  ENTER_WITHOUT_@_SYMBOL
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-2 font-mono text-xs uppercase tracking-wider
                    bg-space-800 text-terminal-text border-2 border-terminal-border
                    hover:border-neon-pink transition-colors"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={!newUsername.trim() || createProfile.isPending}
                  className="flex-1 btn-brutal disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {createProfile.isPending ? 'ADDING...' : 'ADD ▸'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
