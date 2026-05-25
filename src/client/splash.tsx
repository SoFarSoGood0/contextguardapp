import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import { useDashboard } from './hooks/useDashboard';

export const Splash = () => {
  const { data, loading } = useDashboard();

  const awaiting = data?.awaitingContext ?? 0;
  const resolved = data?.contextAdded ?? 0;
  const passed = data?.passed ?? 0;

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-orange-500 via-orange-600 to-red-600 text-white">
      <div className="flex-1 flex flex-col justify-center items-center px-6 py-8 text-center">
        <div className="flex items-center gap-2 mb-3 text-sm font-medium opacity-90 uppercase tracking-wider">
          <span>🛡️</span>
          <span>ContextGuard</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold mb-1">Mod Dashboard</h1>
        <p className="text-sm opacity-80 mb-6">
          Smart post-quality assistant for r/{data?.subredditName || '…'}
        </p>

        <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full max-w-sm mb-6">
          <MiniStat label="Awaiting" value={awaiting} loading={loading} />
          <MiniStat label="Resolved" value={resolved} loading={loading} />
          <MiniStat label="Passed" value={passed} loading={loading} />
        </div>

        <button
          className="px-6 py-2.5 rounded-full bg-white text-orange-700 font-semibold text-sm shadow-lg hover:bg-orange-50 transition-colors"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
        >
          Open full dashboard →
        </button>
      </div>

      <footer className="px-4 py-2 text-center text-[10px] opacity-70">
        Detects low-context posts · asks for what's missing · auto-enriches threads
      </footer>
    </div>
  );
};

const MiniStat = ({
  label,
  value,
  loading,
}: {
  label: string;
  value: number;
  loading: boolean;
}) => (
  <div className="bg-white/10 backdrop-blur-sm rounded-xl px-2 py-3 border border-white/15">
    <div className="text-2xl font-bold">{loading ? '…' : value}</div>
    <div className="text-[10px] opacity-80 uppercase tracking-wider mt-0.5">{label}</div>
  </div>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
