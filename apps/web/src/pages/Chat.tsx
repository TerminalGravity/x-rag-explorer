import { useState, useRef, useEffect } from 'react';
import { useProfiles, useChatExamples } from '../lib/queries';
import { chatApi, type ChatSource } from '../lib/api-client';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
  confidence?: number;
  timestamp: Date;
  isStreaming?: boolean;
}

export function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [selectedProfiles, setSelectedProfiles] = useState<string[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: profiles = [] } = useProfiles();
  const { data: examples } = useChatExamples(selectedProfiles[0]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [input]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsStreaming(true);

    // Create placeholder for assistant message
    const assistantMessageId = (Date.now() + 1).toString();
    const assistantMessage: Message = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isStreaming: true,
    };

    setMessages((prev) => [...prev, assistantMessage]);

    try {
      // Stream the response
      let fullContent = '';

      for await (const chunk of chatApi.stream({
        query: userMessage.content,
        profileIds: selectedProfiles.length > 0 ? selectedProfiles : undefined,
        topK: 5,
      })) {
        fullContent += chunk;
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMessageId
              ? { ...msg, content: fullContent }
              : msg
          )
        );
      }

      // Mark streaming as complete
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMessageId
            ? { ...msg, isStreaming: false }
            : msg
        )
      );
    } catch (error) {
      console.error('Chat error:', error);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMessageId
            ? {
                ...msg,
                content: '❌ Error: Failed to get response. Please try again.',
                isStreaming: false,
              }
            : msg
        )
      );
    } finally {
      setIsStreaming(false);
    }
  };

  const handleExampleClick = (example: string) => {
    setInput(example);
    textareaRef.current?.focus();
  };

  const toggleProfile = (profileId: string) => {
    setSelectedProfiles((prev) =>
      prev.includes(profileId)
        ? prev.filter((id) => id !== profileId)
        : [...prev, profileId]
    );
  };

  return (
    <div className="h-[calc(100vh-120px)] flex gap-6">
      {/* Sidebar - Profile selector */}
      <div className="w-80 flex flex-col gap-4">
        {/* Profile selector card */}
        <div className="card-brutal p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-1 h-6 bg-cyber-500" />
            <h2 className="font-display text-xl font-bold text-cyber-500 uppercase tracking-tight">
              DATA_SOURCES
            </h2>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
            {profiles.length === 0 ? (
              <div className="text-center py-8 text-terminal-dim font-mono text-xs">
                <div>NO_PROFILES_FOUND</div>
                <div className="mt-2">Add profiles first</div>
              </div>
            ) : (
              profiles.map((profile) => (
                <button
                  key={profile.id}
                  onClick={() => toggleProfile(profile.id)}
                  className={`
                    w-full text-left px-3 py-2 font-mono text-xs border-2 
                    transition-all duration-150
                    ${
                      selectedProfiles.includes(profile.id)
                        ? 'bg-cyber-500 text-space-950 border-cyber-600 font-bold'
                        : 'bg-space-800 text-terminal-text border-terminal-border hover:border-cyber-500'
                    }
                  `}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base">{selectedProfiles.includes(profile.id) ? '◉' : '◯'}</span>
                    <span className="truncate">@{profile.username}</span>
                  </div>
                  {profile.isVectorized && (
                    <div className="mt-1 text-[10px] opacity-70">
                      ✓ VECTORIZED
                    </div>
                  )}
                </button>
              ))
            )}
          </div>

          <div className="mt-4 pt-4 border-t-2 border-terminal-border">
            <div className="font-mono text-[10px] text-terminal-dim uppercase tracking-wider">
              {selectedProfiles.length === 0 ? (
                'ALL_PROFILES_ACTIVE'
              ) : (
                `${selectedProfiles.length} SELECTED`
              )}
            </div>
          </div>
        </div>

        {/* Example queries */}
        {examples && examples.data.examples.length > 0 && (
          <div className="card-brutal p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-1 h-6 bg-neon-pink" />
              <h3 className="font-display text-lg font-bold text-neon-pink uppercase tracking-tight">
                QUICK_QUERIES
              </h3>
            </div>

            <div className="space-y-2">
              {examples.data.examples.slice(0, 4).map((example, i) => (
                <button
                  key={i}
                  onClick={() => handleExampleClick(example)}
                  className="w-full text-left px-3 py-2 bg-space-800 border-2 border-terminal-border
                    hover:border-neon-pink hover:text-neon-pink font-mono text-xs
                    transition-all duration-150"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col">
        {/* Messages container */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-4 mb-6">
          {messages.length === 0 ? (
            <div className="h-full flex items-center justify-center">
              <div className="text-center max-w-2xl">
                <div className="font-display text-5xl font-black text-cyber-500 mb-4 glitch-text" data-text="X.RAG">
                  X.RAG
                </div>
                <div className="font-mono text-terminal-dim text-sm uppercase tracking-[0.2em] mb-8">
                  NEURAL_QUERY_INTERFACE
                </div>
                <div className="font-sans text-terminal-text text-lg leading-relaxed">
                  Ask questions about X/Twitter profiles using advanced RAG technology.
                  Responses are generated using <span className="text-cyber-500 font-bold">GPT-5.2</span> with
                  context from vectorized tweets.
                </div>
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-3xl ${
                    message.role === 'user'
                      ? 'bg-cyber-500 text-space-950 border-cyber-600'
                      : 'bg-space-900 text-terminal-text border-terminal-border'
                  } border-2 p-4 shadow-brutal`}
                >
                  {/* Message header */}
                  <div className="flex items-center gap-2 mb-2 font-mono text-xs uppercase tracking-wider opacity-70">
                    <span>{message.role === 'user' ? '◤ USER' : '◥ ASSISTANT'}</span>
                    <span className="opacity-50">•</span>
                    <span>{message.timestamp.toLocaleTimeString()}</span>
                  </div>

                  {/* Message content */}
                  <div className="font-sans leading-relaxed whitespace-pre-wrap">
                    {message.content}
                    {message.isStreaming && (
                      <span className="inline-block w-2 h-4 bg-current ml-1 animate-terminal-blink" />
                    )}
                  </div>

                  {/* Sources */}
                  {message.sources && message.sources.length > 0 && (
                    <div className="mt-4 pt-4 border-t-2 border-terminal-border">
                      <div className="font-mono text-xs text-terminal-dim uppercase tracking-wider mb-2">
                        SOURCES ({message.sources.length})
                      </div>
                      <div className="space-y-2">
                        {message.sources.map((source, i) => (
                          <a
                            key={i}
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block p-2 bg-space-800 border border-terminal-border hover:border-cyber-500 transition-colors text-xs"
                          >
                            <div className="font-mono text-terminal-dim">
                              [{i + 1}] @{source.username} · {source.similarity.toFixed(2)} similarity
                            </div>
                            <div className="mt-1 text-terminal-text line-clamp-2">
                              {source.text}
                            </div>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Confidence score */}
                  {message.confidence !== undefined && (
                    <div className="mt-2 font-mono text-xs text-terminal-dim">
                      CONFIDENCE: {(message.confidence * 100).toFixed(1)}%
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <form onSubmit={handleSubmit} className="relative">
          <div className="card-brutal bg-space-900 p-4">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="ENTER_QUERY..."
              disabled={isStreaming}
              className="w-full bg-transparent border-none outline-none resize-none
                font-sans text-terminal-text placeholder-terminal-dim
                min-h-[60px] max-h-[200px]"
              rows={1}
            />

            <div className="flex items-center justify-between mt-2 pt-3 border-t-2 border-terminal-border">
              <div className="font-mono text-[10px] text-terminal-dim uppercase tracking-wider">
                {isStreaming ? (
                  <span className="flex items-center gap-2">
                    <span className="status-dot status-active" />
                    PROCESSING...
                  </span>
                ) : (
                  'SHIFT+ENTER_FOR_NEWLINE'
                )}
              </div>

              <button
                type="submit"
                disabled={!input.trim() || isStreaming}
                className="btn-brutal disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isStreaming ? 'PROCESSING...' : 'EXECUTE ▸'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
