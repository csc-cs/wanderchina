// scripts/check-data-consistency.mjs
// ────────────────────────────────────────────────────────────────────────────
// Data-consistency regression check for the /guides travel data
// (openspec change: 2026-12-23-travel-guides-pages).
//
// Guards against the class of bug where the three data modules drift apart:
//   1. config/cities.ts        → CITIES / CITY_CODE_SET
//   2. lib/data/city-guides.ts → CITY_GUIDES
//   3. lib/data/mock.ts        → SPOTS (via getAllSpots / getSpotsByCityCode / getSpotById)
//
// Assertions (mirrors tasks.md §10):
//   • CITY_GUIDES key set === CITY_CODE_SET  (bidirectional, no omissions)
//   • CITY_CODE_SET.size === 30
//   • all 30 cities have non-empty intro / best_season / highlights / tips
//   • all spots have non-empty highlight / best_season / tip
//   • no picsum.photos URLs in any rendered cover
//   Plus referential integrity + id uniqueness + query round-trips.
//
// Uses jiti (already in node_modules) to load TS source, with the `@/` path
// alias resolved — same pattern as scripts/check-query-keys.mjs.
// ────────────────────────────────────────────────────────────────────────────

import jitiFactory from 'jiti';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

const jiti = jitiFactory(import.meta.url, {
  interopDefault: true,
  esmResolve: true,
  // Resolve `@/...` to <projectRoot>/... (tsconfig paths).
  alias: { '@': projectRoot },
});

const { CITIES, CITY_CODE_SET } = jiti(path.join(projectRoot, 'config/cities.ts'));
const { CITY_GUIDES } = jiti(path.join(projectRoot, 'lib/data/city-guides.ts'));
const { getAllSpots, getSpotById, getSpotsByCityCode } = jiti(
  path.join(projectRoot, 'lib/data/mock.ts'),
);

// ── tiny test harness ───────────────────────────────────────────────────────
let failures = 0;
let notes = 0;

function check(label, ok, detail) {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? ` — ${detail}` : ''}`);
}
function note(label, detail) {
  notes++;
  console.log(`NOTE  ${label}${detail ? ` — ${detail}` : ''}`);
}

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const isNonEmptyArray = (v) => Array.isArray(v) && v.length > 0;

// ── 1. City count ───────────────────────────────────────────────────────────
check('CITIES.length === 30', CITIES.length === 30, `got ${CITIES.length}`);
check('CITY_CODE_SET.size === 30', CITY_CODE_SET.size === 30, `got ${CITY_CODE_SET.size}`);
check('CITY_GUIDES has 30 keys', Object.keys(CITY_GUIDES).length === 30, `got ${Object.keys(CITY_GUIDES).length}`);

// ── 2. Bidirectional key-set equality ──────────────────────────────────────
const guideKeys = new Set(Object.keys(CITY_GUIDES));

const guidesMissingFromCities = [...guideKeys].filter((k) => !CITY_CODE_SET.has(k));
const citiesMissingFromGuides = [...CITY_CODE_SET].filter((k) => !guideKeys.has(k));

check(
  'every CITY_GUIDES key is a valid city code',
  guidesMissingFromCities.length === 0,
  `unknown: ${guidesMissingFromCities.join(', ')}`,
);
check(
  'every city code has a CITY_GUIDES entry',
  citiesMissingFromGuides.length === 0,
  `missing: ${citiesMissingFromGuides.join(', ')}`,
);

// ── 3. Per-city content completeness ───────────────────────────────────────
const brokenCities = [];
for (const [code, guide] of Object.entries(CITY_GUIDES)) {
  const problems = [];
  if (!isNonEmptyString(guide?.intro)) problems.push('intro');
  if (!isNonEmptyString(guide?.best_season)) problems.push('best_season');
  if (!isNonEmptyArray(guide?.highlights)) problems.push('highlights');
  else if (guide.highlights.some((h) => !isNonEmptyString(h))) problems.push('highlights(empty entry)');
  if (!isNonEmptyArray(guide?.tips)) problems.push('tips');
  else if (guide.tips.some((t) => !isNonEmptyString(t))) problems.push('tips(empty entry)');
  if (problems.length) brokenCities.push(`${code}: ${problems.join(',')}`);
}
check('all 30 cities have non-empty intro/best_season/highlights/tips', brokenCities.length === 0, brokenCities.join(' | '));

// ── 4. Spots: completeness + referential integrity ─────────────────────────
const spots = getAllSpots();
check('spot count >= 90', spots.length >= 90, `got ${spots.length}`);

const seenIds = new Set();
const dupIds = [];
const brokenSpots = [];
const orphanSpots = [];

for (const s of spots) {
  if (seenIds.has(s.spot_id)) dupIds.push(s.spot_id);
  seenIds.add(s.spot_id);

  const problems = [];
  if (!isNonEmptyString(s.name_en)) problems.push('name_en');
  if (!isNonEmptyString(s.name_zh)) problems.push('name_zh');
  if (!isNonEmptyString(s.cover_url)) problems.push('cover_url');
  if (!isNonEmptyString(s.city_code)) problems.push('city_code');
  if (!isNonEmptyString(s.highlight)) problems.push('highlight');
  if (!isNonEmptyString(s.best_season)) problems.push('best_season');
  if (!isNonEmptyString(s.tip)) problems.push('tip');
  if (problems.length) brokenSpots.push(`#${s.spot_id}: ${problems.join(',')}`);

  if (!CITY_CODE_SET.has(s.city_code)) orphanSpots.push(`#${s.spot_id} → ${s.city_code}`);
}

