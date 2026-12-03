// io.js — project open/save, frame PNG export, WebM recording, HUD toggle,
// undo button, demo/new boot actions.

import { state, loadProjectJson, clearAutosave, toast, on, undo, play, pause, seek } from './state.js';
import { demo_project_json, new_project_json } from './engine.js';
import { canvasEl } from './view.js';

const fileInput = document.getElementById('file-input');
let recorder = null;
let recChunks = [];

// ---------- project files ----------

document.getElementById('btn-open').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  if (!file) return;
  const text = await file.text();
  if (loadProjectJson(text, { label: `open ${file.name}` })) {
    seek(0);
    toast(`opened ${file.name}`);
  }
});

document.getElementById('btn-save').addEventListener('click', () => {
  if (!state.studio) return;
  const json = state.studio.project_json();
  download(new Blob([json], { type: 'application/json' }), 'dinoctor-project.json');
  toast('project saved');
});

document.getElementById('btn-demo').addEventListener('click', () => {
  if (loadProjectJson(demo_project_json())) {
    clearAutosave();
    seek(0);
    play();
    toast('demo film loaded — "Pip and the Pixel Desert"');
  }
});

document.getElementById('btn-new').addEventListener('click', () => {
  if (!confirm('Start a new empty project? Unsaved changes are lost.')) return;
  if (loadProjectJson(new_project_json())) {
    clearAutosave();
    seek(0);
    toast('new project');
  }
});

document.getElementById('btn-undo').addEventListener('click', () => undo());

// ---------- exports ----------

document.getElementById('btn-png').addEventListener('click', () => {
  const canvas = canvasEl();
  canvas.toBlob((blob) => {
    const frame = String(Math.round(state.t * 30)).padStart(4, '0');
    download(blob, `dinoctor-frame-${frame}.png`);
    toast('frame exported');
  }, 'image/png');
});

// ---------- WebM recording ----------

const recBtn = document.getElementById('btn-webm');
const recDot = document.getElementById('rec-dot');

if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
  recBtn.disabled = true;
  recBtn.title = 'MediaRecorder is not available in this browser';
}

recBtn.addEventListener('click', () => {
  if (state.recording) { stopRecording(); return; }
  const canvas = canvasEl();
  try {
    const stream = canvas.captureStream(60);
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      .find(m => MediaRecorder.isTypeSupported(m)) || '';
    recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 4_000_000 } : undefined);
    recChunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size) recChunks.push(e.data); };
    recorder.onstop = () => {
      const blob = new Blob(recChunks, { type: recorder.mimeType || 'video/webm' });
      download(blob, 'dinoctor-film.webm');
      toast('film recorded (webm)');
    };
    recorder.start(250);
    state.recording = true;
    recBtn.classList.add('toggle-on');
    recBtn.textContent = '⏹ stop rec';
    recDot.hidden = false;
    seek(0);
    play();
    toast('recording — the film plays through once');
  } catch (e) {
    toast(`recording failed: ${e?.message || e}`);
  }
});

function stopRecording() {
  if (recorder && recorder.state !== 'inactive') recorder.stop();
  state.recording = false;
  recBtn.classList.remove('toggle-on');
  recBtn.textContent = 'Record WebM';
  recDot.hidden = true;
  pause();
}

on('reached-end', () => { if (state.recording) setTimeout(stopRecording, 300); });

// ---------- camera HUD ----------

const hudBtn = document.getElementById('btn-hud');
hudBtn.addEventListener('click', () => {
  state.hud = !state.hud;
  hudBtn.classList.toggle('toggle-on', state.hud);
  document.getElementById('cam-hud').hidden = !state.hud;
});

// ---------- helpers ----------

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
