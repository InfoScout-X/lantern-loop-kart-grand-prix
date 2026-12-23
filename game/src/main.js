// Lantern Loop Grand Prix — entry point: canvas, camera, fixed-step loop,
// menu/pause/results flow, sound hooks and screenshot poses (?shot=1..4).
import { VIEW_W, VIEW_H, clamp, ordinal } from './config.js';
import { SAMPLE_COUNT, pointAt } from './track.js';
import { createRace, startRace, stepRace, useItem, rankKarts, burst, selfTest } from './state.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render, BUTTONS } from './render.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W; canvas.height = VIEW_H;

const state = createRace(7, 1);
const audio = createAudio();
const cam = { x: 1240, y: 830, scale: 0.44 };
let shotMode = 0;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
  canvas.style.left = Math.floor((window.innerWidth - VIEW_W * scale) / 2) + 'px';
  canvas.style.top = Math.floor((window.innerHeight - VIEW_H * scale) / 2) + 'px';
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function inside(b, x, y) { return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }
const actions = {
  mode: () => state.mode,
  confirm() {
    audio.unlock();
    if (state.mode === 'menu' || state.mode === 'finished') { startRace(state); audio.click(); }
  },
  item() {
    audio.unlock();
    if (state.mode === 'racing' && useItem(state, state.player)) { /* sound via events */ }
    else if (state.mode === 'menu' || state.mode === 'finished') actions.confirm();
  },
  pause() {
    if (state.mode === 'racing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'racing';
  },
  mute() { const m = audio.toggleMute(); statusEl.textContent = m ? 'Sound off' : 'Sound on'; },
  restart() { audio.unlock(); if (state.mode !== 'menu') startRace(state); },
  difficulty(i) {
    if (state.mode === 'menu') { state.difficulty = i; audio.unlock(); audio.click(); }
  },
  click(x, y) {
    audio.unlock();
    if (state.mode === 'menu') {
      BUTTONS.diff.forEach((b, i) => { if (inside(b, x, y)) state.difficulty = i; });
      if (inside(BUTTONS.start, x, y)) { startRace(state); audio.click(); }
    } else if (state.mode === 'finished') {
      if (inside(BUTTONS.again, x, y)) { startRace(state); audio.click(); }
    } else if (inside(BUTTONS.pause, x, y)) actions.pause();
    else if (inside(BUTTONS.item, x, y)) actions.item();
  },
};
const input = createInput(canvas, actions);

function handleEvents() {
  for (const e of state.events) {
    const mine = e.kart === state.player.id;
    if (e.type === 'countdown') audio.countdown(false);
    else if (e.type === 'go') { audio.countdown(true); statusEl.textContent = 'Go! Lap 1 of 3.'; }
    else if (e.type === 'pickup' && mine) { audio.pickup(); statusEl.textContent = 'Picked up an item. Press Space to use it.'; }
    else if (e.type === 'item' && mine) audio.item(e.item);
    else if (e.type === 'spin' && mine) { audio.spin(); statusEl.textContent = 'You spun out!'; }
    else if (e.type === 'shield-block' && mine) audio.blocked();
    else if (e.type === 'drift-boost' && mine) audio.item('pepper');
    else if (e.type === 'lap' && mine) {
      audio.lap(e.lap === 3);
      statusEl.textContent = (e.lap === 3 ? 'Final lap! ' : 'Lap ' + e.lap + ' of 3. ') +
        'You are ' + ordinal(state.player.position) + '.';
    } else if (e.type === 'finish' && mine) {
      audio.finish();
      statusEl.textContent = 'Finished ' + ordinal(state.player.position) + ' of 8.';
    }
  }
}

function updateCamera(dt) {
  let tx, ty, ts;
  if (state.mode === 'menu') { tx = 1240; ty = 830; ts = 0.44; }
  else if (shotMode) return; // poses pin the camera
  else {
    const p = state.player;
    tx = p.x + Math.cos(p.angle) * 130; ty = p.y + Math.sin(p.angle) * 130; ts = 0.8;
  }
  const k = shotMode ? 1 : 1 - Math.exp(-dt * 4.2);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.scale += (ts - cam.scale) * k;
}

// --- Screenshot poses: real game state, arranged at four race moments. ---
function place(kart, index, lateral, speed, lap, extra = {}) {
  const p = pointAt(index, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed; kart.vy = Math.sin(p.angle) * speed;
  kart.speed = speed; kart.index = ((Math.round(index) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
  kart.lateral = lateral; kart.lap = lap;
  kart.progress = (lap - 1) * SAMPLE_COUNT + kart.index;
  Object.assign(kart, extra);
}
function pose(n) {
  shotMode = n;
  startRace(state);
  const others = state.karts.filter((k) => !k.isPlayer);
  if (n === 1) { // grid, finish line, first crate row ahead, lap counter
    state.mode = 'countdown'; state.countdown = 2.4; state.time = 0;
    cam.x = 1120; cam.y = 1235; cam.scale = 0.66;
  } else if (n === 2) { // lap 2 hairpin drift-boost in the pack, item ready
    state.mode = 'racing'; state.time = 38.6;
    place(state.player, 192, -18, 358, 2, { item: 'pepper', boost: 0.9, drift: 1, driftCharge: 0.95 });
    others.forEach((k, i) => place(k, 192 + [26, 12, -14, -30, -48, -66, -84][i], [-40, 34, 44, -46, 20, -24, 40][i], 338 - i * 10, 2));
    state.player.bestLap = 19.8; state.player.lapStart = 19.8;
    burst(state, state.player.x, state.player.y, '#fb923c', 26, 170);
    cam.x = state.player.x + 60; cam.y = state.player.y - 40; cam.scale = 0.82;
  } else if (n === 3) { // dirt shortcut, bubble shield up, soap dropped
    state.mode = 'racing'; state.time = 47.3;
    place(state.player, 410, 0, 330, 2, { item: 'slick', shield: 6 });
    state.player.x = 1045; state.player.y = 488; state.player.angle = 0.32;
    state.player.progress = SAMPLE_COUNT + 445;
    others.forEach((k, i) => place(k, 410 + [64, 30, -8, -44, -80, -120, -160][i], [-38, 30, 46, -44, 16, -20, 38][i], 334 - i * 9, 2));
    state.slicks.push({ x: 955, y: 462, owner: 0, age: 2, life: 14 });
    state.player.bestLap = 19.1; state.player.lapStart = 19.1;
    cam.x = 1080; cam.y = 500; cam.scale = 0.8;
  } else { // crossing the finish first, results up, confetti falling
    state.mode = 'finished'; state.time = 56.8;
    place(state.player, 22, -20, 352, 3, { finished: true, finishTime: 56.8, bestLap: 18.4 });
    state.player.progress = 3 * SAMPLE_COUNT + 22;
    others.forEach((k, i) => place(k, SAMPLE_COUNT - 30 - i * 26, i % 2 ? 40 : -40, 322 - i * 12, 3));
    state.winner = state.player; state.messageT = 0;
    for (const c of ['#f97316', '#facc15', '#38bdf8', '#4ade80', '#db2777']) {
      burst(state, state.player.x + 30, state.player.y - 30, c, 30, 300);
    }
    cam.x = state.player.x + 470; cam.y = state.player.y - 60; cam.scale = 0.78;
  }
  rankKarts(state);
  if (n === 4) state.player.position = 1;
  render(ctx, state, cam, input.mouse);
}

const params = new URLSearchParams(location.search);
const shotParam = Number(params.get('shot') || (typeof window !== 'undefined' ? window.__SHOT : 0) || 0);
if (shotParam >= 1 && shotParam <= 4) pose(shotParam);

let last = performance.now(), acc = 0, statusTick = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (shotMode) { render(ctx, state, cam, input.mouse); return; }
  acc += dt;
  const step = 1 / 60;
  while (acc >= step) {
    const poll = input.poll(state.player, cam);
    stepRace(state, poll, step);
    handleEvents();
    acc -= step;
  }
  updateCamera(dt);
  audio.engine(state.player.speed, state.mode === 'racing');
  statusTick += dt;
  if (statusTick > 2 && state.mode === 'racing') {
    statusTick = 0;
    statusEl.textContent = 'Lap ' + Math.min(state.player.lap, 3) + ' of 3, ' + ordinal(state.player.position) + ' of 8.';
  }
  render(ctx, state, cam, input.mouse);
}
requestAnimationFrame(frame);

window.__kart = { state, cam, startRace: () => startRace(state), pose, selfTest };
void clamp;
