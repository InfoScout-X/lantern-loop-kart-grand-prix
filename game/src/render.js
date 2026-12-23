// Canvas rendering: lantern-lit park circuit, chunky toy karts, item crates,
// HUD with lap/position counters, minimap, menus and results. All drawn
// shapes — no images, no fonts to load, readable at thumbnail size.
import { VIEW_W, VIEW_H, TOTAL_LAPS, ITEMS, DIFFICULTIES, clamp, fmtTime, ordinal } from './config.js';
import { TRACK, SAMPLE_COUNT, sampleAt, SHORTCUT, LANTERNS, TREES, POND } from './track.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BUTTONS = {
  start: { x: 490, y: 520, w: 300, h: 64, label: 'START RACE' },
  again: { x: 490, y: 586, w: 300, h: 56, label: 'RACE AGAIN' },
  diff: DIFFICULTIES.map((d, i) => ({ x: 340 + i * 205, y: 438, w: 190, h: 58, label: d.label, note: d.note })),
  item: { x: 1086, y: 548, w: 164, h: 142 },
  pause: { x: 1212, y: 16, w: 52, h: 52 },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(12,26,18,0.82)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 18); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 18); ctx.strokeStyle = 'rgba(255,247,237,0.5)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#fff7ed', align = 'left', weight = 800) {
  ctx.font = weight + ' ' + size + 'px ' + FONT;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

function drawGround(ctx, cam, t) {
  ctx.fillStyle = '#2e7d46'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Mown stripes in world space.
  ctx.save(); ctx.translate(VIEW_W / 2, VIEW_H / 2); ctx.scale(cam.scale, cam.scale); ctx.translate(-cam.x, -cam.y);
  const x0 = cam.x - VIEW_W / cam.scale / 2 - 80, x1 = cam.x + VIEW_W / cam.scale / 2 + 80;
  const y0 = cam.y - VIEW_H / cam.scale / 2 - 80, y1 = cam.y + VIEW_H / cam.scale / 2 + 80;
  ctx.fillStyle = '#359653';
  for (let x = Math.floor(x0 / 180) * 180; x < x1; x += 360) ctx.fillRect(x, y0, 180, y1 - y0);
  // Pond with a sandy rim.
  ctx.fillStyle = '#e7d8a8'; ctx.beginPath(); ctx.ellipse(POND.x, POND.y, POND.rx + 22, POND.ry + 18, -0.15, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#3aa7c9'; ctx.beginPath(); ctx.ellipse(POND.x, POND.y, POND.rx, POND.ry, -0.15, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(POND.x - 60 + i * 70, POND.y - 26 + i * 30, 90 - i * 16, 24, -0.15, 0.3, 2.4); ctx.stroke();
  }
  // Dirt shortcut.
  ctx.beginPath();
  SHORTCUT.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  ctx.closePath(); ctx.fillStyle = '#b98a52'; ctx.fill();
  ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 7; ctx.setLineDash([22, 16]); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, 'SHORTCUT', 835, 452, 26, 'rgba(69,42,16,0.75)', 'center', 900);
  ctx.restore();
  void t;
}

function ribbon(ctx, width, style, dash = null) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLE_COUNT; i += 4) {
    const p = sampleAt(i);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.stroke(); ctx.setLineDash([]);
}

