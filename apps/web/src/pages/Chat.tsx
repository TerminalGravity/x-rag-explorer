export function Chat() {
  return (
    <div className="h-full flex flex-col">
      <h1 className="text-3xl font-bold text-white mb-6">RAG Chat</h1>

      <div className="flex-1 bg-gray-800 rounded-lg border border-gray-700 flex flex-col">
        {/* Messages area */}
        <div className="flex-1 overflow-auto p-6">
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="text-6xl mb-4">💬</div>
            <h2 className="text-2xl font-semibold text-white mb-2">Start a Conversation</h2>
            <p className="text-gray-400 max-w-md">
              Ask questions about scraped X profiles and get AI-powered insights based on their tweets
            </p>
            <div className="mt-6 space-y-2 text-left">
              <div className="text-sm text-gray-500">Example questions:</div>
              <div className="text-sm text-gray-300">• What are the main topics @username discusses?</div>
              <div className="text-sm text-gray-300">• Summarize @username's recent tweets</div>
              <div className="text-sm text-gray-300">• What is @username's sentiment on [topic]?</div>
            </div>
          </div>
        </div>

        {/* Input area */}
        <div className="border-t border-gray-700 p-4">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Ask a question about the scraped profiles..."
              className="flex-1 px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
              disabled
            />
            <button
              className="px-6 py-3 bg-gray-700 text-gray-400 rounded-lg cursor-not-allowed"
              disabled
            >
              Send
            </button>
          </div>
          <div className="text-xs text-gray-500 mt-2">
            Chat will be enabled after scraping and vectorizing profile data (Phase 2-3)
          </div>
        </div>
      </div>
    </div>
  );
}
