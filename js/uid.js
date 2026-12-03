// uid.js — id generator matching the engine's `uid()` shape
// (`prefix-base36(counter)`; the wasm build pins the epoch part to zero,
// so here we use a random base36 session tag + counter for extra spread).

const TAG = Math.floor(Math.random() * 36 ** 4).toString(36).padStart(4, '0');
let counter = 0;

export function uid(prefix) {
  counter += 1;
  return `${prefix}-${TAG}-${counter.toString(36)}`;
}
