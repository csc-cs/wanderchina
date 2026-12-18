import { EditPostClient } from './EditPostClient';

export default function EditPostPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  return <EditPostClient postId={Number.isFinite(id) ? id : 0} />;
}