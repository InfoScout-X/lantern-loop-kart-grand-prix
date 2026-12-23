// Race state and simulation: kart physics with drift, AI rivals that follow
// the racing line, item crates and effects, lap/position/finish bookkeeping.
// Pure logic — no DOM — so the self-test can run a whole race headlessly.
import { RACERS, TOTAL_LAPS, clamp, angleWrap, makeRng } from './config.js';
import { SAMPLE_COUNT, sampleAt, pointAt, locate, inShortcut, crateSpots, gridSlot } from './track.js';

export function createRace(seed = 7, difficulty = 1) {
  const rng = makeRng(seed);
  const order = [1, 2, 3, 0, 4, 5, 6, 7]; // player starts 4th on the grid
  const karts = order.map((racerIdx, slot) => {
    const g = gridSlot(slot);
    return {
      id: racerIdx, slot, ...RACERS[racerIdx], isPlayer: racerIdx === 0,
      x: g.x, y: g.y, angle: g.angle, vx: 0, vy: 0, speed: 0,
      index: g.index, lateral: slot % 2 === 0 ? -42 : 42,
      progress: g.index - SAMPLE_COUNT, lap: 1, lapStart: 0, bestLap: Infinity,
      position: slot + 1, finished: false, finishTime: 0,
      item: null, itemTimer: 0, shield: 0, boost: 0, spin: 0,
      drift: 0, driftCharge: 0, offroad: false, skill: 0.93 + rng() * 0.09,
      lane: (rng() - 0.5) * 70, lanePhase: rng() * 6.28, wobble: rng() * 6.28,
    };
  });
  return {
    mode: 'menu', // menu | countdown | racing | paused | finished
    difficulty, rng, time: 0, countdown: 3.999, goFlash: 0,
    karts, player: karts.find((k) => k.isPlayer),
    crates: crateSpots(), slicks: [], planes: [], particles: [],
    message: '', messageT: 0, events: [], shake: 0, winner: null,
  };
}

export function startRace(state) {
  const fresh = createRace(7 + state.difficulty * 13, state.difficulty);
  Object.assign(state, fresh, { mode: 'countdown', countdown: 3.999 });
  state.events.push({ type: 'countdown', n: 3 });
}

function surfaceAt(kart) {
  if (Math.abs(kart.lateral) <= 92) return 'road';
  if (inShortcut(kart.x, kart.y)) return 'dirt';
  return 'grass';
}

function rollItem(state, kart) {
  // Comeback weighting: the further back you are, the stronger the draw.
  const back = kart.position - 1; // 0..7
  const table = [
    ['pepper', 3 + back * 0.7], ['shield', 3], ['slick', 3.2 - back * 0.25],
    ['plane', 0.8 + back * 0.85],
  ];
  let total = 0; for (const [, w] of table) total += Math.max(0.2, w);
  let r = state.rng() * total;
  for (const [id, w] of table) { r -= Math.max(0.2, w); if (r <= 0) return id; }
  return 'pepper';
}

export function useItem(state, kart) {
  if (!kart.item || kart.spin > 0 || kart.finished) return false;
  const item = kart.item; kart.item = null;
  if (item === 'pepper') { kart.boost = Math.max(kart.boost, 1.6); }
  if (item === 'shield') { kart.shield = 9; }
  if (item === 'slick') {
    state.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 42, y: kart.y - Math.sin(kart.angle) * 42,
      owner: kart.id, age: 0, life: 14,
    });
  }
  if (item === 'plane') {
    const ahead = state.karts.filter((k) => k !== kart && !k.finished && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    state.planes.push({
      x: kart.x, y: kart.y, angle: kart.angle, owner: kart.id,
      target: ahead ? ahead.id : null, age: 0,
    });
  }
  state.events.push({ type: 'item', item, kart: kart.id });
  return true;
}

function hitKart(state, kart, cause) {
  if (kart.spin > 0 || kart.finished) return 'ignored';
  if (kart.shield > 0) {
    kart.shield = 0;
    state.events.push({ type: 'shield-block', kart: kart.id, cause });
    burst(state, kart.x, kart.y, '#7dd3fc', 14, 130);
    return 'blocked';
  }
  kart.spin = 1.1; kart.boost = 0; kart.driftCharge = 0;
  state.events.push({ type: 'spin', kart: kart.id, cause });
  burst(state, kart.x, kart.y, '#fef08a', 16, 160);
  if (kart.isPlayer) state.shake = Math.max(state.shake, 7);
  return 'spun';
}

