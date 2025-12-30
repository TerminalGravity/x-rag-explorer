import { useProfileStore } from '../stores/profileStore';

export function Profiles() {
  const { profiles } = useProfileStore();

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-white">Profiles</h1>
        <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors">
          + Add Profile
        </button>
      </div>

      {profiles.length === 0 ? (
        <div className="bg-gray-800 rounded-lg p-12 border border-gray-700 text-center">
          <div className="text-6xl mb-4">👥</div>
          <h2 className="text-2xl font-semibold text-white mb-2">No Profiles Yet</h2>
          <p className="text-gray-400 mb-6">
            Add your first X (Twitter) profile to start analyzing content
          </p>
          <button className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors">
            Add Your First Profile
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {profiles.map((profile) => (
            <div
              key={profile.id}
              className="bg-gray-800 rounded-lg p-6 border border-gray-700 hover:border-gray-600 transition-colors"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-gray-700 rounded-full flex items-center justify-center text-2xl">
                  {profile.username.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="font-semibold text-white">{profile.displayName}</div>
                  <div className="text-sm text-gray-400">@{profile.username}</div>
                </div>
              </div>
              <div className="text-sm text-gray-300 mb-4">{profile.bio}</div>
              <div className="flex gap-4 text-xs text-gray-400">
                <span>{profile.followerCount.toLocaleString()} followers</span>
                <span>{profile.followingCount.toLocaleString()} following</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
