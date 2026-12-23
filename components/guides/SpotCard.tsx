import Link from 'next/link';
import { CoverImage } from './CoverImage';
import { getCityColor } from '@/config/city';
import type { HotSpotItem } from '@/types/homepage';

/** A 3:4 spot card linking to /guides/spot/{id}. Server Component. */
export function SpotCard({ spot }: { spot: HotSpotItem }) {
  const color = getCityColor(spot.city_code);

  return (
    <Link
      href={`/guides/spot/${spot.spot_id}`}
      className="group relative block aspect-[3/4] overflow-hidden rounded-2xl shadow-md hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2"
    >
      <CoverImage
        src={spot.cover_url}
        alt={spot.name_en}
        sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
        className="object-cover group-hover:scale-110 transition-transform duration-500"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <div className="absolute top-3 left-3">
        <span
          className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${color.bg} ${color.text} backdrop-blur-sm`}
        >
          {spot.city_name_en}
        </span>
      </div>
      <div className="absolute bottom-0 left-0 right-0 p-4 text-white">
        <h3 className="font-bold mb-1 line-clamp-1 text-base">{spot.name_en}</h3>
        <div className="flex items-center gap-2 text-xs text-white/80">
          {spot.rating != null && (
            <span className="flex items-center gap-1">
              <span className="text-brand-accent" aria-hidden="true">
                ★
              </span>
              <span className="font-semibold">{spot.rating.toFixed(1)}</span>
            </span>
          )}
          {spot.recommended_duration && (
            <>
              <span className="text-white/50">·</span>
              <span>{spot.recommended_duration}</span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}