export function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = state.rng() * 6.283, s = speed * (0.3 + state.rng() * 0.9);
    state.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0.5 + state.rng() * 0.7, age: 0, color, size: 2.5 + state.rng() * 4,
    });
  }
  if (state.particles.length > 700) state.particles.splice(0, state.particles.length - 700);
}

// One kart's driving step. input: {throttle -1..1, steer -1..1, drift bool}
function driveKart(state, kart, input, dt) {
  const surface = surfaceAt(kart);
  kart.offroad = surface !== 'road';
  const topSpeed = (kart.boost > 0 ? 488 : 366) * (surface === 'grass' ? 0.52 : surface === 'dirt' ? 0.88 : 1);
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let lat = -kart.vx * fy + kart.vy * fx;
  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 11 * (kart.spin > 0.55 ? 1 : -0.4);
    fwd *= Math.max(0, 1 - dt * 3.2); lat *= Math.max(0, 1 - dt * 3.2);
  } else {
    const steerAuthority = clamp(Math.abs(fwd) / 190, 0, 1) * (fwd < -5 ? -1 : 1);
    const driftWant = input.drift && Math.abs(input.steer) > 0.15 && fwd > 198;
    if (driftWant) {
      if (kart.drift === 0) kart.drift = Math.sign(input.steer);
      kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
    } else if (kart.drift !== 0) {
      // Releasing a held drift pays out as a boost — the core skill move.
      if (kart.driftCharge > 0.45) {
        kart.boost = Math.max(kart.boost, 0.55 + kart.driftCharge * 0.75);
        state.events.push({ type: 'drift-boost', kart: kart.id });
        burst(state, kart.x, kart.y, '#fb923c', 12, 120);
      }
      kart.drift = 0; kart.driftCharge = 0;
    }
    const turnRate = (kart.drift !== 0 ? 3.05 : 2.25) * steerAuthority;
    kart.angle += input.steer * turnRate * dt * (kart.drift !== 0 && Math.sign(input.steer) !== kart.drift ? 0.45 : 1);
    const accel = kart.boost > 0 ? 460 : 335;
    if (input.throttle > 0) fwd += accel * input.throttle * dt * clamp(1 - fwd / (topSpeed * 1.12), 0.12, 1);
    else if (input.throttle < 0) fwd += (fwd > 30 ? -520 : -190) * dt;
    else fwd -= fwd * 0.55 * dt;
    if (kart.boost > 0) { kart.boost -= dt; fwd += 260 * dt; }
  }
  // Grip: lateral velocity bleeds off fast on tarmac, slowly in a drift.
  const grip = kart.drift !== 0 ? 2.1 : surface === 'grass' ? 3.4 : 7.5;
  lat *= Math.exp(-grip * dt);
  fwd = clamp(fwd, -150, topSpeed + (kart.boost > 0 ? 90 : 0));
  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwd - nfy * lat;
  kart.vy = nfy * fwd + nfx * lat;
  kart.x += kart.vx * dt; kart.y += kart.vy * dt;
  kart.speed = fwd;
  if (kart.shield > 0) kart.shield -= dt;
  if ((kart.boost > 0 || kart.drift !== 0) && state.rng() < 0.75) {
    state.particles.push({
      x: kart.x - nfx * 26, y: kart.y - nfy * 26,
      vx: -kart.vx * 0.25 + (state.rng() - 0.5) * 40, vy: -kart.vy * 0.25 + (state.rng() - 0.5) * 40,
      life: 0.45, age: 0, color: kart.boost > 0 ? '#fb923c' : '#e2e8f0', size: 4 + state.rng() * 5,
    });
  }
}

