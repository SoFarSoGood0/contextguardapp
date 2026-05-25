import { Hono } from 'hono';
import { T3, type UiResponse } from '@devvit/web/shared';
import { context, reddit, redis } from '@devvit/web/server';
import { renderContextMarkdown } from '../core/form-builder';
import type { AnalyzerField } from '../core/analyzer';

export const forms = new Hono();

forms.post('/add-context-submit', async (c) => {
  const { userId } = context;
  let postId = context.postId;

  if (!postId && userId) {
    const cached = await redis.get(`pendingContext:${userId}`);
    if (cached) postId = T3(cached);
  }
  if (!postId) {
    console.error('[ContextGuard] add-context-submit: no postId in context or cache');
    return c.json<UiResponse>({ showToast: 'Post context not found.' }, 400);
  }

  const values = (await c.req.json<Record<string, unknown>>()) ?? {};

  try {
    const stored = await redis.hGetAll(`post:${postId}`);
    console.log(
      `[ContextGuard] add-context-submit ${postId} | userId=${userId ?? 'none'} ` +
        `storedAuthor=${stored?.authorId ?? 'none'} status=${stored?.status ?? 'none'}`
    );

    if (stored?.authorId && userId && stored.authorId !== userId) {
      return c.json<UiResponse>(
        { showToast: 'Only the original poster can add context to this post.' },
        403
      );
    }

    let fields: AnalyzerField[] = [];
    try {
      fields = JSON.parse(stored?.missingFieldsJson ?? '[]') as AnalyzerField[];
    } catch (err) {
      console.error('[ContextGuard] failed to parse stored missingFieldsJson:', err);
    }

    const post = await reddit.getPostById(postId);
    const markdown = renderContextMarkdown({ fields, values });

    const comment = await post.addComment({ text: markdown });
    try {
      await comment.distinguish(true);
    } catch (err) {
      console.error('[ContextGuard] distinguish context comment failed:', err);
    }

    await redis.hSet(`post:${postId}`, {
      status: 'context_added',
      contextCommentId: comment.id,
      contextAddedAt: String(Date.now()),
    });
    await redis.zIncrBy('stats:counters', 'awaiting_context', -1);
    await redis.zIncrBy('stats:counters', 'context_added', 1);
    if (stored?.authorId) {
      await redis.zIncrBy('stats:contributors', stored.authorId, 1);
    }

    console.log(`[ContextGuard] Context added to ${postId} via ${comment.id}`);
    return c.json<UiResponse>(
      {
        showToast: {
          text: 'Context added — thanks for helping the community! ✅',
          appearance: 'success',
        },
      },
      200
    );
  } catch (error) {
    console.error(`[ContextGuard] add-context-submit failed for ${postId}:`, error);
    return c.json<UiResponse>({ showToast: 'Failed to add context. Try again.' }, 500);
  }
});
