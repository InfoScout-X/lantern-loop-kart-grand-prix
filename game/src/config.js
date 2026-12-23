// Lantern Loop Grand Prix — shared constants, racers and item definitions.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 178;
export const WORLD = { w: 2480, h: 1660 };

export const RACERS = [
  { name: 'YOU', driver: 'Pip', body: '#f97316', trim: '#fff7ed', helmet: '#2563eb' },
  { name: 'MOSS', driver: 'Moss', body: '#22c55e', trim: '#052e16', helmet: '#fef08a' },
  { name: 'BERRY', driver: 'Berry', body: '#db2777', trim: '#fff1f2', helmet: '#111827' },
  { name: 'SKY', driver: 'Sky', body: '#38bdf8', trim: '#082f49', helmet: '#f97316' },
  { name: 'PLUM', driver: 'Plum', body: '#8b5cf6', trim: '#f5f3ff', helmet: '#facc15' },
  { name: 'SAND', driver: 'Sand', body: '#eab308', trim: '#422006', helmet: '#dc2626' },
  { name: 'TEAL', driver: 'Teal', body: '#14b8a6', trim: '#042f2e', helmet: '#ffffff' },
  { name: 'ROSE', driver: 'Rose', body: '#ef4444', trim: '#fff7ed', helmet: '#1e3a8a' },
];

export const ITEMS = {
  pepper: { label: 'PEPPER BOOST', short: 'PEPPER', color: '#dc2626', hint: 'Space: fiery speed' },
  shield: { label: 'BUBBLE SHIELD', short: 'BUBBLE', color: '#38bdf8', hint: 'Space: block one hit' },
  slick: { label: 'SOAP SLICK', short: 'SOAP', color: '#a5f3fc', hint: 'Space: drop behind you' },
  plane: { label: 'PAPER PLANE', short: 'PLANE', color: '#f8fafc', hint: 'Space: chase the kart ahead' },
};

export const DIFFICULTIES = [
  { id: 'chill', label: 'CHILL', aiSpeed: 0.9, note: 'learn the racing line' },
  { id: 'spicy', label: 'SPICY', aiSpeed: 0.985, note: 'a fair fight' },
  { id: 'blaze', label: 'BLAZE', aiSpeed: 1.045, note: 'bring a pepper' },
];

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function fmtTime(sec) {
  if (!Number.isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
export function ordinal(n) {
  return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
}
// Deterministic RNG so races, self-tests and screenshots are reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