function drawTrack(ctx, cam) {
  ctx.save(); ctx.translate(VIEW_W / 2, VIEW_H / 2); ctx.scale(cam.scale, cam.scale); ctx.translate(-cam.x, -cam.y);
  ribbon(ctx, TRACK.width + 34, 'rgba(0,0,0,0.25)');
  ribbon(ctx, TRACK.width + 22, '#f3ead2');            // pale kerb apron
  ribbon(ctx, TRACK.width + 10, '#c2410c');            // burnt-orange edge
  ribbon(ctx, TRACK.width, '#3d4756');                 // asphalt
  ribbon(ctx, TRACK.width - 14, '#46536a');
  ribbon(ctx, 7, 'rgba(255,247,237,0.75)', [46, 54]);  // centre dashes
  // Start / finish checker band + grid slots.
  const s = sampleAt(0);
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.ty, s.tx));
  const cols = 8, cell = TRACK.width / cols;
  for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#111827' : '#ffffff';
    ctx.fillRect(-cell / 2 + r * cell, -TRACK.width / 2 + c * cell, cell, cell);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2), col = slot % 2;
    const p = sampleAt(SAMPLE_COUNT - 12 - row * 17);
    const gx = p.x + p.nx * (col === 0 ? -42 : 42), gy = p.y + p.ny * (col === 0 ? -42 : 42);
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(Math.atan2(p.ty, p.tx));
    rr(ctx, -34, -24, 68, 48, 9); ctx.stroke(); ctx.restore();
  }
  // Trees and lanterns.
  for (const [x, y] of TREES) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x + 10, y + 14, 52, 30, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1d5c33'; ctx.beginPath(); ctx.arc(x, y, 48, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#277a44'; ctx.beginPath(); ctx.arc(x - 18, y - 16, 32, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#35a05a'; ctx.beginPath(); ctx.arc(x + 14, y - 6, 24, 0, 6.29); ctx.fill();
  }
  for (const [x, y] of LANTERNS) {
    const glow = ctx.createRadialGradient(x, y - 34, 2, x, y - 34, 58);
    glow.addColorStop(0, 'rgba(255,196,64,0.75)'); glow.addColorStop(1, 'rgba(255,196,64,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 34, 58, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#3f2d18'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x, y - 22); ctx.stroke();
    ctx.fillStyle = '#ffb020'; rr(ctx, x - 13, y - 50, 26, 34, 9); ctx.fill();
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 3; rr(ctx, x - 13, y - 50, 26, 34, 9); ctx.stroke();
  }
  ctx.restore();
}

