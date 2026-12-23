'use client';

import Image from 'next/image';
import { useState } from 'react';

export interface CoverImageProps {
  src: string;
  alt: string;
  sizes?: string;
  className?: string;
  fallbackEmoji?: string;
}

/**
 * Client-side image with a graceful onError fallback (gray placeholder),
 * matching the homepage card pattern. Used inside Server Components via a
 * client leaf — the rest of the page stays a Server Component.
 */
export function CoverImage({
  src,
  alt,
  sizes,
  className,
  fallbackEmoji = '🖼',
}: CoverImageProps) {
  const [error, setError] = useState(false);

  if (error || !src) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-slate-200 to-slate-300 text-slate-400 ${
          className ?? ''
        }`}
      >
        <span className="text-4xl" aria-hidden="true">
          {fallbackEmoji}
        </span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      // Remote third-party covers (Pexels / Unsplash) are served directly by
      // the browser instead of going through Next's server-side image
      // optimizer. Rationale: the optimizer re-fetches the remote URL on the
      // server, and some hosts are unreachable from the server's network —
      // that produced a 10s connect timeout and a 500 before this.
      // `unoptimized` lets each client load the image it can actually reach,
      // and onError still degrades gracefully to a placeholder.
      unoptimized
      sizes={sizes ?? '(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw'}
      className={className}
      onError={() => setError(true)}
    />
  );
}
