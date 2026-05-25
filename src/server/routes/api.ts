import { Hono } from 'hono';
import { T1, T2, T3 } from '@devvit/web/shared';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  DashboardResponse,
  DismissResponse,
  ErrorResponse,
  PostStatus,
  RecentPost,
  TopContributor,
} from '../../shared/api';

export const api = new Hono();

async function viewerIsModerator(): Promise<boolean> {
  const { subredditName } = context;
  if (!subredditName) return false;
  try {
    const user = await reddit.getCurrentUser();
    if (!user) return false;
    const perms = user.modPermissions.get(subredditName);
    return Array.isArray(perms) && perms.length > 0;
  } catch {
    return false;
  }
}

api.get('/dashboard', async (c) => {
  const { subredditName } = context;

  try {
    const isModerator = await viewerIsModerator();

    const recentIds = await redis.zRange('posts:recent', 0, 19, {
      reverse: true,
      by: 'rank',
    });
    const idList = recentIds.map((m) => m.member);

    const hashes = await Promise.all(idList.map((id) => redis.hGetAll(`post:${id}`)));
    const recentPosts: RecentPost[] = idList.map((id, i) => {
      const h = hashes[i] ?? {};
      return {
        postId: id,
        title: h.title ?? '(untitled)',
        authorName: h.authorName ?? 'unknown',
        postType: h.postType ?? 'unknown',
        qualityScore: parseInt(h.qualityScore ?? '0', 10),
        status: (h.status as PostStatus | undefined) ?? 'passed',
        createdAt: parseInt(h.createdAt ?? '0', 10),
      };
    });

    const counters = await redis.zRange('stats:counters', 0, -1, { by: 'rank' });
    let passed = 0;
    let awaitingContext = 0;
    let contextAdded = 0;
    let dismissed = 0;
    for (const m of counters) {
      if (m.member === 'passed') passed = m.score;
      if (m.member === 'awaiting_context') awaitingContext = Math.max(0, m.score);
      if (m.member === 'context_added') contextAdded = m.score;
      if (m.member === 'dismissed') dismissed = m.score;
    }

    const totalAnalyzed = passed + awaitingContext + contextAdded + dismissed;
    const resolvable = awaitingContext + contextAdded;
    const resolutionRate = resolvable > 0 ? Math.round((contextAdded / resolvable) * 100) : 0;

    const scoresArr = recentPosts.map((p) => p.qualityScore).filter((s) => s > 0);
    const averageQuality =
      scoresArr.length > 0
        ? Math.round(scoresArr.reduce((a, b) => a + b, 0) / scoresArr.length)
        : 0;

    const postTypeDistribution: Record<string, number> = {};
    for (const p of recentPosts) {
      postTypeDistribution[p.postType] = (postTypeDistribution[p.postType] ?? 0) + 1;
    }

    const topMembers = await redis.zRange('stats:contributors', 0, 4, {
      reverse: true,
      by: 'rank',
    });
    const topContributors: TopContributor[] = [];
    for (const m of topMembers) {
      try {
        const user = await reddit.getUserById(T2(m.member));
        if (user) topContributors.push({ username: user.username, count: m.score });
      } catch {
        topContributors.push({ username: 'anonymous', count: m.score });
      }
    }

    return c.json<DashboardResponse>({
      type: 'dashboard',
      subredditName: subredditName ?? '',
      isModerator,
      totalAnalyzed,
      awaitingContext,
      contextAdded,
      passed,
      dismissed,
      resolutionRate,
      averageQuality,
      postTypeDistribution,
      recentPosts,
      topContributors,
    });
  } catch (error) {
    console.error('[ContextGuard] /api/dashboard failed:', error);
    return c.json<ErrorResponse>(
      { type: 'error', message: 'Failed to load dashboard stats' },
      500
    );
  }
});

api.post('/posts/:postId/dismiss', async (c) => {
  const postId = c.req.param('postId');
  if (!postId.startsWith('t3_')) {
    return c.json<ErrorResponse>({ type: 'error', message: 'invalid postId' }, 400);
  }

  if (!(await viewerIsModerator())) {
    return c.json<ErrorResponse>(
      { type: 'error', message: 'Moderator permission required.' },
      403
    );
  }

  const stored = await redis.hGetAll(`post:${postId}`);
  if (!stored || Object.keys(stored).length === 0) {
    return c.json<ErrorResponse>({ type: 'error', message: 'Post not tracked.' }, 404);
  }

  const previousStatus = stored.status;
  await redis.hSet(`post:${postId}`, {
    status: 'dismissed',
    dismissedAt: String(Date.now()),
  });

  if (previousStatus === 'awaiting_context') {
    await redis.zIncrBy('stats:counters', 'awaiting_context', -1);
  } else if (previousStatus === 'context_added') {
    await redis.zIncrBy('stats:counters', 'context_added', -1);
  } else if (previousStatus === 'passed') {
    await redis.zIncrBy('stats:counters', 'passed', -1);
  }
  await redis.zIncrBy('stats:counters', 'dismissed', 1);

  if (stored.warningCommentId) {
    try {
      const warning = await reddit.getCommentById(T1(stored.warningCommentId));
      await warning.delete();
    } catch (err) {
      console.error('[ContextGuard] dismiss: warning comment cleanup failed:', err);
    }
  }

  console.log(`[ContextGuard] post ${postId} dismissed (was ${previousStatus})`);
  return c.json<DismissResponse>({ type: 'dismissed', postId: T3(postId) });
});
