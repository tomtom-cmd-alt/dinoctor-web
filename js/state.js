// state.js — the document store. JavaScript owns the project JSON document;
// the wasm Studio instance is (re)created from it on every change, so the
// engine stays authoritative for sampling, normalization and rendering.

import { Studio } from './engine.js';

const listeners = new Map();

export const state = {
  wasmReady: false,
  doc: null,            // normalized project (plain JS object)
  studio: null,         // wasm Studio — the engine
  info: null,           // parsed info_json: shot list, totals
  moves: [],            // camera move registry
  places: [],           // place registry summaries
  t: 0,                 // playhead, seconds
  playing: false,
  speed: 1,
  loop: false,
  res: 640,             // internal render width (16:9)
  hud: false,           // camera HUD on/off
  sel: null,            // selection {scene, shot} indices
  undoStack: [],        // JSON snapshots
  undoLabel: '',
  recording: false,
  fps: 0,
  engineMs: 0,
};

export function on(name, fn) {
  if (!listeners.has(name)) listeners.set(name, new Set());
  listeners.get(name).add(fn);
}
export function emit(name, arg) {
  const set = listeners.get(name);
  if (set) for (const fn of set) fn(arg);
}

// ---------- undo ----------

const UNDO_MAX = 50;

function snapshot(label) {
  state.undoStack.push({ label, json: JSON.stringify(state.doc) });
  if (state.undoStack.length > UNDO_MAX) state.undoStack.shift();
  emit('undo-depth', state.undoStack.length);
}

export function undo() {
  const snap = state.undoStack.pop();
  if (!snap) return false;
  const keep = state.sel; // keep the editor anchored on the same shot
  loadProjectJson(snap.json, { keepHistory: false, silent: true });
  if (keep && state.doc && state.doc.scenes[keep.scene]?.shots?.[keep.shot] !== undefined) {
    state.sel = keep;
    emit('selection');
  }
  emit('undo-depth', state.undoStack.length);
  toast(`undo: ${snap.label}`);
  autosave(); // keep localStorage in sync so a reload cannot resurrect the edit
  return true;
}

// ---------- project lifecycle ----------

/**
 * Parse + normalize + activate a project JSON string.
 * (Studio::new validates and normalize() fixes missing fields, so the
 * editor always works on the engine's canonical form.)
 */
export function loadProjectJson(json, opts = {}) {
  const { keepHistory = false, silent = false, label = 'edit' } = opts;
  let studio;
  try {
    studio = new Studio(json);
  } catch (e) {
    toast(`cannot load project: ${e?.message || e}`);
    return false;
  }
  if (keepHistory) snapshot(label);
  state.doc = JSON.parse(studio.project_json());
  state.studio = studio;
  state.info = JSON.parse(studio.info_json());
  state.t = Math.min(state.t, state.info.totalSeconds);
  state.sel = null;
  emit('project');
  if (!silent) autosave();
  return true;
}

export function mutate(label, fn) {
  if (!state.doc) return;
  snapshot(label);
  fn(state.doc);
  reloadEngine();
  autosave();
}

/** Re-run the doc through the engine after an in-place edit. */
export function reloadEngine() {
  try {
    state.studio = new Studio(JSON.stringify(state.doc));
    state.doc = JSON.parse(state.studio.project_json());
    state.info = JSON.parse(state.studio.info_json());
    state.t = Math.min(state.t, state.info.totalSeconds);
    emit('project');
  } catch (e) {
    toast(`edit rejected by engine: ${e?.message || e}`);
    undo();
  }
}

// ---------- navigation ----------

export function seek(t, clamp = true) {
  const total = state.info ? state.info.totalSeconds : 0;
  state.t = clamp ? Math.max(0, Math.min(total, t)) : t;
  emit('time');
}

export function play() {
  if (!state.info || state.info.totalSeconds <= 0) return;
  if (state.t >= state.info.totalSeconds - 1e-9) state.t = 0;
  state.playing = true;
  emit('play-state');
}
export function pause() {
  state.playing = false;
  emit('play-state');
}
export function togglePlay() { if (state.playing) pause(); else play(); }

export function select(scene, shot, seekToStart = true) {
  state.sel = { scene, shot };
  if (seekToStart && state.info) {
    const rec = state.info.shotList.find(r => r.scene === scene && r.shot === shot);
    if (rec) seek(rec.start);
  }
  emit('selection');
}

/** Which shot is under global time t. */
export function shotAt(t) {
  const list = state.info ? state.info.shotList : [];
  for (const r of list) if (t < r.start + r.seconds) return r;
  return list[list.length - 1] || null;
}

// ---------- persistent bits ----------

const LS_KEY = 'dinoctor-web:project';

let autosaveTimer = 0;
function autosave() {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    try {
      if (state.doc) localStorage.setItem(LS_KEY, JSON.stringify(state.doc));
    } catch { /* storage full or blocked — ignore */ }
  }, 400);
}

export function takeAutosave() {
  try { return localStorage.getItem(LS_KEY); } catch { return null; }
}
export function clearAutosave() {
  try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
}

// ---------- tiny toast (also imported by other modules) ----------

let toastTimer = 0;
export function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  const st = document.getElementById('st-msg');
  if (st) st.textContent = msg;
}

// ---------- static registries ----------

import { move_ids_json, places_json } from './engine.js';
export function loadRegistries() {
  state.moves = JSON.parse(move_ids_json());
  state.places = JSON.parse(places_json());
}
