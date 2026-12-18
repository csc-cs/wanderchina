'use client';

// CommentSection — container for the post detail comment area: top-level
// comments list + composer. The composer is shared between top-level mode
// and reply mode; `replyTo` holds the comment being replied to and is
// cleared on submit or on "Cancel reply".

import { useState } from 'react';
import { useCommentsQuery } from '@/hooks/useComments';
import CommentList from './CommentList';
import CommentComposer from './CommentComposer';
import { PostListSkeleton } from './PostListSkeleton';

type CommentVO = import('@/types/api').components['schemas']['CommentVO'];

export interface CommentSectionProps {
  postId: number;
}

export default function CommentSection({ postId }: CommentSectionProps) {
  const { data, isLoading, isError, error } = useCommentsQuery(postId, 1, 20);
  const [replyTo, setReplyTo] = useState<CommentVO | null>(null);

  return (
    <section
      aria-label="Comments"
      className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-brand-surface p-4"
    >
      <h2 className="text-lg font-semibold text-brand-ink">
        Comments {data?.total !== undefined && `(${data.total})`}
      </h2>

      {isLoading && <PostListSkeleton count={3} />}

      {isError && (
        <p className="text-sm text-rose-600">
          {error instanceof Error ? error.message : 'Failed to load comments'}
        </p>
      )}

      {data && (
        <CommentList
          postId={postId}
          items={data.items ?? []}
          onReply={(comment) => setReplyTo(comment)}
        />
      )}

      <CommentComposer
        postId={postId}
        parentCommentId={replyTo?.id ?? null}
        onSubmitted={() => setReplyTo(null)}
        onCancelReply={() => setReplyTo(null)}
      />
    </section>
  );
}