function drawCrate(ctx, crate, t) {
  if (crate.taken > 0) return;
  const bob = Math.sin(t * 3.2 + crate.x * 0.02) * 4;
  ctx.save(); ctx.translate(crate.x, crate.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, 22 - bob, 24, 9, 0, 0, 6.29); ctx.fill();
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
  glow.addColorStop(0, 'rgba(250,204,21,0.8)'); glow.addColorStop(1, 'rgba(250,204,21,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 44, 0, 6.29); ctx.fill();
  rr(ctx, -17, -17, 34, 34, 9); ctx.fillStyle = '#f59e0b'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#fff7ed'; rr(ctx, -17, -17, 34, 34, 9); ctx.stroke();
  text(ctx, '?', 0, 2, 27, '#7c2d12', 'center', 900);
  ctx.restore();
}

function drawKart(ctx, kart, t) {
  ctx.save(); ctx.translate(kart.x, kart.y); ctx.rotate(kart.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(3, 7, 34, 22, 0, 0, 6.29); ctx.fill();
  // Wheels
  ctx.fillStyle = '#111827';
  for (const [wx, wy] of [[19, -21], [19, 21], [-19, -22], [-19, 22]]) {
    rr(ctx, wx - 10, wy - 7, 20, 14, 5); ctx.fill();
  }
  // Body: chunky toy kart, nose to the right.
  ctx.beginPath();
  ctx.moveTo(34, 0); ctx.quadraticCurveTo(30, -19, 8, -20); ctx.lineTo(-24, -18);
  ctx.quadraticCurveTo(-34, -16, -34, 0); ctx.quadraticCurveTo(-34, 16, -24, 18);
  ctx.lineTo(8, 20); ctx.quadraticCurveTo(30, 19, 34, 0); ctx.closePath();
  ctx.fillStyle = kart.body; ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(17,24,39,0.65)'; ctx.stroke();
  ctx.fillStyle = kart.trim; rr(ctx, 12, -7, 20, 14, 6); ctx.fill();      // nose stripe
  ctx.fillStyle = '#1f2937'; rr(ctx, -22, -13, 24, 26, 8); ctx.fill();    // seat
  ctx.fillStyle = kart.trim; rr(ctx, -36, -20, 9, 40, 4); ctx.fill();    // rear wing
  // Driver + helmet
  ctx.fillStyle = kart.helmet; ctx.beginPath(); ctx.arc(-6, 0, 12.5, 0, 6.29); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(17,24,39,0.5)'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.ellipse(0, 0, 7, 9, 0, -1.1, 1.1); ctx.fill();
  ctx.restore();
  if (kart.shield > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = 'rgba(125,211,252,0.95)'; ctx.lineWidth = 4;
    ctx.fillStyle = 'rgba(125,211,252,0.16)';
    ctx.beginPath(); ctx.arc(0, 0, 46 + Math.sin(t * 5) * 2.5, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (kart.isPlayer) {
    const bob = Math.sin(t * 4) * 3;
    ctx.save(); ctx.translate(kart.x, kart.y - 45 + bob);
    ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#fff7ed'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(-13, -6); ctx.lineTo(13, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawWorld(ctx, state, cam) {
  drawGround(ctx, cam, state.time);
  drawTrack(ctx, cam);
  ctx.save(); ctx.translate(VIEW_W / 2, VIEW_H / 2); ctx.scale(cam.scale, cam.scale); ctx.translate(-cam.x, -cam.y);
  for (const s of state.slicks) {
    ctx.save(); ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(165,243,252,0.75)';
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 20, 0.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ecfeff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(-6, -4, 16, 9, 0.4, 0, 6.29); ctx.stroke();
    ctx.restore();
  }
  for (const crate of state.crates) drawCrate(ctx, crate, state.time);
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, state.time);
  for (const plane of state.planes) {
    ctx.save(); ctx.translate(plane.x, plane.y); ctx.rotate(plane.angle);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-18, -15); ctx.lineTo(-8, 0); ctx.lineTo(-18, 15); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}

function drawMinimap(ctx, state) {
  const x = 22, y = 470, w = 238, h = 178;
  panel(ctx, x, y, w, h, 'rgba(10,24,16,0.78)');
  const sx = (wx) => x + 14 + (wx / 2480) * (w - 28);
  const sy = (wy) => y + 12 + (wy / 1660) * (h - 24);
  ctx.beginPath();
  for (let i = 0; i <= SAMPLE_COUNT; i += 10) {
    const p = sampleAt(i);
    if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y));
  }
  ctx.closePath(); ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.stroke();
  const s = sampleAt(0);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(sx(s.x) - 3, sy(s.y) - 7, 6, 14);
  for (const k of state.karts) {
    ctx.fillStyle = k.body; ctx.strokeStyle = k.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = k.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 7 : 5, 0, 6.29); ctx.fill(); ctx.stroke();
  }
  text(ctx, 'LANTERN LOOP', x + w / 2, y + h - 13, 13, 'rgba(255,247,237,0.75)', 'center', 800);
}

function drawHud(ctx, state) {
  const p = state.player;
  panel(ctx, 22, 18, 330, 104);
  text(ctx, 'LAP ' + Math.min(p.lap, TOTAL_LAPS) + '/' + TOTAL_LAPS, 42, 52, 44, '#fff7ed', 'left', 900);
  text(ctx, ordinal(p.position) + ' of 8', 42, 96, 27, '#fdba74', 'left', 900);
  text(ctx, fmtTime(state.time), 332, 52, 30, '#e0f2fe', 'right', 800);
  text(ctx, 'BEST ' + fmtTime(p.bestLap), 332, 92, 18, 'rgba(255,247,237,0.8)', 'right', 700);
  // Standings strip
  panel(ctx, 22, 134, 196, 8 * 27 + 18, 'rgba(10,24,16,0.66)');
  const ranked = [...state.karts].sort((a, b) => a.position - b.position);
  ranked.forEach((k, i) => {
    const y = 134 + 24 + i * 27;
    ctx.fillStyle = k.body; rr(ctx, 36, y - 9, 18, 18, 5); ctx.fill();
    text(ctx, (i + 1) + '  ' + k.name + (k.finished ? '  ✓' : ''), 64, y + 1, 19,
      k.isPlayer ? '#ffffff' : 'rgba(255,247,237,0.82)', 'left', k.isPlayer ? 900 : 700);
  });
  // Speed + item slot (also a mouse button)
  const b = BUTTONS.item;
  panel(ctx, b.x, b.y, b.w, b.h, p.item ? 'rgba(124,45,18,0.9)' : 'rgba(10,24,16,0.78)');
  text(ctx, Math.round(Math.abs(p.speed) * 0.36) + '', b.x + b.w / 2, b.y + 34, 42, '#fff7ed', 'center', 900);
  text(ctx, 'km/h', b.x + b.w / 2, b.y + 62, 16, 'rgba(255,247,237,0.75)', 'center', 700);
  if (p.item) {
    const item = ITEMS[p.item];
    ctx.fillStyle = item.color; rr(ctx, b.x + 22, b.y + 78, b.w - 44, 34, 10); ctx.fill();
    text(ctx, item.short, b.x + b.w / 2, b.y + 96, 21, item.color === '#f8fafc' || item.color === '#a5f3fc' ? '#164e63' : '#ffffff', 'center', 900);
    text(ctx, 'SPACE / CLICK', b.x + b.w / 2, b.y + 128, 14, '#fdba74', 'center', 800);
  } else {
    text(ctx, p.shield > 0 ? 'BUBBLE UP' : 'NO ITEM', b.x + b.w / 2, b.y + 96, 19, 'rgba(255,247,237,0.65)', 'center', 800);
    text(ctx, 'hit a ? crate', b.x + b.w / 2, b.y + 122, 15, 'rgba(255,247,237,0.55)', 'center', 700);
  }
  if (p.driftCharge > 0.08) {
    panel(ctx, 490, 624, 300, 30, 'rgba(10,24,16,0.7)');
    ctx.fillStyle = p.driftCharge > 0.45 ? '#fb923c' : '#e2e8f0';
    rr(ctx, 498, 632, 284 * clamp(p.driftCharge / 1.2, 0, 1), 14, 7); ctx.fill();
    text(ctx, p.driftCharge > 0.45 ? 'RELEASE FOR BOOST!' : 'DRIFT…', 640, 608, 19, '#fff7ed', 'center', 900);
  }
  drawMinimap(ctx, state);
  // Pause button
  const pb = BUTTONS.pause;
  panel(ctx, pb.x, pb.y, pb.w, pb.h, 'rgba(10,24,16,0.7)');
  ctx.fillStyle = '#fff7ed';
  ctx.fillRect(pb.x + 16, pb.y + 14, 7, 24); ctx.fillRect(pb.x + 29, pb.y + 14, 7, 24);
}

function drawButton(ctx, b, active = false, hover = false) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
  rr(ctx, b.x, b.y, b.w, b.h, 16);
  ctx.fillStyle = active ? '#f97316' : hover ? '#2563eb' : 'rgba(12,26,18,0.88)';
  ctx.fill(); ctx.restore();
  rr(ctx, b.x, b.y, b.w, b.h, 16);
  ctx.strokeStyle = 'rgba(255,247,237,0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 - (b.note ? 11 : 0), b.h > 60 ? 30 : 24, '#ffffff', 'center', 900);
  if (b.note) text(ctx, b.note, b.x + b.w / 2, b.y + b.h / 2 + 17, 15, 'rgba(255,247,237,0.85)', 'center', 700);
}

