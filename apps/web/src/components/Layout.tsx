import { Link, useLocation } from 'react-router-dom';
import { ReactNode } from 'react';
import { useHealth } from '../lib/queries';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const { data: health } = useHealth();

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  const navItems = [
    { path: '/', label: 'DASHBOARD', icon: '▣' },
    { path: '/profiles', label: 'PROFILES', icon: '◈' },
    { path: '/chat', label: 'CHAT', icon: '◉' },
  ];

  return (
    <div className="flex h-screen bg-space-950 scanlines grid-overlay">
      {/* Sidebar - Angular neo-brutalist design */}
      <aside className="w-72 bg-space-900 border-r-4 border-cyber-500 relative">
        {/* Top accent bar */}
        <div className="h-2 bg-gradient-to-r from-cyber-500 via-neon-pink to-neon-purple" />
        
        {/* Logo section */}
        <div className="p-6 border-b-2 border-terminal-border">
          <div className="relative">
            <h1 className="font-display text-3xl font-black text-cyber-500 tracking-tight leading-none">
              X.RAG
            </h1>
            <div className="font-mono text-xs text-terminal-dim uppercase tracking-[0.2em] mt-1">
              NEURAL_EXPLORER
            </div>
          </div>
          
          {/* Status indicator */}
          <div className="mt-4 flex items-center gap-2 font-mono text-xs">
            <span 
              className={`status-dot ${
                health?.status === 'ok' ? 'status-active' : 'status-error'
              }`}
            />
            <span className="text-terminal-dim uppercase tracking-wider">
              {health?.status === 'ok' ? 'SYSTEM_ONLINE' : 'OFFLINE'}
            </span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="px-4 py-6 space-y-2">
          {navItems.map((item) => {
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`
                  group block relative px-4 py-3 font-mono text-sm uppercase tracking-wider
                  border-2 transition-all duration-150
                  ${
                    active
                      ? 'bg-cyber-500 text-space-950 border-cyber-600 shadow-brutal font-bold'
                      : 'bg-space-800 text-terminal-text border-terminal-border hover:border-cyber-500 hover:text-cyber-500'
                  }
                `}
              >
                <div className="flex items-center gap-3">
                  <span className="text-lg">{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                
                {/* Hover effect */}
                {!active && (
                  <div className="absolute inset-0 bg-cyber-500/10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* System info footer */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t-2 border-terminal-border bg-space-900">
          <div className="font-mono text-[10px] text-terminal-dim space-y-1">
            <div className="flex justify-between items-center">
              <span className="uppercase tracking-wider">GPT-5.2</span>
              <span className="text-neon-green">●</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="uppercase tracking-wider">PINECONE</span>
              <span className="text-neon-green">●</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="uppercase tracking-wider">REDIS</span>
              <span className="text-neon-green">●</span>
            </div>
            <div className="mt-2 pt-2 border-t border-terminal-border opacity-50">
              v1.0.0-ALPHA_P4
            </div>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <main className="flex-1 overflow-auto relative">
        {/* Top header bar */}
        <div className="sticky top-0 z-10 bg-space-900/90 backdrop-blur-sm border-b-2 border-terminal-border">
          <div className="px-8 py-4 flex items-center justify-between">
            <div className="font-mono text-xs text-terminal-dim uppercase tracking-[0.15em]">
              {location.pathname === '/' && '◤ SYSTEM_OVERVIEW'}
              {location.pathname === '/profiles' && '◤ PROFILE_DATABASE'}
              {location.pathname === '/chat' && '◤ NEURAL_INTERFACE'}
            </div>
            
            <div className="flex items-center gap-4">
              {/* Live status indicators */}
              <div className="flex items-center gap-2 font-mono text-xs text-terminal-dim">
                <span className="status-dot status-active" />
                <span className="uppercase tracking-wider">LIVE</span>
              </div>
              
              {/* Time indicator */}
              <div className="font-mono text-xs text-cyber-500 tabular-nums">
                {new Date().toLocaleTimeString('en-US', { hour12: false })}
              </div>
            </div>
          </div>
        </div>

        {/* Page content */}
        <div className="px-8 py-6 animate-fade-in">
          {children}
        </div>
      </main>

      {/* Decorative corner accent */}
      <div className="fixed top-0 right-0 w-32 h-32 pointer-events-none">
        <div className="absolute top-0 right-0 w-full h-0.5 bg-gradient-to-l from-neon-pink to-transparent" />
        <div className="absolute top-0 right-0 w-0.5 h-full bg-gradient-to-b from-neon-pink to-transparent" />
      </div>
    </div>
  );
}
