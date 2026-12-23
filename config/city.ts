// City color palette (overseas-user friendly, not red/gold)
export type CityColor = {
  bg: string;
  text: string;
  accent: string;
};

export const CITY_COLOR_MAP: Record<string, CityColor> = {
  beijing:    { bg: 'bg-rose-100',    text: 'text-rose-700',    accent: '#BE123C' },
  shanghai:   { bg: 'bg-indigo-100',  text: 'text-indigo-700',  accent: '#4F46E5' },
  xian:       { bg: 'bg-amber-100',   text: 'text-amber-700',   accent: '#B45309' },
  chengdu:    { bg: 'bg-emerald-100', text: 'text-emerald-700', accent: '#047857' },
  hangzhou:   { bg: 'bg-teal-100',    text: 'text-teal-700',    accent: '#0F766E' },
  guilin:     { bg: 'bg-sky-100',     text: 'text-sky-700',     accent: '#0369A1' },
  lijiang:    { bg: 'bg-violet-100',  text: 'text-violet-700',  accent: '#6D28D9' },
  sanya:      { bg: 'bg-orange-100',  text: 'text-orange-700',  accent: '#C2410C' },
  chongqing:    { bg: 'bg-red-100',     text: 'text-red-700',     accent: '#B91C1C' },
  nanjing:      { bg: 'bg-purple-100',  text: 'text-purple-700',  accent: '#7C3AED' },
  suzhou:       { bg: 'bg-lime-100',    text: 'text-lime-700',    accent: '#4D7C0F' },
  xiamen:       { bg: 'bg-cyan-100',    text: 'text-cyan-700',    accent: '#0E7490' },
  qingdao:      { bg: 'bg-blue-100',    text: 'text-blue-700',    accent: '#1D4ED8' },
  zhangjiajie:  { bg: 'bg-green-100',   text: 'text-green-700',   accent: '#15803D' },
  dali:         { bg: 'bg-fuchsia-100', text: 'text-fuchsia-700', accent: '#A21CAF' },
  guangzhou:      { bg: 'bg-pink-100',     text: 'text-pink-700',     accent: '#BE185D' },
  shenzhen:       { bg: 'bg-gray-100',     text: 'text-gray-700',     accent: '#374151' },
  wuhan:          { bg: 'bg-yellow-100',   text: 'text-yellow-700',   accent: '#A16207' },
  changsha:       { bg: 'bg-neutral-100',  text: 'text-neutral-700',  accent: '#404040' },
  kunming:        { bg: 'bg-green-100',    text: 'text-green-700',    accent: '#15803D' },
  lhasa:          { bg: 'bg-stone-100',    text: 'text-stone-700',    accent: '#57534E' },
  harbin:         { bg: 'bg-cyan-100',     text: 'text-cyan-700',     accent: '#0E7490' },
  dalian:         { bg: 'bg-blue-100',     text: 'text-blue-700',     accent: '#1D4ED8' },
  huangshan:      { bg: 'bg-emerald-100',  text: 'text-emerald-700',  accent: '#047857' },
  luoyang:        { bg: 'bg-amber-100',    text: 'text-amber-700',    accent: '#B45309' },
  dunhuang:       { bg: 'bg-orange-100',   text: 'text-orange-700',   accent: '#C2410C' },
  guiyang:        { bg: 'bg-teal-100',     text: 'text-teal-700',     accent: '#0F766E' },
  xishuangbanna:  { bg: 'bg-lime-100',     text: 'text-lime-700',     accent: '#4D7C0F' },
  shangrila:      { bg: 'bg-violet-100',   text: 'text-violet-700',   accent: '#6D28D9' },
  beihai:         { bg: 'bg-sky-100',      text: 'text-sky-700',      accent: '#0369A1' },
};

// Default fallback for unknown city_code
export const FALLBACK_CITY_COLOR: CityColor = {
  bg: 'bg-slate-100',
  text: 'text-slate-700',
  accent: '#475569',
};

export function getCityColor(cityCode: string): CityColor {
  return CITY_COLOR_MAP[cityCode.toLowerCase()] ?? FALLBACK_CITY_COLOR;
}