export function render(ctx, state, cam, mouse) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const shakeX = state.shake ? (Math.sin(state.time * 91) * state.shake) : 0;
  const shakeY = state.shake ? (Math.cos(state.time * 83) * state.shake) : 0;
  ctx.save(); ctx.translate(shakeX, shakeY);
  drawWorld(ctx, state, cam);
  ctx.restore();

  if (state.mode === 'menu') {
    ctx.fillStyle = 'rgba(8,20,12,0.38)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(ctx, 290, 54, 700, 330, 'rgba(10,28,18,0.88)');
    text(ctx, 'LANTERN LOOP', 640, 118, 64, '#ffb020', 'center', 900);
    text(ctx, 'GRAND PRIX', 640, 172, 44, '#fff7ed', 'center', 900);
    text(ctx, '8 karts · 3 laps · item crates · one dirt shortcut', 640, 218, 23, '#bbf7d0', 'center', 700);
    text(ctx, 'WASD / arrows drive · SHIFT drift, release for boost', 640, 262, 21, '#e0f2fe', 'center', 700);
    text(ctx, 'SPACE use item · or hold the mouse to steer', 640, 294, 21, '#e0f2fe', 'center', 700);
    text(ctx, 'Pepper boost · Bubble shield · Soap slick · Paper plane', 640, 334, 20, '#fdba74', 'center', 800);
    BUTTONS.diff.forEach((b, i) => drawButton(ctx, b, state.difficulty === i,
      mouse && mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h));
    drawButton(ctx, BUTTONS.start, true,
      mouse && mouse.x >= BUTTONS.start.x && mouse.x <= BUTTONS.start.x + BUTTONS.start.w &&
      mouse.y >= BUTTONS.start.y && mouse.y <= BUTTONS.start.y + BUTTONS.start.h);
    text(ctx, 'P pause · M sound · R restart · 1/2/3 difficulty', 640, 620, 18, 'rgba(255,247,237,0.85)', 'center', 700);
    return;
  }

  drawHud(ctx, state);

  if (state.mode === 'countdown') {
    const n = Math.ceil(state.countdown);
    panel(ctx, 440, 196, 400, 150, 'rgba(10,28,18,0.85)');
    text(ctx, 'ON THE GRID', 640, 232, 26, '#fdba74', 'center', 900);
    text(ctx, String(Math.max(1, n)), 640, 292, 76, '#ffffff', 'center', 900);
  } else if (state.messageT > 0 && state.mode !== 'finished') {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 16;
    text(ctx, state.message, 640, 150, 64, state.message === 'GO!' ? '#4ade80' : '#ffb020', 'center', 900);
    ctx.restore();
  }

  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(8,20,12,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(ctx, 420, 210, 440, 270);
    text(ctx, 'PAUSED', 640, 268, 52, '#fff7ed', 'center', 900);
    text(ctx, 'P / Esc resume · R restart', 640, 330, 22, '#bbf7d0', 'center', 700);
    text(ctx, 'M sound on/off', 640, 366, 22, '#bbf7d0', 'center', 700);
    text(ctx, 'Drift through the hairpin,', 640, 420, 20, '#fdba74', 'center', 700);
    text(ctx, 'take the dirt shortcut if you dare.', 640, 448, 20, '#fdba74', 'center', 700);
  }

  if (state.mode === 'finished') {
    const p = state.player;
    panel(ctx, 350, 66, 580, 512, 'rgba(10,28,18,0.92)');
    text(ctx, p.position === 1 ? 'YOU WIN!' : 'FINISH — ' + ordinal(p.position), 640, 122, 54,
      p.position === 1 ? '#ffb020' : '#fff7ed', 'center', 900);
    text(ctx, 'Time ' + fmtTime(p.finishTime) + ' · Best lap ' + fmtTime(p.bestLap), 640, 166, 23, '#bbf7d0', 'center', 700);
    const ranked = [...state.karts].sort((a, b) => a.position - b.position);
    ranked.forEach((k, i) => {
      const y = 208 + i * 42;
      if (k.isPlayer) { ctx.fillStyle = 'rgba(249,115,22,0.35)'; rr(ctx, 392, y - 19, 496, 38, 10); ctx.fill(); }
      ctx.fillStyle = k.body; rr(ctx, 410, y - 13, 26, 26, 7); ctx.fill();
      text(ctx, ordinal(i + 1), 486, y + 1, 24, '#fff7ed', 'right', 900);
      text(ctx, k.name + ' (' + k.driver + ')', 502, y + 1, 23, k.isPlayer ? '#ffffff' : 'rgba(255,247,237,0.88)', 'left', k.isPlayer ? 900 : 700);
      text(ctx, k.finished ? fmtTime(k.finishTime) : 'Lap ' + Math.min(k.lap, TOTAL_LAPS) + ' · racing', 872, y + 1, 20, '#e0f2fe', 'right', 700);
    });
    drawButton(ctx, BUTTONS.again, true,
      mouse && mouse.x >= BUTTONS.again.x && mouse.x <= BUTTONS.again.x + BUTTONS.again.w &&
      mouse.y >= BUTTONS.again.y && mouse.y <= BUTTONS.again.y + BUTTONS.again.h);
  }
}