check('spot ids are unique', dupIds.length === 0, `duplicates: ${dupIds.join(', ')}`);
check(
  'all spots have non-empty highlight/best_season/tip (+core fields)',
  brokenSpots.length === 0,
  brokenSpots.slice(0, 5).join(' | ') + (brokenSpots.length > 5 ? ` … +${brokenSpots.length - 5}` : ''),
);
check('every spot references a known city code', orphanSpots.length === 0, orphanSpots.slice(0, 5).join(' | '));

// ── 5. No picsum.photos placeholders in rendered covers ────────────────────
const picsumCovers = [];
for (const c of CITIES) if (/picsum\.photos/i.test(c.cover_url)) picsumCovers.push(`city:${c.code}`);
for (const s of spots) if (/picsum\.photos/i.test(s.cover_url)) picsumCovers.push(`spot:${s.spot_id}`);
check('no picsum.photos in any cover_url', picsumCovers.length === 0, picsumCovers.slice(0, 5).join(' | '));

// ── 6. Query helpers round-trip ────────────────────────────────────────────
check('getSpotById(1) resolves', getSpotById(1)?.spot_id === 1);
check('getSpotById(999999) is undefined', getSpotById(999999) === undefined);
check(
  'getAllSpots is sorted by view_count desc',
  spots.every((s, i, a) => i === 0 || a[i - 1].view_count >= s.view_count),
);

// getSpotsByCityCode: correctness (all belong to the city) + empty-city safety.
let cityQueryOk = true;
for (const code of CITY_CODE_SET) {
  const list = getSpotsByCityCode(code);
  if (!Array.isArray(list) || list.some((s) => s.city_code !== code)) {
    cityQueryOk = false;
    break;
  }
  if (list.length === 0) note(`city '${code}' has no spots (allowed; renders empty state)`);
}
check('getSpotsByCityCode returns only matching-city spots for every city', cityQueryOk);

// ── summary ────────────────────────────────────────────────────────────────
console.log('');
if (failures === 0) {
  console.log(`All data-consistency checks passed (${notes} note(s)).`);
  process.exit(0);
} else {
  console.log(`${failures} data-consistency check(s) FAILED.`);
  process.exit(1);
}
