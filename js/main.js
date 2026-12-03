// main.js — boots the wasm engine, restores the last session (or the demo
// film), and wires the modules together.

import { boot, version, demo_project_json } from './engine.js';
import { state, loadProjectJson, loadRegistries, takeAutosave, seek, play, on, toast } from './state.js';
import { setResolution } from './view.js';
import { rebuildWithKeys } from './scenes.js';
import { rebuild as rebuildInspector } from './inspector.js';
import { rebuild as rebuildTimeline } from './timeline.js';
import { startLoop } from './transport.js';
import './io.js';

async function main() {
  const verEl = document.getElementById('engine-version');
  try {
    await boot();
  } catch (e) {
    verEl.textContent = 'engine failed to load';
    document.getElementById('st-msg').textContent = `wasm load error: ${e?.message || e}`;
    return;
  }
  state.wasmReady = true;
  verEl.textContent = version();
  verEl.title = version();
  document.getElementById('st-msg').textContent = 'engine ready';

  loadRegistries();

  // restore the autosaved session, else load + play the demo film
  const saved = takeAutosave();
  let loaded = false;
  if (saved) {
    loaded = loadProjectJson(saved, { silent: true });
    if (loaded) toast('restored your last session');
  }
  if (!loaded) {
    loadProjectJson(demo_project_json(), { silent: true });
    seek(0);
    play();
  }

  // first paint + layout
  setResolution(state.res);
  rebuildWithKeys();
  rebuildInspector();
  rebuildTimeline();
  startLoop();
}

on('project', () => {
  // timeline + sidebar listen on their own; nothing else to do here
});

main();
