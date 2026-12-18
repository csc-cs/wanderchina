'use client';

// TagInput — chip input for `PostVO.tags`. Behaves like the GitHub topic
// picker: type, hit Enter or `,` to commit, click the × on a chip to remove.
// Trims whitespace and rejects empty strings and strings > 32 chars (aligned
// with the backend `@Size(max=32)` validation on `CreatePostRequest.tags`).
//
// Ponytail: a chip input is ~30 lines of state; we don't pull in
// react-tag-input or similar. The form below already uses raw `useState`
// (per frontend-conventions §4), so this slot matches.

import { useState } from 'react';

const MAX_TAGS = 10;
const MAX_TAG_LEN = 32;

export interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  /** Show inline error (e.g. "max 10 tags"). */
  error?: string | null;
}

export function TagInput({
  value,
  onChange,
  disabled = false,
  placeholder = 'Add a tag and press Enter',
  ariaLabel = 'Tags',
  error,
}: TagInputProps) {
  const [draft, setDraft] = useState('');

  function commit(raw: string) {
    const tag = raw.trim();
    if (!tag) return;
    if (tag.length > MAX_TAG_LEN) return;
    if (value.includes(tag)) return;
    if (value.length >= MAX_TAGS) return;
    onChange([...value, tag]);
    setDraft('');
  }

  function remove(tag: string) {
    onChange(value.filter((t) => t !== tag));
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commit(draft);
    } else if (e.key === 'Backspace' && draft === '' && value.length > 0) {
      e.preventDefault();
      remove(value[value.length - 1]);
    }
  }

  function onBlur() {
    if (draft.trim()) commit(draft);
  }

  return (
    <div>
      <label className="block text-sm font-medium text-brand-ink mb-1.5" id={`${ariaLabel}-label`}>
        Tags
      </label>
      <div
        role="group"
        aria-labelledby={`${ariaLabel}-label`}
        aria-describedby={error ? `${ariaLabel}-error` : undefined}
        className={`flex flex-wrap items-center gap-2 rounded-xl border bg-white px-3 py-2 transition-colors focus-within:border-brand-primary focus-within:ring-2 focus-within:ring-brand-primary focus-within:ring-offset-0 ${
          error ? 'border-rose-400' : 'border-slate-300'
        } ${disabled ? 'opacity-60' : ''}`}
      >
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-brand-primary/10 px-2.5 py-1 text-xs font-medium text-brand-primary"
          >
            <span>{tag}</span>
            {!disabled && (
                <button
                  type="button"
                  onClick={() => remove(tag)}
                  aria-label={`Remove tag ${tag}`}
                  className="-mr-1 inline-flex h-4 w-4 items-center justify-center rounded-full text-brand-primary hover:bg-brand-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
                >
                  <span aria-hidden="true">×</span>
                </button>
              )}
          </span>
        ))}
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
          disabled={disabled || value.length >= MAX_TAGS}
          placeholder={value.length >= MAX_TAGS ? `Max ${MAX_TAGS} tags` : placeholder}
          maxLength={MAX_TAG_LEN}
          aria-label={ariaLabel}
          className="min-w-[120px] flex-1 border-0 bg-transparent text-sm text-brand-ink outline-none placeholder:text-slate-400"
        />
      </div>
      <div className="mt-1 flex justify-between text-xs">
        <span id={`${ariaLabel}-error`} className="text-rose-600">
          {error ?? ''}
        </span>
        <span className="text-brand-muted">
          {value.length}/{MAX_TAGS}
        </span>
      </div>
    </div>
  );
}