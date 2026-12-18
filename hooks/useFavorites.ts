'use client';

// Favorites React Query hooks — invalidate KEYS.posts.detail(postId) on toggle
// so PostVO.userFavorited / favoriteCount re-read from the server. The
// useMyFavoritesQuery hook is wired but no UI consumes it yet (UI for the
// dedicated favorites list page is scheduled for a follow-up change).

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { listMyFavorites, toggleFavorite } from '@/lib/api/posts-interactions';
import { postDetailKey } from '@/hooks/queryKeys';

type FavoriteToggleVO = import('@/types/api').components['schemas']['FavoriteToggleVO'];
type FavoritesPage = import('@/types/api').components['schemas']['FavoritesPage'];

const KEYS = {
  mine: (page: number, pageSize: number) =>
    ['favorites', 'mine', { page, pageSize }] as const,
};

const STALE_TIME_MS = 5 * 60 * 1000;

export function useFavoriteToggleMutation(
  postId: number,
  options?: Omit<UseMutationOptions<FavoriteToggleVO, Error, void>, 'mutationFn'>,
) {
  const qc = useQueryClient();
  return useMutation<FavoriteToggleVO, Error, void>({
    mutationFn: async () => {
      const res = await toggleFavorite(postId);
      if (!res.ok || !res.body.data) {
        const err = new Error(res.body.message || 'Failed to toggle favorite');
        (err as Error & { status?: number }).status = res.status;
        throw err;
      }
      return res.body.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.mine(1, 20) });
      qc.invalidateQueries({ queryKey: postDetailKey(postId) });
    },
    ...options,
  });
}

export function useMyFavoritesQuery(
  page = 1,
  pageSize = 20,
  options?: Omit<UseQueryOptions<FavoritesPage>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<FavoritesPage>({
    queryKey: KEYS.mine(page, pageSize),
    queryFn: async () => {
      const res = await listMyFavorites(page, pageSize);
      if (!res.ok || !res.body.data) {
        const err = new Error(res.body.message || 'Failed to load favorites');
        (err as Error & { status?: number }).status = res.status;
        throw err;
      }
      return res.body.data;
    },
    staleTime: STALE_TIME_MS,
    retry: false,
    refetchOnWindowFocus: false,
    ...options,
  });
}