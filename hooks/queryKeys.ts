// Shared React Query key factories.
//
// Key SHAPE matters: React Query matches query keys by PREFIX, not by
// equality. Every comments query for a post therefore starts with
// `['comments', postId, ...]` so a single invalidate on `['comments', postId]`
// refreshes the top-level list AND every expanded reply list at once.
//
// Keep the post id at position 1. Putting it later (e.g.
// `['comments', 'list', { postId }]`) silently breaks that prefix match — the
// invalidate fires but no query matches it, and the list never refreshes.

export const commentKeys = {
  list: (postId: number, page: number, pageSize: number) =>
    ['comments', postId, 'list', { page, pageSize }] as const,
  replies: (postId: number, commentId: number) =>
    ['comments', postId, 'replies', commentId] as const,
  allForPost: (postId: number) => ['comments', postId] as const,
};

/** Query key of the post detail query (`usePostQuery` in `hooks/usePosts.ts`). */
export const postDetailKey = (postId: number) => ['posts', 'detail', postId] as const;
