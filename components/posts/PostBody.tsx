'use client';

// PostBody — render Markdown safely using `@uiw/react-markdown-preview`.
// `react-md-editor` only exports the editor (the read-only viewer lives in
// its sibling package, auto-installed as a transitive dep). The viewer
// produces sanitized HTML and applies GitHub-flavored styling.
//
// ponytail: zero extra direct deps; the preview package rides along with
// the editor. If we ever switch to `react-markdown`, change this file only.

import dynamic from 'next/dynamic';
import '@uiw/react-markdown-preview/markdown.css';

const MarkdownPreview = dynamic(
  () => import('@uiw/react-markdown-preview'),
  { ssr: false },
);

export interface PostBodyProps {
  /** Raw Markdown text from `PostVO.content`. */
  content: string;
  className?: string;
}

export function PostBody({ content, className = '' }: PostBodyProps) {
  if (!content) {
    return (
      <p className={`text-brand-muted italic ${className}`}>(No content yet)</p>
    );
  }
  // The editor's class names target dark backgrounds; force a light wrapper
  // so prose reads correctly on `bg-brand-surface`.
  return (
    <div
      data-color-mode="light"
      className={`wmde-markdown-var rounded-xl bg-white p-6 shadow-sm border border-slate-100 ${className}`}
    >
      <MarkdownPreview source={content} />
    </div>
  );
}