function aiInput(state, kart, dt) {
  const look = 34 + Math.abs(kart.speed) * 0.11;
  const lane = kart.lane + Math.sin(state.time * 0.35 + kart.lanePhase) * 26;
  const target = pointAt(kart.index + look, clamp(lane, -58, 58));
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angleWrap(want - kart.angle);
  const curveAhead = Math.max(sampleAt(kart.index + 30).curve, sampleAt(kart.index + 62).curve);
  let throttle = 1;
  if (curveAhead > 0.62 && kart.speed > 276) throttle = 0.25;
  else if (curveAhead > 0.42 && kart.speed > 322) throttle = 0.55;
  if (Math.abs(diff) > 1.15) throttle = -0.4; // spun around: reverse out
  // Mild rubber-banding keeps the pack honest without deciding the race.
  const gap = state.player.progress - kart.progress;
  const pace = kart.skill * [0.9, 0.985, 1.045][state.difficulty] * clamp(1 + gap * 0.00016, 0.94, 1.06);
  if (kart.speed > 366 * pace && kart.boost <= 0) throttle = Math.min(throttle, 0.1);
  if (kart.item) {
    kart.itemTimer -= dt;
    if (kart.itemTimer <= 0) useItem(state, kart);
  }
  return { throttle, steer: clamp(diff * 2.4, -1, 1), drift: curveAhead > 0.5 && kart.speed > 268 && Math.abs(diff) > 0.22 };
}

function updateProgress(state, kart) {
  const loc = locate(kart.x, kart.y);
  let delta = loc.index - kart.index;
  if (delta > SAMPLE_COUNT / 2) delta -= SAMPLE_COUNT;
  if (delta < -SAMPLE_COUNT / 2) delta += SAMPLE_COUNT;
  if (Math.abs(delta) <= SAMPLE_COUNT * 0.22) kart.progress += delta;
  kart.index = loc.index; kart.lateral = loc.lateral;
  const lap = clamp(Math.floor(kart.progress / SAMPLE_COUNT) + 1, 1, TOTAL_LAPS);
  if (lap > kart.lap && !kart.finished) {
    const lapTime = state.time - kart.lapStart;
    if (kart.lap >= 1 && lapTime > 5) kart.bestLap = Math.min(kart.bestLap, lapTime);
    kart.lapStart = state.time; kart.lap = lap;
    state.events.push({ type: 'lap', kart: kart.id, lap });
    if (kart.isPlayer) { state.message = lap === TOTAL_LAPS ? 'FINAL LAP!' : 'LAP ' + lap; state.messageT = 2.2; }
  }
  if (!kart.finished && kart.progress >= TOTAL_LAPS * SAMPLE_COUNT) {
    kart.finished = true; kart.finishTime = state.time;
    const lapTime = state.time - kart.lapStart;
    if (lapTime > 5) kart.bestLap = Math.min(kart.bestLap, lapTime);
    state.events.push({ type: 'finish', kart: kart.id });
    burst(state, kart.x, kart.y, kart.body, 42, 260);
    if (!state.winner) state.winner = kart;
    if (kart.isPlayer) {
      state.mode = 'finished';
      state.message = 'FINISH — ' + kart.position + (kart.position === 1 ? 'st!' : kart.position === 2 ? 'nd' : kart.position === 3 ? 'rd' : 'th');
      state.messageT = 99;
    }
  }
}

export function rankKarts(state) {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((k, i) => { k.position = i + 1; });
  return sorted;
}

