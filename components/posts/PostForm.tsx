'use client';

// PostForm — shared form for create + edit flows.
//
// Layout & validation:
//   - title:    required, max 200 chars (mirror backend @NotBlank / @Size(200))
//   - content:  required Markdown body (rendered via <MDEditor />)
//   - coverImage: optional URL (validated as URL when present)
//   - tags:     <TagInput />, max 10, each ≤32 chars
//   - status:   radio — 'published' (default) | 'draft'
//
// Submit button label flips based on `mode`:
//   - create  + status=published → "Publish"
//   - create  + status=draft     → "Save draft"
//   - edit    → "Save changes"
//
// Ponytail: the coverImage field accepts any URL. We validate it with a
// `new URL()` try/catch to surface a friendly error, but we don't enforce
// host whitelisting (see plan "Ponytail Deferred" — next/image whitelist
// upgrade path).

import { useState } from 'react';
import dynamic from 'next/dynamic';
import '@uiw/react-md-editor/markdown-editor.css';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';
import { TagInput } from '@/components/posts/TagInput';
import type { CreatePostRequest, PostStatus, PostVO, UpdatePostRequest } from '@/types/posts';

const MDEditor = dynamic(
  () => import('@uiw/react-md-editor').then((m) => m.default),
  { ssr: false },
);

export interface PostFormProps {
  mode: 'create' | 'edit';
  initial?: PostVO;
  submitting?: boolean;
  error?: string | null;
  onSubmit: (req: CreatePostRequest | UpdatePostRequest) => void | Promise<void>;
  onCancel?: () => void;
}

const TITLE_MAX = 200;
const COVER_MAX = 2048;

function isValidUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function PostForm({
  mode,
  initial,
  submitting = false,
  error = null,
  onSubmit,
  onCancel,
}: PostFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [content, setContent] = useState(initial?.content ?? '');
  const [coverImage, setCoverImage] = useState(initial?.coverImage ?? '');
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [status, setStatus] = useState<PostStatus>(initial?.status ?? 'published');
  const [localError, setLocalError] = useState<string | null>(null);

  function validate(): { ok: true; req: CreatePostRequest | UpdatePostRequest } | { ok: false; reason: string } {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return { ok: false, reason: 'Title is required.' };
    if (trimmedTitle.length > TITLE_MAX) return { ok: false, reason: `Title must be ${TITLE_MAX} characters or fewer.` };

    if (!content.trim()) return { ok: false, reason: 'Content is required.' };

    const trimmedCover = coverImage.trim();
    if (trimmedCover && !isValidUrl(trimmedCover)) {
      return { ok: false, reason: 'Cover image must be a valid http(s) URL.' };
    }
    if (trimmedCover.length > COVER_MAX) {
      return { ok: false, reason: `Cover URL is too long (max ${COVER_MAX}).` };
    }

    // For create we always send a fully-shaped body; for edit we only send
    // changed fields (PATCH semantics).
    if (mode === 'create') {
      const req: CreatePostRequest = {
        title: trimmedTitle,
        content,
        coverImage: trimmedCover || null,
        tags,
        status,
      };
      return { ok: true, req };
    }

    // edit (only the changed fields)
    const req: UpdatePostRequest = {};
    if (trimmedTitle !== (initial?.title ?? '')) req.title = trimmedTitle;
    if (content !== (initial?.content ?? '')) req.content = content;
    const initialCover = initial?.coverImage ?? '';
    if (trimmedCover !== initialCover) req.coverImage = trimmedCover || null;
    const initialTags = initial?.tags ?? [];
    const tagsChanged =
      tags.length !== initialTags.length || tags.some((t, i) => t !== initialTags[i]);
    if (tagsChanged) req.tags = tags;
    if (status !== (initial?.status ?? 'published')) req.status = status;
    return { ok: true, req };
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const v = validate();
    if (!v.ok) {
      setLocalError(v.reason);
      return;
    }
    void onSubmit(v.req);
  }

  const submitLabel = (() => {
    if (submitting) {
      if (mode === 'create') return status === 'draft' ? 'Saving draft…' : 'Publishing…';
      return 'Saving changes…';
    }
    if (mode === 'create') return status === 'draft' ? 'Save draft' : 'Publish';
    return 'Save changes';
  })();

  return (
    <form onSubmit={handleSubmit} noValidate aria-label={mode === 'create' ? 'Create post' : 'Edit post'} className="space-y-6">
      {(error || localError) && (
        <AuthErrorBanner
          variant="error"
          message={error ?? localError ?? ''}
          onDismiss={() => setLocalError(null)}
        />
      )}

      {/* Title */}
      <div>
        <label htmlFor="post-title" className="block text-sm font-medium text-brand-ink mb-1.5">
          Title
        </label>
        <input
          id="post-title"
          type="text"
          required
          maxLength={TITLE_MAX}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Give your story a clear, descriptive title"
          disabled={submitting}
          className="block w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-brand-ink placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary disabled:opacity-60"
        />
        <div className="mt-1 text-right text-xs text-brand-muted">
          {title.length}/{TITLE_MAX}
        </div>
      </div>

      {/* Cover image */}
      <div>
        <label htmlFor="post-cover" className="block text-sm font-medium text-brand-ink mb-1.5">
          Cover image URL <span className="text-brand-muted font-normal">(optional)</span>
        </label>
        <input
          id="post-cover"
          type="url"
          maxLength={COVER_MAX}
          value={coverImage}
          onChange={(e) => setCoverImage(e.target.value)}
          placeholder="https://images.unsplash.com/…"
          disabled={submitting}
          className="block w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-brand-ink placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary disabled:opacity-60"
        />
      </div>

      {/* Markdown content */}
      <div>
        <label className="block text-sm font-medium text-brand-ink mb-1.5">Content</label>
        <div className="overflow-hidden rounded-xl border border-slate-300 focus-within:border-brand-primary focus-within:ring-2 focus-within:ring-brand-primary" data-color-mode="light">
          <MDEditor
            value={content}
            onChange={(v) => setContent(v ?? '')}
            height={400}
            preview="live"
            visibleDragbar={false}
            textareaProps={{
              placeholder: 'Write your travel story in Markdown…',
              disabled: submitting,
            }}
          />
        </div>
      </div>

      {/* Tags */}
      <TagInput
        value={tags}
        onChange={setTags}
        disabled={submitting}
        ariaLabel="Post tags"
      />

      {/* Status (create only — in edit we surface Publish/Unpublish in the actions bar) */}
      {mode === 'create' && (
        <fieldset>
          <legend className="block text-sm font-medium text-brand-ink mb-2">Publish</legend>
          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm has-[:checked]:border-brand-primary has-[:checked]:bg-brand-primary/5 cursor-pointer">
              <input
                type="radio"
                name="status"
                value="published"
                checked={status === 'published'}
                onChange={() => setStatus('published')}
                disabled={submitting}
                className="text-brand-primary focus:ring-brand-primary"
              />
              <span className="font-medium text-brand-ink">Publish now</span>
              <span className="text-xs text-brand-muted">visible to everyone</span>
            </label>
            <label className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm has-[:checked]:border-brand-primary has-[:checked]:bg-brand-primary/5 cursor-pointer">
              <input
                type="radio"
                name="status"
                value="draft"
                checked={status === 'draft'}
                onChange={() => setStatus('draft')}
                disabled={submitting}
                className="text-brand-primary focus:ring-brand-primary"
              />
              <span className="font-medium text-brand-ink">Save as draft</span>
              <span className="text-xs text-brand-muted">only you can see it</span>
            </label>
          </div>
        </fieldset>
      )}

      {/* Submit row */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-medium text-brand-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-full bg-brand-primary px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}