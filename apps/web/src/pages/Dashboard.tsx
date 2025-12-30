export function Dashboard() {
  return (
    <div>
      <h1 className="text-3xl font-bold text-white mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* Stats Cards */}
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="text-gray-400 text-sm mb-2">Total Profiles</div>
          <div className="text-3xl font-bold text-white">0</div>
          <div className="text-green-500 text-sm mt-2">Ready to add profiles</div>
        </div>

        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="text-gray-400 text-sm mb-2">Tweets Scraped</div>
          <div className="text-3xl font-bold text-white">0</div>
          <div className="text-gray-500 text-sm mt-2">No data yet</div>
        </div>

        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="text-gray-400 text-sm mb-2">Vectors Indexed</div>
          <div className="text-3xl font-bold text-white">0</div>
          <div className="text-gray-500 text-sm mt-2">Awaiting content</div>
        </div>
      </div>

      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-semibold text-white mb-4">Getting Started</h2>
        <div className="space-y-3 text-gray-300">
          <div className="flex items-start gap-3">
            <span className="text-2xl">1️⃣</span>
            <div>
              <div className="font-medium">Add X Profiles</div>
              <div className="text-sm text-gray-400">Go to Profiles tab and add X (Twitter) usernames to analyze</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-2xl">2️⃣</span>
            <div>
              <div className="font-medium">Scrape Tweets</div>
              <div className="text-sm text-gray-400">Trigger scraping to collect tweets and profile data</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-2xl">3️⃣</span>
            <div>
              <div className="font-medium">Ask Questions</div>
              <div className="text-sm text-gray-400">Use the Chat tab to ask questions about the collected data</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
