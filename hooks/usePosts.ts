'use client';

// Posts React Query hooks — mirror `hooks/useHotPosts.ts` shape.
//
// Invalidation strategy:
//   - list → ['posts','list']        (page+pageSize qualified)
//   - detail → ['posts','detail',id]
//   - mutations → invalidate ['posts'] prefix so both lists AND matching
//     detail entries update. We avoid `refetchType: 'all'` to keep the
//     stale-while-revalidate UX that the homepage already uses.

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query';
import {
  createPost,
  deletePost,
  getPost,
  listPosts,
  updatePost,
} from '@/lib/api/posts';
import type {
  CreatePostRequest,
  PostVO,
  PostsPage,
  UpdatePostRequest,
} from '@/types/posts';
import { postDetailKey } from '@/hooks/queryKeys';

const KEYS = {
  list: (page: number, pageSize: number) =>
    ['posts', 'list', { page, pageSize }] as const,
  all: ['posts'] as const,
};

const STALE_TIME_MS = 5 * 60 * 1000;

// ─── Reads ────────────────────────────────────────────────────────────────

export function usePostsListQuery(
  page = 1,
  pageSize = 20,
  options?: Omit<UseQueryOptions<PostsPage>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<PostsPage>({
    queryKey: KEYS.list(page, pageSize),
    queryFn: async () => {
      const res = await listPosts(page, pageSize);
      // `PostsPage` is required (no null) — fall back to an empty envelope on
      // failure so the consumer can render an inline error banner.
      if (!res.ok || !res.body.data) {
        throw new Error(res.body.message || 'Failed to load posts');
      }
      return res.body.data;
    },
    staleTime: STALE_TIME_MS,
    retry: 1,
    refetchOnWindowFocus: false,
    ...options,
  });
}

export function usePostQuery(
  id: number,
  options?: Omit<UseQueryOptions<PostVO>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<PostVO>({
    queryKey: postDetailKey(id),
    queryFn: async () => {
      const res = await getPost(id);
      if (!res.ok || !res.body.data) {
        // 401 (draft, non-author) → throw so the page can branch on status code.
        const err = new Error(res.body.message || 'Failed to load post');
        (err as Error & { status?: number }).status = res.status;
        throw err;
      }
      return res.body.data;
    },
    enabled: Number.isFinite(id) && id > 0,
    staleTime: STALE_TIME_MS,
    retry: false, // 401/403/404 are deterministic; don't retry
    refetchOnWindowFocus: false,
    ...options,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────

export function useCreatePostMutation(
  options?: Omit<
    UseMutationOptions<PostVO, Error, CreatePostRequest>,
    'mutationFn'
  >,
) {
  const qc = useQueryClient();
  return useMutation<PostVO, Error, CreatePostRequest>({
    mutationFn: async (req) => {
      const res = await createPost(req);
      if (!res.ok || !res.body.data) {
        throw new Error(res.body.message || 'Failed to create post');
      }
      return res.body.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.all });
    },
    ...options,
  });
}

export function useUpdatePostMutation(
  id: number,
  options?: Omit<
    UseMutationOptions<PostVO, Error, UpdatePostRequest>,
    'mutationFn'
  >,
) {
  const qc = useQueryClient();
  return useMutation<PostVO, Error, UpdatePostRequest>({
    mutationFn: async (req) => {
      const res = await updatePost(id, req);
      if (!res.ok || !res.body.data) {
        throw new Error(res.body.message || 'Failed to update post');
      }
      return res.body.data;
    },
    onSuccess: (data) => {
      qc.setQueryData(postDetailKey(id), data);
      qc.invalidateQueries({ queryKey: KEYS.all });
    },
    ...options,
  });
}

export function useDeletePostMutation(
  options?: Omit<UseMutationOptions<null, Error, number>, 'mutationFn'>,
) {
  const qc = useQueryClient();
  return useMutation<null, Error, number>({
    mutationFn: async (postId) => {
      const res = await deletePost(postId);
      if (!res.ok) {
        throw new Error(res.body.message || 'Failed to delete post');
      }
      return null;
    },
    onSuccess: (_data, postId) => {
      qc.removeQueries({ queryKey: postDetailKey(postId) });
      qc.invalidateQueries({ queryKey: KEYS.all });
    },
    ...options,
  });
}