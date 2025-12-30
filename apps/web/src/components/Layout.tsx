import { Link, useLocation } from 'react-router-dom';
import { ReactNode } from 'react';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const location = useLocation();

  const isActive = (path: string) => {
    return location.pathname === path ? 'bg-gray-700' : 'hover:bg-gray-700';
  };

  return (
    <div className="flex h-screen bg-gray-900">
      {/* Sidebar */}
      <aside className="w-64 bg-gray-800 border-r border-gray-700">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-white">X RAG Explorer</h1>
          <p className="text-sm text-gray-400 mt-1">AI-Powered Profile Analysis</p>
        </div>

        <nav className="px-4 space-y-2">
          <Link
            to="/"
            className={`block px-4 py-3 rounded-lg text-gray-200 transition-colors ${isActive('/')}`}
          >
            📊 Dashboard
          </Link>
          <Link
            to="/profiles"
            className={`block px-4 py-3 rounded-lg text-gray-200 transition-colors ${isActive('/profiles')}`}
          >
            👥 Profiles
          </Link>
          <Link
            to="/chat"
            className={`block px-4 py-3 rounded-lg text-gray-200 transition-colors ${isActive('/chat')}`}
          >
            💬 Chat
          </Link>
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-700">
          <div className="text-xs text-gray-500">
            <div>Phase 1 Complete ✓</div>
            <div className="mt-1">v1.0.0-alpha</div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <div className="container mx-auto px-8 py-6">
          {children}
        </div>
      </main>
    </div>
  );
}
