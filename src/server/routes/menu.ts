import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, redis } from '@devvit/web/server';
import { createPost } from '../core/post';
import { buildContextForm } from '../core/form-builder';
import type { AnalyzerField } from '../core/analyzer';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const post = await createPost();
    return c.json<UiResponse>(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});

menu.post('/add-context', async (c) => {
  const { postId, userId } = context;
  if (!postId) {
    return c.json<UiResponse>({ showToast: 'No post in context' }, 400);
  }

  const stored = await redis.hGetAll(`post:${postId}`);
  if (!stored || Object.keys(stored).length === 0) {
    return c.json<UiResponse>(
      {
        showToast:
          'ContextGuard has not analyzed this post yet. Try again in a few seconds.',
      },
      400
    );
  }

  if (stored.status === 'context_added' || stored.status === 'passed') {
    return c.json<UiResponse>(
      {
        showToast: 'This post already has enough context — no action needed.',
      },
      200
    );
  }

  let fields: AnalyzerField[];
  try {
    fields = JSON.parse(stored.missingFieldsJson ?? '[]') as AnalyzerField[];
  } catch (err) {
    console.error('[ContextGuard] failed to parse missingFieldsJson:', err);
    return c.json<UiResponse>({ showToast: 'Could not load form fields.' }, 500);
  }

  if (fields.length === 0) {
    return c.json<UiResponse>(
      { showToast: 'No additional context needed for this post.' },
      200
    );
  }

  if (userId) {
    try {
      await redis.set(`pendingContext:${userId}`, postId, {
        expiration: new Date(Date.now() + 10 * 60 * 1000),
      });
    } catch (error) {
      console.error('[ContextGuard] failed to stash pendingContext:', error);
    }
  }

  return c.json<UiResponse>(
    {
      showForm: {
        name: 'addContextForm',
        form: buildContextForm(fields),
      },
    },
    200
  );
});
