import Link from 'next/link';
import { CoverImage } from './CoverImage';
import { getCityColor } from '@/config/city';
import type { CityConfig } from '@/config/cities';

/** A square city card linking to /guides/{code}. Server Component. */
export function CityCard({ city }: { city: CityConfig }) {
  const color = getCityColor(city.code);

  return (
    <Link
      href={`/guides/${city.code}`}
      aria-label={`Explore ${city.name_en}`}
      className="group relative block aspect-square overflow-hidden rounded-2xl shadow-md hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
    >
      <CoverImage
        src={city.cover_url}
        alt={city.name_en}
        sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
        className="object-cover group-hover:scale-110 transition-transform duration-500"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
      <div className="absolute top-3 left-3">
        <span
          className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${color.bg} ${color.text} backdrop-blur-sm`}
        >
          {city.name_zh}
        </span>
      </div>
      <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
        <h3 className="text-xl font-bold mb-1">{city.name_en}</h3>
        <p className="text-xs text-white/80 line-clamp-1">{city.tagline}</p>
      </div>
    </Link>
  );
}
