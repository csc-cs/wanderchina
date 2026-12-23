import type { Metadata } from 'next';
import { CITIES } from '@/config/cities';
import { CityCard } from '@/components/guides/CityCard';

export const metadata: Metadata = {
  title: 'All Cities',
  description: 'Browse every destination covered by WanderChina guides.',
};

export default function CitiesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <section className="mb-10">
        <h1 className="text-3xl sm:text-4xl font-bold text-brand-ink mb-3">All cities</h1>
        <p className="text-brand-muted">
          {CITIES.length} destinations — from imperial capitals to tropical islands.
        </p>
      </section>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
        {CITIES.map((city) => (
          <CityCard key={city.code} city={city} />
        ))}
      </div>
    </div>
  );
}
