import { PostDetailClient } from './PostDetailClient';

export default function PostDetailPage({ params }: { params: { id: string } }) {
  // `params.id` is a string in the App Router; convert to a number and
  // pass to the client component.
  const id = Number(params.id);
  return <PostDetailClient postId={Number.isFinite(id) ? id : 0} />;
}