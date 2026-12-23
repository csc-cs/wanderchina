import Link from 'next/link';
import type { Metadata } from 'next';
import { CITIES } from '@/config/cities';
import { getAllSpots } from '@/lib/data/mock';
import { CityCard } from '@/components/guides/CityCard';
import { SpotCard } from '@/components/guides/SpotCard';

export const metadata: Metadata = {
  title: 'Travel Guides',
  description: 'English city guides and top attractions across China.',
};

export default function GuidesPage() {
  const featuredCities = CITIES.slice(0, 8);
  const topSpots = getAllSpots().slice(0, 12);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      {/* Hero */}
      <section className="mb-12">
        <h1 className="text-3xl sm:text-4xl font-bold text-brand-ink mb-3">
          Travel Guides
        </h1>
        <p className="text-brand-muted max-w-2xl">
          Explore {CITIES.length} destinations and their top attractions — in-depth English
          guides written for overseas travelers.
        </p>
      </section>

      {/* Featured cities */}
      <section className="mb-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-brand-ink mb-1">Explore by city</h2>
            <p className="text-brand-muted">Start with a traveler favorite.</p>
          </div>
          <Link
            href="/guides/cities"
            className="inline-flex items-center gap-1 text-sm font-medium text-brand-primary hover:gap-2 transition-all"
          >
            <span>View all cities</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
          {featuredCities.map((city) => (
            <CityCard key={city.code} city={city} />
          ))}
        </div>
      </section>

      {/* Popular spots */}
      <section>
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-brand-ink mb-1">Popular attractions</h2>
            <p className="text-brand-muted">Ranked by traveler views.</p>
          </div>
          <Link
            href="/guides/cities"
            className="inline-flex items-center gap-1 text-sm font-medium text-brand-primary hover:gap-2 transition-all"
          >
            <span>Browse by city</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
          {topSpots.map((spot) => (
            <SpotCard key={spot.spot_id} spot={spot} />
          ))}
        </div>
      </section>
    </div>
  );
}
