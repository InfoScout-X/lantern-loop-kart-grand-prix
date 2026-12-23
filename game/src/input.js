// Keyboard + mouse input. Keys drive; holding the mouse steers the kart
// toward the pointer and accelerates, so the whole game is playable either
// way. Discrete actions (start, item, pause, mute, restart) are callbacks.
import { clamp, angleWrap } from './config.js';

export function createInput(canvas, actions) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, seen: false };
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'e' || k === 'enter' && actions.mode() === 'racing') actions.item();
    else if (k === 'enter') actions.confirm();
    else if (k === 'p' || k === 'escape') actions.pause();
    else if (k === 'm') actions.mute();
    else if (k === 'r') actions.restart();
    else if (k === '1' || k === '2' || k === '3') actions.difficulty(Number(k) - 1);
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  const rectPos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 1280, y: ((e.clientY - r.top) / r.height) * 720 };
  };
  canvas.addEventListener('keydown', down);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointermove', (e) => { Object.assign(mouse, rectPos(e)); mouse.seen = true; });
  canvas.addEventListener('pointerdown', (e) => {
    Object.assign(mouse, rectPos(e)); mouse.down = true; mouse.seen = true;
    actions.click(mouse.x, mouse.y);
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.tabIndex = 0;

  // player: kart (for mouse steering), camera: {x,y,scale} world->screen.
  function poll(player, camera) {
    let throttle = 0, steer = 0;
    if (keys.has('w') || keys.has('arrowup')) throttle += 1;
    if (keys.has('s') || keys.has('arrowdown')) throttle -= 1;
    if (keys.has('a') || keys.has('arrowleft')) steer -= 1;
    if (keys.has('d') || keys.has('arrowright')) steer += 1;
    const drift = keys.has('shift');
    if (mouse.down && actions.mode() === 'racing' && player) {
      const wx = camera.x + (mouse.x - 640) / camera.scale;
      const wy = camera.y + (mouse.y - 360) / camera.scale;
      const want = Math.atan2(wy - player.y, wx - player.x);
      const diff = angleWrap(want - player.angle);
      steer = clamp(diff * 2.2, -1, 1);
      throttle = Math.abs(diff) > 2.4 ? -0.6 : 1;
    }
    return { throttle, steer, drift: drift || (mouse.down && keys.has('shift')) };
  }
  return { poll, mouse, keys };
}
