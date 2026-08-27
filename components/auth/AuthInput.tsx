'use client';

import { useId } from 'react';

export interface AuthInputProps {
  id?: string;
  label: string;
  type?: 'email' | 'password' | 'text';
  value: string;
  onChange: (next: string) => void;
  autoComplete?: string;
  inputMode?: 'email' | 'numeric' | 'text';
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  maxLength?: number;
  pattern?: string;
  /** Optional hint text rendered below the input (e.g. "8–64 chars, must include uppercase"). */
  hint?: string;
  /** Optional field-level error (overrides hint and toggles aria-invalid). */
  error?: string | null;
  /** Set true for the 6-digit verification code input (tracking + font + autoFocus). */
  isCode?: boolean;
  /** Optional className appended to the wrapper div. */
  className?: string;
}

const BASE_INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:border-brand-primary disabled:bg-slate-50 disabled:cursor-not-allowed';

export function AuthInput({
  id: idProp,
  label,
  type = 'text',
  value,
  onChange,
  autoComplete,
  inputMode,
  required = false,
  disabled = false,
  placeholder,
  maxLength,
  pattern,
  hint,
  error,
  isCode = false,
  className,
}: AuthInputProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  const inputClasses = [
    BASE_INPUT_CLASS,
    isCode ? 'tracking-widest text-center font-mono' : '',
    error ? 'border-rose-400 focus-visible:ring-rose-500 focus-visible:border-rose-500' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-brand-ink mb-1.5">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        inputMode={inputMode}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        maxLength={maxLength}
        pattern={pattern}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        autoFocus={isCode ? true : undefined}
        className={inputClasses}
      />
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-brand-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1.5 text-xs text-rose-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}