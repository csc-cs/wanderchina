import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getSpotById } from '@/lib/data/mock';
import { getCityColor } from '@/config/city';
import { CoverImage } from '@/components/guides/CoverImage';

interface Props {
  params: { spotId: string };
}

export function generateMetadata({ params }: Props): Metadata {
  const id = Number(params.spotId);
  const spot = Number.isFinite(id) ? getSpotById(id) : undefined;
  return { title: spot ? `${spot.name_en}` : 'Attraction' };
}

export default function SpotDetailPage({ params }: Props) {
  const id = Number(params.spotId);
  const spot = Number.isFinite(id) ? getSpotById(id) : undefined;
  if (!spot) notFound();

  const color = getCityColor(spot.city_code);

  return (
    <div>
      {/* Hero */}
      <div className="relative h-72 sm:h-96">
        <CoverImage src={spot.cover_url} alt={spot.name_en} className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-8 text-white">
            <Link
              href={`/guides/${spot.city_code}`}
              className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${color.bg} ${color.text} backdrop-blur-sm mb-3 hover:opacity-90`}
            >
              {spot.city_name_en}
            </Link>
            <h1 className="text-3xl sm:text-5xl font-bold mb-2">{spot.name_en}</h1>
            {spot.name_zh && <p className="text-white/85 text-sm sm:text-base">{spot.name_zh}</p>}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-brand-muted mb-8" aria-label="Breadcrumb">
          <Link href="/guides" className="hover:text-brand-primary">
            Guides
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={`/guides/${spot.city_code}`} className="hover:text-brand-primary">
            {spot.city_name_en}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-brand-ink font-medium">{spot.name_en}</span>
        </nav>

        {/* Quick facts */}
        <div className="flex flex-wrap items-center gap-3 mb-8 text-sm">
          {spot.rating != null && (
            <span className="flex items-center gap-1 rounded-full bg-brand-surface border border-slate-200 px-3 py-1.5">
              <span className="text-brand-accent" aria-hidden="true">
                ★
              </span>
              <span className="font-semibold text-brand-ink">{spot.rating.toFixed(1)}</span>
              {spot.review_count != null && (
                <span className="text-brand-muted">({spot.review_count.toLocaleString()})</span>
              )}
            </span>
          )}
          {spot.ticket_price && (
            <span className="rounded-full bg-brand-surface border border-slate-200 px-3 py-1.5 text-brand-ink">
              <span aria-hidden="true">🎟 </span>
              {spot.ticket_price}
            </span>
          )}
          {spot.recommended_duration && (
            <span className="rounded-full bg-brand-surface border border-slate-200 px-3 py-1.5 text-brand-ink">
              <span aria-hidden="true">⏱ </span>
              {spot.recommended_duration}
            </span>
          )}
        </div>

        {/* Highlight */}
        {spot.highlight && (
          <div className="mb-8 rounded-2xl bg-brand-surface border border-slate-200 p-6">
            <h2 className="text-sm font-semibold text-brand-muted uppercase tracking-wide mb-2">
              Why go
            </h2>
            <p className="text-lg font-medium text-brand-ink">{spot.highlight}</p>
          </div>
        )}

        {/* Best season + tip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
          {spot.best_season && (
            <div className="rounded-2xl border border-slate-200 p-6">
              <h2 className="text-sm font-semibold text-brand-ink mb-2 flex items-center gap-2">
                <span aria-hidden="true">📅</span> Best season
              </h2>
              <p className="text-sm text-brand-muted leading-relaxed">{spot.best_season}</p>
            </div>
          )}
          {spot.tip && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
              <h2 className="text-sm font-semibold text-brand-ink mb-2 flex items-center gap-2">
                <span aria-hidden="true">💡</span> Local tip
              </h2>
              <p className="text-sm text-brand-ink leading-relaxed">{spot.tip}</p>
            </div>
          )}
        </div>

        {/* Back */}
        <Link
          href={`/guides/${spot.city_code}`}
          className="inline-flex items-center gap-2 rounded-full bg-brand-primary text-white px-5 py-2.5 text-sm font-medium hover:bg-indigo-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
        >
          <span aria-hidden="true">←</span>
          <span>Back to {spot.city_name_en}</span>
        </Link>
      </div>
    </div>
  );
}
