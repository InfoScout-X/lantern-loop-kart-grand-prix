// Procedural WebAudio: engine hum that follows speed, countdown beeps,
// pickup chime, boost whoosh, spin wobble and a finish jingle. No assets.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator(); engine.type = 'sawtooth';
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock() { if (!muted) ensure(); },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    get muted() { return muted; },
    engine(speed, racing) {
      if (!ctx || muted) return;
      const target = racing ? 0.028 + Math.min(0.05, Math.abs(speed) / 9000) : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engine.frequency.setTargetAtTime(62 + Math.abs(speed) * 0.42, ctx.currentTime, 0.06);
    },
    countdown(final) { tone(final ? 880 : 440, final ? 0.42 : 0.18, 'square', 0.12); },
    pickup() { tone(740, 0.1, 'sine', 0.16); tone(1180, 0.16, 'sine', 0.16, null, 0.07); },
    item(kind) {
      if (kind === 'pepper') tone(220, 0.5, 'sawtooth', 0.1, 980);
      else if (kind === 'shield') tone(520, 0.3, 'sine', 0.14, 780);
      else if (kind === 'slick') tone(900, 0.28, 'sine', 0.12, 240);
      else tone(660, 0.4, 'triangle', 0.14, 1320);
    },
    spin() { tone(700, 0.55, 'triangle', 0.16, 140); },
    blocked() { tone(980, 0.2, 'sine', 0.16, 1240); },
    lap(final) { tone(587, 0.14, 'square', 0.1); tone(final ? 1175 : 880, 0.24, 'square', 0.1, null, 0.13); },
    finish() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, null, i * 0.14)); },
    click() { tone(620, 0.07, 'sine', 0.1); },
  };
}
