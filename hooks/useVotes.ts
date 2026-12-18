'use client';

// Votes React Query hooks — invalidate KEYS.posts.detail(postId) on vote so
// the PostVO.userVote / upCount / downCount fields re-read from the server.

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { getVoteStats, vote } from '@/lib/api/posts-interactions';
import { postDetailKey } from '@/hooks/queryKeys';

type VoteStatsVO = import('@/types/api').components['schemas']['VoteStatsVO'];
type VoteRequest = import('@/types/api').components['schemas']['VoteRequest'];

const KEYS = {
  stats: (postId: number) => ['votes', 'stats', postId] as const,
};

const STALE_TIME_MS = 5 * 60 * 1000;

export function useVoteStatsQuery(
  postId: number,
  options?: Omit<UseQueryOptions<VoteStatsVO>, 'queryKey' | 'queryFn'>,
) {
  return useQuery<VoteStatsVO>({
    queryKey: KEYS.stats(postId),
    queryFn: async () => {
      const res = await getVoteStats(postId);
      if (!res.ok || !res.body.data) {
        throw new Error(res.body.message || 'Failed to load vote stats');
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

export function useVoteMutation(
  postId: number,
  options?: Omit<UseMutationOptions<VoteStatsVO, Error, VoteRequest>, 'mutationFn'>,
) {
  const qc = useQueryClient();
  return useMutation<VoteStatsVO, Error, VoteRequest>({
    mutationFn: async (req) => {
      const res = await vote(postId, req.voteType as 'up' | 'down');
      if (!res.ok || !res.body.data) {
        const err = new Error(res.body.message || 'Failed to vote');
        (err as Error & { status?: number }).status = res.status;
        throw err;
      }
      return res.body.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.stats(postId) });
      qc.invalidateQueries({ queryKey: postDetailKey(postId) });
    },
    ...options,
  });
}