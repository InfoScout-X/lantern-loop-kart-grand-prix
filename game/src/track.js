// The Lantern Loop circuit: a closed Catmull-Rom centreline, sampled once.
// Everything (physics, AI, minimap, rendering) reads these samples, so the
// racing line, lap counting and the picture can never disagree.
import { TRACK_WIDTH } from './config.js';

// Control points, clockwise from the start straight (bottom). The tight
// lantern hairpin at top-right and the S-bend at top-centre reward drifting;
// a dirt shortcut (below) cuts the S-bend for drivers who dare.
const CONTROL = [
  [620, 1330], [1180, 1330], [1740, 1290], [2110, 1090], [2190, 720],
  [1960, 430], [1560, 320], [1240, 560], [920, 660], [660, 430],
  [430, 330], [270, 610], [320, 1010], [450, 1240],
];
export const SAMPLE_COUNT = 840;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export const TRACK = (() => {
  let pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const f = (i / SAMPLE_COUNT) * n;
    const seg = Math.floor(f) % n, t = f - Math.floor(f);
    const [x, y] = catmull(CONTROL[(seg + n - 1) % n], CONTROL[seg], CONTROL[(seg + 1) % n], CONTROL[(seg + 2) % n], t);
    pts.push({ x, y, tx: 1, ty: 0, nx: 0, ny: 1, curve: 0 });
  }
  // Rotate so sample 0 (the finish line) sits on the long bottom straight,
  // with the whole starting grid on tarmac behind it.
  pts = pts.slice(60).concat(pts.slice(0, 60));
  let length = 0;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const a = pts[i], b = pts[(i + 1) % SAMPLE_COUNT], c = pts[(i + SAMPLE_COUNT - 1) % SAMPLE_COUNT];
    let dx = b.x - c.x, dy = b.y - c.y;
    const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    a.tx = dx; a.ty = dy; a.nx = -dy; a.ny = dx;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const a = pts[i], b = pts[(i + 26) % SAMPLE_COUNT];
    a.curve = Math.abs(Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty));
  }
  return { pts, length, width: TRACK_WIDTH };
})();

export function sampleAt(index) {
  const n = SAMPLE_COUNT;
  return TRACK.pts[((Math.round(index) % n) + n) % n];
}
export function pointAt(index, lateral = 0) {
  const p = sampleAt(index);
  return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, angle: Math.atan2(p.ty, p.tx) };
}
// Nearest centreline sample + signed lateral offset for a world position.
export function locate(x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const p = TRACK.pts[i];
    const dx = x - p.x, dy = y - p.y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = TRACK.pts[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: best, lateral, dist: Math.sqrt(bestD) };
}

// Dirt shortcut cutting the S-bend: a quad from the entry bend to the exit.
// Slower surface, shorter road — worth about a second if you hold the line.
export const SHORTCUT = [[1400, 415], [760, 425], [710, 535], [1300, 535]];
export function inShortcut(x, y) {
  let inside = false;
  for (let i = 0, j = SHORTCUT.length - 1; i < SHORTCUT.length; j = i++) {
    const [xi, yi] = SHORTCUT[i], [xj, yj] = SHORTCUT[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Item crate rows: just past the start (visible from the grid), then two
// more rows where comebacks are made. Five crates across the road each.
export const CRATE_ROWS = [0.055, 0.27, 0.55, 0.86];
export function crateSpots() {
  const spots = [];
  for (const frac of CRATE_ROWS) {
    const idx = Math.floor(frac * SAMPLE_COUNT);
    for (const lat of [-64, -32, 0, 32, 64]) {
      const p = pointAt(idx, lat);
      spots.push({ x: p.x, y: p.y, index: idx, lateral: lat, taken: 0 });
    }
  }
  return spots;
}
// Starting grid: two columns behind the finish line, player in 4th slot.
export function gridSlot(slot) {
  const row = Math.floor(slot / 2), col = slot % 2;
  const index = SAMPLE_COUNT - 12 - row * 17;
  return { ...pointAt(index, col === 0 ? -42 : 42), index };
}
// Decorative lanterns / trees, fixed spots away from the road.
export const LANTERNS = [
  [620, 1120], [1180, 1130], [1740, 1080], [1980, 880], [1980, 560],
  [1700, 500], [1400, 430], [1050, 470], [760, 560], [520, 520],
  [480, 820], [560, 1080], [1500, 760], [1050, 920], [700, 900],
];
export const TREES = [
  [180, 220], [900, 180], [1500, 150], [2250, 300], [2320, 900],
  [2050, 1450], [1300, 1500], [420, 1520], [150, 1250], [1050, 760],
  [1500, 950], [760, 1080], [1900, 760], [350, 820], [2200, 1250],
];
export const POND = { x: 1240, y: 1010, rx: 300, ry: 150 };
