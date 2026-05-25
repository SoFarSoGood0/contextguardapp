export type PostStatus =
  | 'passed'
  | 'awaiting_context'
  | 'context_added'
  | 'dismissed';

export type RecentPost = {
  postId: string;
  title: string;
  authorName: string;
  postType: string;
  qualityScore: number;
  status: PostStatus;
  createdAt: number;
};

export type TopContributor = {
  username: string;
  count: number;
};

export type DashboardResponse = {
  type: 'dashboard';
  subredditName: string;
  isModerator: boolean;
  totalAnalyzed: number;
  awaitingContext: number;
  contextAdded: number;
  passed: number;
  dismissed: number;
  resolutionRate: number;
  averageQuality: number;
  postTypeDistribution: Record<string, number>;
  recentPosts: RecentPost[];
  topContributors: TopContributor[];
};

export type DismissResponse = {
  type: 'dismissed';
  postId: string;
};

export type ErrorResponse = {
  type: 'error';
  message: string;
};
