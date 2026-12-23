import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { CITIES, CITY_CODE_SET } from '@/config/cities';
import { CITY_GUIDES } from '@/lib/data/city-guides';
import { getSpotsByCityCode } from '@/lib/data/mock';
import { getCityColor } from '@/config/city';
import { CoverImage } from '@/components/guides/CoverImage';
import { SpotCard } from '@/components/guides/SpotCard';

interface Props {
  params: { code: string };
}

export function generateMetadata({ params }: Props): Metadata {
  const code = (params.code ?? '').toLowerCase();
  const city = CITIES.find((c) => c.code === code);
  return { title: city ? `${city.name_en} Travel Guide` : 'City Guide' };
}

export default function CityGuidePage({ params }: Props) {
  const code = (params.code ?? '').toLowerCase();
  if (!CITY_CODE_SET.has(code)) notFound();

  const city = CITIES.find((c) => c.code === code)!;
  const guide = CITY_GUIDES[code];
  const spots = getSpotsByCityCode(code);
  const color = getCityColor(code);

  return (
    <div>
      {/* Hero */}
      <div className="relative h-72 sm:h-96">
        <CoverImage src={city.cover_url} alt={city.name_en} className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-8 text-white">
            <span
              className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${color.bg} ${color.text} backdrop-blur-sm mb-3`}
            >
              {city.name_zh}
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold mb-2">{city.name_en}</h1>
            <p className="text-white/85 text-sm sm:text-base">{city.tagline}</p>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-brand-muted mb-8" aria-label="Breadcrumb">
          <Link href="/guides" className="hover:text-brand-primary">
            Guides
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/guides/cities" className="hover:text-brand-primary">
            Cities
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-brand-ink font-medium">{city.name_en}</span>
        </nav>

        {/* Intro + best season */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
          <div className="lg:col-span-2">
            <h2 className="text-xl font-bold text-brand-ink mb-3">About {city.name_en}</h2>
            <p className="text-brand-ink/80 leading-relaxed">{guide.intro}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-brand-surface p-6">
            <h3 className="text-sm font-semibold text-brand-ink mb-2 flex items-center gap-2">
              <span aria-hidden="true">📅</span> Best time to visit
            </h3>
            <p className="text-sm text-brand-muted leading-relaxed">{guide.best_season}</p>
          </div>
        </div>

        {/* Highlights + Tips */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-14">
          <div>
            <h2 className="text-xl font-bold text-brand-ink mb-4">Must-see &amp; must-do</h2>
            <ul className="space-y-3">
              {guide.highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <span className="text-brand-primary mt-0.5" aria-hidden="true">
                    ✓
                  </span>
                  <span className="text-sm text-brand-ink">{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-xl font-bold text-brand-ink mb-4">Practical tips</h2>
            <ul className="space-y-3">
              {guide.tips.map((tip) => (
                <li
                  key={tip}
                  className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4"
                >
                  <span className="text-amber-600 mt-0.5" aria-hidden="true">
                    💡
                  </span>
                  <span className="text-sm text-brand-ink">{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Spots */}
        <section>
          <h2 className="text-2xl font-bold text-brand-ink mb-6">
            Top attractions in {city.name_en}
          </h2>
          {spots.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-brand-surface p-10 text-center">
              <div className="text-4xl mb-3" aria-hidden="true">
                📍
              </div>
              <p className="text-brand-muted">Attractions for this city are coming soon.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
              {spots.map((spot) => (
                <SpotCard key={spot.spot_id} spot={spot} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
