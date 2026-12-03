// transport.js — the playback loop (requestAnimationFrame), keyboard map,
// transport buttons and the status bar readouts.

import { state, seek, play, pause, togglePlay, emit, on, shotAt, undo } from './state.js';
import { drawFrame, paintPerf, setResolution } from './view.js';
import { movePlayhead } from './timeline.js';

const btnPlay = document.getElementById('btn-play');
const stShot = document.getElementById('st-shot');
const stTime = document.getElementById('st-time');
const stFrame = document.getElementById('st-frame');
const stTotal = document.getElementById('st-total');

let lastTs = 0;
let fpsEma = 0;
let engineEma = 0;

function frame(ts) {
  const dt = Math.min((ts - lastTs) / 1000 || 0, 0.05);
  lastTs = ts;
  if (dt > 0) fpsEma = fpsEma ? fpsEma * 0.9 + (1 / dt) * 0.1 : 1 / dt;

  if (state.studio) {
    if (state.playing) {
      let t = state.t + dt * state.speed;
      const total = state.info.totalSeconds;
      if (t >= total) {
        if (state.loop) t = t % total;
        else { t = total; pause(); emit('reached-end'); }
      }
      state.t = t;
      movePlayhead();
    }
    const engineMs = drawFrame(state.t);
    engineEma = engineEma ? engineEma * 0.9 + engineMs * 0.1 : engineMs;
  }
  requestAnimationFrame(frame);
}

// repaint meters at ~4Hz (cheap DOM)
setInterval(() => {
  paintPerf(fpsEma || 0, engineEma || 0);
  paintStatus();
}, 250);

function paintStatus() {
  if (!state.info) return;
  const shot = shotAt(state.t);
  if (shot) stShot.textContent = `shot ${shot.idx + 1}/${state.info.shots} · ${shot.camera}`;
  stTime.textContent = `${state.t.toFixed(2)} s`;
  stFrame.textContent = `frame ${Math.round(state.t * 30)}`;
  stTotal.textContent = `/ ${state.info.totalFrames} · ${state.info.scenes} scenes`;
}

// ---------- buttons ----------

btnPlay.addEventListener('click', togglePlay);
document.getElementById('btn-start').addEventListener('click', () => seek(0));
document.getElementById('btn-end').addEventListener('click', () => seek(state.info.totalSeconds));

const loopBtn = document.getElementById('btn-loop');
loopBtn.addEventListener('click', () => {
  state.loop = !state.loop;
  loopBtn.classList.toggle('toggle-on', state.loop);
});

document.getElementById('sel-speed').addEventListener('change', (e) => {
  state.speed = parseFloat(e.target.value);
});

document.getElementById('sel-res').addEventListener('change', (e) => {
  setResolution(parseInt(e.target.value, 10));
});

export function setPlayButton() {
  btnPlay.textContent = state.playing ? '❚❚ pause' : '▶ play';
  btnPlay.classList.toggle('toggle-on', state.playing);
}

on('play-state', setPlayButton);
on('reached-end', () => { /* media recorder hooks in io.js */ });

// ---------- keyboard ----------

window.addEventListener('keydown', (e) => {
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'select' || tag === 'textarea' || e.target.isContentEditable) return;
  switch (e.key) {
    case ' ': e.preventDefault(); togglePlay(); break;
    case 'ArrowLeft': e.preventDefault(); seek(state.t - 1 / 30); break;
    case 'ArrowRight': e.preventDefault(); seek(state.t + 1 / 30); break;
    case 'Home': e.preventDefault(); seek(0); break;
    case 'End': e.preventDefault(); seek(state.info.totalSeconds); break;
    case 'z': case 'Z':
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); undo(); }
      break;
  }
});

export function startLoop() {
  lastTs = performance.now();
  requestAnimationFrame(frame);
  setPlayButton();
}
