import './index.css';

import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { navigateTo } from '@devvit/web/client';
import { useDashboard } from './hooks/useDashboard';
import type { PostStatus, RecentPost } from '../shared/api';

type Tab = 'all' | 'awaiting' | 'resolved' | 'dismissed';

const STATUS_LABELS: Record<PostStatus, string> = {
  passed: 'Passed',
  awaiting_context: 'Awaiting',
  context_added: 'Resolved',
  dismissed: 'Dismissed',
};

const STATUS_STYLES: Record<PostStatus, string> = {
  passed: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
  awaiting_context: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  context_added: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200',
  dismissed: 'bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
};

const TYPE_LABELS: Record<string, string> = {
  tech_support: 'Tech support',
  troubleshooting: 'Troubleshooting',
  bug_report: 'Bug report',
  how_to: 'How-to',
  feedback: 'Feedback',
  discussion: 'Discussion',
  unknown: 'General',
};

export const Dashboard = () => {
  const { data, loading, error, refresh } = useDashboard();
  const [tab, setTab] = useState<Tab>('all');
  const [dismissing, setDismissing] = useState<string | null>(null);

  const filteredPosts = useMemo<RecentPost[]>(() => {
    if (!data) return [];
    if (tab === 'awaiting') return data.recentPosts.filter((p) => p.status === 'awaiting_context');
    if (tab === 'resolved') return data.recentPosts.filter((p) => p.status === 'context_added');
    if (tab === 'dismissed') return data.recentPosts.filter((p) => p.status === 'dismissed');
    return data.recentPosts;
  }, [data, tab]);

  const onDismiss = async (postId: string) => {
    if (!confirm('Mark this post as a false positive? The warning comment will be removed and the post no longer counts as needing context.')) return;
    setDismissing(postId);
    try {
      const res = await fetch(`/api/posts/${postId}/dismiss`, { method: 'POST' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        alert((body as { message?: string }).message ?? `Failed (HTTP ${res.status})`);
      } else {
        refresh();
      }
    } catch (err) {
      alert(String(err));
    } finally {
      setDismissing(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50 via-white to-white dark:from-gray-900 dark:via-gray-900 dark:to-black text-gray-900 dark:text-gray-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">
        <header className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              🛡️ ContextGuard Dashboard
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Mod insights for{' '}
              <span className="font-medium">r/{data?.subredditName || '…'}</span>
              {data?.isModerator && (
                <span className="ml-2 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 font-semibold">
                  Mod view
                </span>
              )}
            </p>
          </div>
          <button
            onClick={() => refresh()}
            className="text-xs sm:text-sm px-3 py-1.5 rounded-full bg-orange-600 hover:bg-orange-700 text-white font-medium transition-colors"
            disabled={loading}
          >
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </header>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 text-sm">
            Failed to load dashboard: {error}
          </div>
        )}

        {!data && !error && (
          <div className="text-gray-500 dark:text-gray-400 text-center py-12">
            Loading dashboard…
          </div>
        )}

        {data && (
          <>
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <StatCard label="Posts analyzed" value={data.totalAnalyzed} accent="gray" />
              <StatCard label="Awaiting context" value={data.awaitingContext} accent="amber" />
              <StatCard label="Resolved by users" value={data.contextAdded} accent="blue" />
              <StatCard label="Resolution rate" value={`${data.resolutionRate}%`} accent="green" />
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
              <Card title="Quality score" className="lg:col-span-1">
                <QualityRing score={data.averageQuality} />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">
                  Average across recent posts
                </p>
              </Card>

              <Card title="Post type distribution" className="lg:col-span-2">
                <TypeBars distribution={data.postTypeDistribution} />
              </Card>
            </div>

            <Card
              title="Recent posts"
              className="mb-6"
              right={
                <TabBar
                  tab={tab}
                  setTab={setTab}
                  counts={{
                    all: data.recentPosts.length,
                    awaiting: data.awaitingContext,
                    resolved: data.contextAdded,
                    dismissed: data.dismissed,
                  }}
                />
              }
            >
              {filteredPosts.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 py-6 text-center">
                  {data.recentPosts.length === 0
                    ? 'No posts analyzed yet. ContextGuard will track them here.'
                    : 'No posts in this view.'}
                </p>
              ) : (
                <ul className="divide-y divide-gray-200 dark:divide-gray-800">
                  {filteredPosts.map((p) => (
                    <RecentPostRow
                      key={p.postId}
                      post={p}
                      subreddit={data.subredditName}
                      isModerator={data.isModerator}
                      dismissing={dismissing === p.postId}
                      onDismiss={() => onDismiss(p.postId)}
                    />
                  ))}
                </ul>
              )}
            </Card>

            <Card title="Top context contributors">
              {data.topContributors.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 py-6 text-center">
                  No contributors yet. When users add context, they show up here.
                </p>
              ) : (
                <ol className="space-y-1">
                  {data.topContributors.map((c, i) => (
                    <li
                      key={c.username}
                      className="flex items-center justify-between py-1.5 text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-5 h-5 inline-flex items-center justify-center text-xs font-bold rounded-full bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-200">
                          {i + 1}
                        </span>
                        <button
                          onClick={() => navigateTo(`https://reddit.com/u/${c.username}`)}
                          className="font-medium hover:text-orange-700 dark:hover:text-orange-300"
                        >
                          u/{c.username}
                        </button>
                      </span>
                      <span className="text-gray-600 dark:text-gray-400 font-mono text-xs">
                        {c.count} {c.count === 1 ? 'context' : 'contexts'}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Card>

            <footer className="mt-8 text-center text-xs text-gray-500 dark:text-gray-500">
              Powered by ContextGuard · built with Devvit
            </footer>
          </>
        )}
      </div>
    </div>
  );
};

type Accent = 'gray' | 'amber' | 'blue' | 'green';
const ACCENT: Record<Accent, string> = {
  gray: 'from-gray-100 to-gray-50 dark:from-gray-800 dark:to-gray-900 text-gray-900 dark:text-gray-100',
  amber: 'from-amber-100 to-amber-50 dark:from-amber-900/40 dark:to-amber-900/10 text-amber-900 dark:text-amber-100',
  blue: 'from-blue-100 to-blue-50 dark:from-blue-900/40 dark:to-blue-900/10 text-blue-900 dark:text-blue-100',
  green: 'from-green-100 to-green-50 dark:from-green-900/40 dark:to-green-900/10 text-green-900 dark:text-green-100',
};

const StatCard = ({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent: Accent;
}) => (
  <div
    className={`p-3 sm:p-4 rounded-2xl bg-gradient-to-br ${ACCENT[accent]} shadow-sm border border-black/5 dark:border-white/5`}
  >
    <div className="text-xs sm:text-sm opacity-80 font-medium">{label}</div>
    <div className="text-2xl sm:text-3xl font-bold mt-1">{value}</div>
  </div>
);

const Card = ({
  title,
  children,
  className,
  right,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  right?: React.ReactNode;
}) => (
  <section
    className={`p-4 sm:p-5 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-sm ${className ?? ''}`}
  >
    <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
      <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
        {title}
      </h2>
      {right}
    </div>
    {children}
  </section>
);

const TabBar = ({
  tab,
  setTab,
  counts,
}: {
  tab: Tab;
  setTab: (t: Tab) => void;
  counts: { all: number; awaiting: number; resolved: number; dismissed: number };
}) => {
  const items: { id: Tab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'awaiting', label: 'Awaiting', count: counts.awaiting },
    { id: 'resolved', label: 'Resolved', count: counts.resolved },
    { id: 'dismissed', label: 'Dismissed', count: counts.dismissed },
  ];
  return (
    <div className="flex gap-1 text-xs">
      {items.map((it) => (
        <button
          key={it.id}
          onClick={() => setTab(it.id)}
          className={`px-2.5 py-1 rounded-full font-medium transition-colors ${
            tab === it.id
              ? 'bg-orange-600 text-white'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
          }`}
        >
          {it.label}
          <span className="ml-1 opacity-70 font-mono">{it.count}</span>
        </button>
      ))}
    </div>
  );
};

const QualityRing = ({ score }: { score: number }) => {
  const pct = Math.max(0, Math.min(100, score));
  const r = 42;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  const color =
    pct >= 75 ? '#16a34a' : pct >= 50 ? '#f59e0b' : pct >= 25 ? '#f97316' : '#dc2626';
  return (
    <div className="flex items-center justify-center py-2">
      <div className="relative">
        <svg width="120" height="120" viewBox="0 0 120 120">
          <circle
            cx="60"
            cy="60"
            r={r}
            stroke="currentColor"
            strokeWidth="10"
            fill="none"
            className="text-gray-200 dark:text-gray-800"
          />
          <circle
            cx="60"
            cy="60"
            r={r}
            stroke={color}
            strokeWidth="10"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            transform="rotate(-90 60 60)"
            style={{ transition: 'stroke-dashoffset 600ms ease-out' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-3xl font-bold" style={{ color }}>
            {pct}
          </span>
        </div>
      </div>
    </div>
  );
};

const TypeBars = ({ distribution }: { distribution: Record<string, number> }) => {
  const entries = Object.entries(distribution).sort((a, b) => b[1] - a[1]);
  const max = entries.reduce((m, [, v]) => Math.max(m, v), 0) || 1;
  if (entries.length === 0) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400 py-6 text-center">No data yet.</p>
    );
  }
  return (
    <ul className="space-y-2">
      {entries.map(([type, count]) => (
        <li key={type} className="text-sm">
          <div className="flex justify-between mb-1">
            <span className="font-medium">{TYPE_LABELS[type] ?? type}</span>
            <span className="text-gray-500 dark:text-gray-400 font-mono text-xs">{count}</span>
          </div>
          <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-orange-500 to-orange-600 rounded-full"
              style={{ width: `${(count / max) * 100}%`, transition: 'width 400ms ease-out' }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
};

const RecentPostRow = ({
  post,
  subreddit,
  isModerator,
  dismissing,
  onDismiss,
}: {
  post: RecentPost;
  subreddit: string;
  isModerator: boolean;
  dismissing: boolean;
  onDismiss: () => void;
}) => {
  const slug = post.postId.replace(/^t3_/, '');
  const url = `https://reddit.com/r/${subreddit}/comments/${slug}`;
  const showDismiss =
    isModerator && (post.status === 'awaiting_context' || post.status === 'passed');

  return (
    <li className="py-3 flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <button
          onClick={() => navigateTo(url)}
          className="text-left font-medium hover:text-orange-700 dark:hover:text-orange-300 truncate block w-full"
          title={post.title}
        >
          {post.title || '(untitled)'}
        </button>
        <div className="flex flex-wrap gap-2 mt-1 text-xs text-gray-500 dark:text-gray-400">
          <span>u/{post.authorName}</span>
          <span>·</span>
          <span>{TYPE_LABELS[post.postType] ?? post.postType}</span>
          <span>·</span>
          <span>quality {post.qualityScore}</span>
        </div>
      </div>
      <div className="shrink-0 flex flex-col items-end gap-1.5">
        <span
          className={`text-[10px] sm:text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLES[post.status]}`}
        >
          {STATUS_LABELS[post.status]}
        </span>
        {showDismiss && (
          <button
            onClick={onDismiss}
            disabled={dismissing}
            className="text-[10px] sm:text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 hover:bg-red-100 dark:hover:bg-red-900/40 hover:text-red-700 dark:hover:text-red-300 transition-colors disabled:opacity-50"
            title="Mark as false positive (mod only)"
          >
            {dismissing ? '…' : 'Dismiss'}
          </button>
        )}
      </div>
    </li>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Dashboard />
  </StrictMode>
);
