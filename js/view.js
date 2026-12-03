// view.js — the viewport: blits the engine's RGBA frame buffer into the
// canvas and keeps the camera HUD / shot tag / performance meters alive.

import { state, shotAt } from './state.js';

const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d', { alpha: false });
const hudEl = document.getElementById('cam-hud');
const tagEl = document.getElementById('shot-tag');
const fpsEl = document.getElementById('perf-fps');
const engEl = document.getElementById('perf-engine');
const budget = document.getElementById('budget-bar');

let lastHudPaint = 0;

export function setResolution(w) {
  state.res = w;
  canvas.width = w;
  canvas.height = Math.round(w * 9 / 16);
}

/**
 * Render the frame at global time t. This is the 60fps hot path:
 * one wasm call, one ImageData copy, one putImageData.
 * Returns the engine time in ms (for the budget meter).
 */
export function drawFrame(t) {
  if (!state.studio) return 0;
  const w = canvas.width, h = canvas.height;
  const t0 = performance.now();
  const px = state.studio.render(t, w, h);   // zero-copy view into wasm memory
  const engineMs = performance.now() - t0;
  // copy immediately — the view is invalidated by the next wasm call
  const img = new ImageData(new Uint8ClampedArray(px), w, h);
  ctx.putImageData(img, 0, 0);

  const shot = shotAt(t);
  paintShotTag(shot, t);
  if (state.hud) paintHud(t);
  return engineMs;
}

function paintShotTag(shot, t) {
  if (!shot) { tagEl.textContent = ''; return; }
  tagEl.textContent = `shot ${shot.idx + 1}/${state.info.shots} · ${shot.camera} · ${shot.seconds.toFixed(1)}s`;
}

function paintHud(t) {
  // DOM text at ~12Hz — the numbers still track playback without layout thrash
  const now = performance.now();
  if (now - lastHudPaint < 80) return;
  lastHudPaint = now;
  let b;
  try { b = JSON.parse(state.studio.beat_json(t)); } catch { return; }
  if (!b || b.shot === undefined) { hudEl.textContent = ''; return; }
  const f = (v) => (typeof v === 'number' ? v.toFixed(2) : v);
  hudEl.textContent =
    `camera beat @ ${f(b.localT)}s\n` +
    `x ${f(b.x)}   y ${f(b.y)}   z ${f(b.z)}\n` +
    `distance ${f(b.distance)}\n` +
    `height ${f(b.height)}  angle ${f(b.angle)}°\n` +
    `roll ${f(b.roll)}\n` +
    `eye [${b.eye.map(f).join(', ')}]`;
}

/** Called by the transport loop ~4Hz with smoothed stats. */
export function paintPerf(fps, engineMs) {
  state.fps = fps;
  state.engineMs = engineMs;
  fpsEl.textContent = `${fps.toFixed(0)} fps`;
  engEl.textContent = `${engineMs.toFixed(2)} ms`;
  const share = Math.min(1, engineMs / 16.67);
  budget.className = share > 0.8 ? 'hot' : share > 0.5 ? 'warn' : '';
  budget.firstElementChild.style.width = `${(share * 100).toFixed(1)}%`;
  budget.title = `engine uses ${(share * 100).toFixed(1)}% of the 16.7 ms/60fps budget`;
}

export function canvasEl() { return canvas; }
