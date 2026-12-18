'use client';

// Comments React Query hooks — invalidate both the comments queries for a
// post AND the post detail query on create/delete so the list refreshes and
// the PostVO.commentCount field on the detail page re-reads from the server.
//
// Key shape: every comments query for a post starts with `['comments',
// postId, ...]`. React Query matches query keys by PREFIX, so invalidating
// `['comments', postId]` refreshes the top-level list AND every expanded
// reply list at once. Keep the post id in position 1 — putting it later
// (e.g. `['comments', 'list', { postId }]`) breaks that prefix match.

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query';
import {
  createComment,
  deleteComment,
  listComments,
  listReplies,
} from '@/lib/api/posts-interactions';
import { commentKeys, postDetailKey } from '@/hooks/queryKeys';

type CommentPage = import('@/types/api').components['schemas']['CommentPage'];
type CommentVO = import('@/types/api').components['schemas']['CommentVO'];
type CreateCommentRequest = import('@/types/api').components['schemas']['CreateCommentRequest'];

const STALE_TIME_MS = 5 * 60 * 1000;

// ─── Reads ─────────────────────────────────────────────────────────────────

export function useCommentsQuery(
  postId: number,
  page = 1,
  pageSize = 20,
  options?: Omit<UseQueryOptions<CommentPage>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<CommentPage>({
    queryKey: commentKeys.list(postId, page, pageSize),
    queryFn: async () => {
      const res = await listComments(postId, page, pageSize);
      if (!res.ok || !res.body.data) {
        throw new Error(res.body.message || 'Failed to load comments');
      }
      return res.body.data;
    },
    enabled: postId > 0,
    staleTime: STALE_TIME_MS,
    retry: false,
    refetchOnWindowFocus: false,
    ...options,
  });
}

export function useCommentRepliesQuery(
  postId: number,
  commentId: number,
  options?: Omit<UseQueryOptions<CommentVO[]>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<CommentVO[]>({
    queryKey: commentKeys.replies(postId, commentId),
    queryFn: async () => {
      const res = await listReplies(postId, commentId);
      if (!res.ok || !res.body.data) {
        throw new Error(res.body.message || 'Failed to load replies');
      }
      return res.body.data;
    },
    enabled: postId > 0 && commentId > 0,
    staleTime: STALE_TIME_MS,
    retry: false,
    refetchOnWindowFocus: false,
    ...options,
  });
}

// ─── Mutations ─────────────────────────────────────────────────────────────

export function useCreateCommentMutation(
  postId: number,
  options?: Omit<UseMutationOptions<CommentVO, Error, CreateCommentRequest>, 'mutationFn'>,
) {
  const qc = useQueryClient();
  return useMutation<CommentVO, Error, CreateCommentRequest>({
    mutationFn: async (req) => {
      const res = await createComment(postId, req);
      if (!res.ok || !res.body.data) {
        const err = new Error(res.body.message || 'Failed to publish comment');
        (err as Error & { status?: number }).status = res.status;
        throw err;
      }
      return res.body.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: commentKeys.allForPost(postId) });
      qc.invalidateQueries({ queryKey: postDetailKey(postId) });
    },
    ...options,
  });
}

export function useDeleteCommentMutation(
  postId: number,
  options?: Omit<UseMutationOptions<null, Error, number>, 'mutationFn'>,
) {
  const qc = useQueryClient();
  return useMutation<null, Error, number>({
    mutationFn: async (commentId) => {
      const res = await deleteComment(commentId);
      if (!res.ok) {
        const err = new Error(res.body.message || 'Failed to delete comment');
        (err as Error & { status?: number }).status = res.status;
        throw err;
      }
      return null;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: commentKeys.allForPost(postId) });
      qc.invalidateQueries({ queryKey: postDetailKey(postId) });
    },
    ...options,
  });
}