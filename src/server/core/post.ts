import { reddit, context } from '@devvit/web/server';

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: '🛡️ ContextGuard — Mod Dashboard',
    subredditName: context.subredditName,
  });
};
