'use client';

import { Check } from 'lucide-react';

export interface AuthStepIndicatorProps {
  /** 1-indexed current step (1, 2, …). */
  currentStep: number;
  /** Step labels — must have at least 2 entries. */
  labels: readonly string[];
}

export function AuthStepIndicator({ currentStep, labels }: AuthStepIndicatorProps) {
  if (labels.length < 2) {
    throw new Error('AuthStepIndicator requires at least 2 step labels');
  }

  return (
    <ol
      className="mb-6 flex items-center justify-center gap-3 max-w-xs mx-auto"
      aria-label="Registration progress"
    >
      {labels.map((label, idx) => {
        const stepNumber = idx + 1;
        const isCompleted = stepNumber < currentStep;
        const isCurrent = stepNumber === currentStep;

        const circleClasses = [
          'flex items-center justify-center min-h-[28px] min-w-[28px] h-7 w-7 rounded-full border-2 text-xs font-bold transition-colors',
          isCompleted
            ? 'bg-emerald-500 border-emerald-500 text-white'
            : isCurrent
              ? 'bg-brand-accent border-brand-accent text-white'
              : 'bg-white border-slate-300 text-brand-muted',
        ].join(' ');

        const lineClasses = [
          'h-0.5 flex-1 transition-colors',
          isCompleted || isCurrent ? 'bg-brand-accent' : 'bg-slate-200',
        ].join(' ');

        return (
          <li key={label} className="flex items-center gap-3" aria-current={isCurrent ? 'step' : undefined}>
            <span
              className={circleClasses}
              aria-label={`Step ${stepNumber}${isCompleted ? ' (completed)' : isCurrent ? ' (current)' : ''}`}
            >
              {isCompleted ? <Check size={14} aria-hidden="true" /> : stepNumber}
            </span>
            <span
              className={`text-xs font-medium hidden sm:inline ${
                isCurrent ? 'text-brand-ink' : 'text-brand-muted'
              }`}
            >
              {label}
            </span>
            {idx < labels.length - 1 && <span className={lineClasses} aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}