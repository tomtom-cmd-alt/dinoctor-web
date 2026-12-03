// timeline.js — ruler + shot blocks + draggable playhead.

import { state, seek, select, emit, on } from './state.js';

const ruler = document.getElementById('ruler');
const trackWrap = document.getElementById('track-wrap');
const track = document.getElementById('track');
const playhead = document.getElementById('playhead');

const SEC_MIN = 14;       // px per second when the film is short
const PAD = 12;           // left/right padding of the track

function totalWidth() {
  const avail = Math.max(trackWrap.clientWidth - PAD * 2, 120);
  const w = (state.info ? state.info.totalSeconds : 0) * SEC_MIN;
  return Math.max(avail, w);
}

function xOf(t) { return PAD + (t / (state.info?.totalSeconds || 1)) * (totalWidth() - PAD * 2); }
function tOf(x) {
  const rel = (x - PAD) / (totalWidth() - PAD * 2);
  return Math.max(0, Math.min(1, rel)) * (state.info?.totalSeconds || 0);
}

export function rebuild() {
  track.innerHTML = '';
  if (!state.info) return;
  const w = totalWidth();
  track.style.width = `${w}px`;

  // shot blocks
  const scenesCount = state.info.scenes;
  let prevScene = -1;
  for (const rec of state.info.shotList) {
    if (rec.scene !== prevScene && prevScene !== -1) {
      const gap = document.createElement('div');
      gap.className = 'scene-gap';
      gap.style.left = `${xOf(rec.start) - 2}px`;
      track.appendChild(gap);
    }
    prevScene = rec.scene;

    const place = placeOf(rec);
    const blk = document.createElement('div');
    blk.className = 'shot-block';
    blk.dataset.idx = rec.idx;
    blk.style.left = `${xOf(rec.start)}px`;
    blk.style.width = `${Math.max(10, xOf(rec.start + rec.seconds) - xOf(rec.start) - 1)}px`;
    blk.style.background = place?.floor || '#888';
    blk.title = `shot ${rec.idx + 1} — ${rec.camera} (${rec.seconds}s, ${place?.name || rec.place})`;
    const lbl = document.createElement('span');
    lbl.className = 'lbl';
    lbl.textContent = rec.camera;
    blk.appendChild(lbl);
    if (rec.transition === 'dip') {
      const m = document.createElement('i');
      m.className = 'dip-mark';
      blk.appendChild(m);
    }
    blk.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      select(rec.scene, rec.shot, true);
    });
    track.appendChild(blk);
  }

  rebuildRuler();
  movePlayhead();
  paintSelection();
}

function placeOf(rec) {
  const doc = state.doc;
  if (!doc) return null;
  const scene = doc.scenes[rec.scene];
  const shot = scene && scene.shots[rec.shot];
  return shot ? shot.place : null;
}

function rebuildRuler() {
  ruler.innerHTML = '';
  const total = state.info.totalSeconds;
  if (total <= 0) return;
  const step = niceStep(total);
  for (let s = 0; s <= total + 1e-9; s += step) {
    const tick = document.createElement('span');
    tick.textContent = Number.isInteger(s) ? `${s}s` : s.toFixed(1);
    tick.style.left = `${xOf(s)}px`;
    ruler.appendChild(tick);
  }
}

function niceStep(total) {
  const targets = [1, 2, 5, 10, 15, 30, 60];
  // aim for ~8 ticks given the track width
  const pxPerSec = (totalWidth() - PAD * 2) / total;
  for (const t of targets) if (pxPerSec * t >= 70) return t;
  return targets[targets.length - 1];
}

export function movePlayhead() {
  playhead.style.left = `${xOf(state.t)}px`;
}

function paintSelection() {
  for (const blk of track.querySelectorAll('.shot-block')) {
    const rec = state.info.shotList[+blk.dataset.idx];
    const sel = state.sel && rec && rec.scene === state.sel.scene && rec.shot === state.sel.shot;
    blk.classList.toggle('selected', !!sel);
  }
}

// ---------- scrubbing ----------

let scrubbing = false;

function pointerT(e) {
  const rect = track.getBoundingClientRect();
  return tOf(e.clientX - rect.left);
}

trackWrap.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  scrubbing = true;
  trackWrap.setPointerCapture(e.pointerId);
  seek(pointerT(e));
});
trackWrap.addEventListener('pointermove', (e) => {
  if (scrubbing) seek(pointerT(e));
});
trackWrap.addEventListener('pointerup', () => { scrubbing = false; });
trackWrap.addEventListener('pointercancel', () => { scrubbing = false; });

ruler.addEventListener('pointerdown', (e) => {
  const rect = track.getBoundingClientRect();
  seek(tOf(e.clientX - rect.left));
});

window.addEventListener('resize', () => { rebuild(); });

on('time', movePlayhead);
on('selection', paintSelection);
on('project', rebuild);