// Advance the whole race. playerInput drives the human kart (or an autopilot
// in the self-test). Fixed-step friendly: call with dt <= 1/30.
export function stepRace(state, playerInput, dt) {
  state.events.length = 0;
  if (state.messageT > 0 && state.messageT < 90) state.messageT -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);
  for (const p of state.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  state.particles = state.particles.filter((p) => p.age < p.life);
  if (state.mode === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after !== before && after >= 1) state.events.push({ type: 'countdown', n: after });
    if (state.countdown <= 0) {
      state.mode = 'racing'; state.goFlash = 1.1;
      state.message = 'GO!'; state.messageT = 1.1;
      state.events.push({ type: 'go' });
      for (const k of state.karts) k.lapStart = 0;
    }
    return;
  }
  if (state.mode !== 'racing' && state.mode !== 'finished') return;
  if (state.goFlash > 0) state.goFlash -= dt;
  state.time += dt;
  for (const kart of state.karts) {
    if (kart.finished) { // victory lap cruise
      driveKart(state, kart, aiInput(state, kart, dt), dt);
      updateProgress(state, kart);
      continue;
    }
    const input = kart.isPlayer && state.mode === 'racing' ? playerInput : aiInput(state, kart, dt);
    driveKart(state, kart, input, dt);
    updateProgress(state, kart);
  }
  // Kart-on-kart: soft push apart, faster kart keeps its line.
  for (let i = 0; i < state.karts.length; i++) for (let j = i + 1; j < state.karts.length; j++) {
    const a = state.karts[i], b = state.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
    if (d2 > 1 && d2 < 44 * 44) {
      const d = Math.sqrt(d2), push = (44 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) { a.vx += ux * rel * 0.45; a.vy += uy * rel * 0.45; b.vx -= ux * rel * 0.45; b.vy -= uy * rel * 0.45; }
    }
  }
  // Crates
  for (const crate of state.crates) {
    if (crate.taken > 0) { crate.taken -= dt; continue; }
    for (const kart of state.karts) {
      if (kart.item || kart.finished) continue;
      const dx = kart.x - crate.x, dy = kart.y - crate.y;
      if (dx * dx + dy * dy < 38 * 38) {
        crate.taken = 6;
        kart.item = rollItem(state, kart);
        kart.itemTimer = 1.2 + state.rng() * 3.2;
        state.events.push({ type: 'pickup', kart: kart.id, item: kart.item });
        burst(state, crate.x, crate.y, '#facc15', 12, 150);
        break;
      }
    }
  }
  // Soap slicks
  for (const s of state.slicks) {
    s.age += dt;
    if (s.age < 0.8) continue;
    for (const kart of state.karts) {
      const dx = kart.x - s.x, dy = kart.y - s.y;
      if (dx * dx + dy * dy < 34 * 34 && hitKart(state, kart, 'slick') === 'spun') s.life = 0;
    }
  }
  state.slicks = state.slicks.filter((s) => s.age < s.life);
  // Paper planes home on the kart ahead, then spin it exactly once.
  for (const plane of state.planes) {
    plane.age += dt;
    const target = state.karts.find((k) => k.id === plane.target);
    if (target && !target.finished) {
      const want = Math.atan2(target.y - plane.y, target.x - plane.x);
      plane.angle += clamp(angleWrap(want - plane.angle), -3.4 * dt, 3.4 * dt);
      const dx = target.x - plane.x, dy = target.y - plane.y;
      if (dx * dx + dy * dy < 40 * 40) { hitKart(state, target, 'plane'); plane.age = 99; }
    }
    plane.x += Math.cos(plane.angle) * 560 * dt;
    plane.y += Math.sin(plane.angle) * 560 * dt;
  }
  state.planes = state.planes.filter((p) => p.age < 7);
  rankKarts(state);
}

// Headless proof: autopilot the player, let the AI race, and check the whole
// loop — grid start, crates, items, laps, a winner crossing first, results.
export function selfTest() {
  const state = createRace(42, 1);
  const checks = [];
  const ok = (name, cond) => checks.push({ name, pass: !!cond });
  ok('eight karts on the grid', state.karts.length === 8 && state.player.position === 4);
  ok('crates on track', state.crates.length === 20);
  startRace(state);
  let pickups = 0, itemsUsed = 0, spins = 0, lapsSeen = 0, steps = 0;
  while (state.mode !== 'finished' && steps < 60 * 300) {
    const input = state.mode === 'racing'
      ? aiInput(state, { ...state.player, isPlayer: false }, 1 / 60)
      : { throttle: 0, steer: 0, drift: false };
    // Autopilot uses the player's own kart object for item timing.
    if (state.player.item && steps % 90 === 0) useItem(state, state.player);
    stepRace(state, input, 1 / 60);
    for (const e of state.events) {
      if (e.type === 'pickup') pickups++;
      if (e.type === 'item') itemsUsed++;
      if (e.type === 'spin') spins++;
      if (e.type === 'lap') lapsSeen++;
    }
    steps++;
  }
  const ranked = rankKarts(state);
  ok('race finishes', state.mode === 'finished');
  ok('player completes 3 laps', state.player.finished && state.player.lap === TOTAL_LAPS);
  ok('winner crossed first', !!state.winner && ranked[0].finished);
  ok('items picked up', pickups >= 4);
  ok('items used', itemsUsed >= 2);
  ok('lap events fired', lapsSeen >= 10);
  ok('positions are 1..8', ranked.every((k, i) => k.position === i + 1));
  ok('best lap recorded', Number.isFinite(state.player.bestLap));
  return {
    pass: checks.every((c) => c.pass), checks,
    seconds: Math.round(state.time * 10) / 10, steps, pickups, itemsUsed, spins,
    playerPosition: state.player.position, winner: state.winner ? state.winner.name : null,
    bestLap: Math.round(state.player.bestLap * 10) / 10,
  };
}
