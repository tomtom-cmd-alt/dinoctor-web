// scenes.js — the scene/shot sidebar.

import { state, select, mutate, toast, on } from './state.js';
import { new_shot_json, new_member_json } from './engine.js';
import { uid } from './uid.js';

const listEl = document.getElementById('scene-list');

export function rebuild() {
  listEl.innerHTML = '';
  if (!state.doc) return;

  state.doc.scenes.forEach((scene, si) => {
    const block = document.createElement('div');
    block.className = 'scene-block';

    const head = document.createElement('div');
    head.className = 'scene-head';
    const name = document.createElement('span');
    name.className = 'scene-name';
    name.textContent = scene.name || `Scene ${si + 1}`;
    name.title = 'click to rename';
    name.style.cursor = 'text';
    name.addEventListener('click', () => editSceneName(si));
    head.appendChild(name);
    const meta = document.createElement('span');
    meta.textContent = `${scene.shots.length}·${sceneSeconds(scene).toFixed(0)}s`;
    head.appendChild(meta);
    const del = document.createElement('button');
    del.className = 'btn btn-small btn-danger';
    del.textContent = '×';
    del.title = 'Delete this scene';
    del.addEventListener('click', () => deleteScene(si));
    head.appendChild(del);
    block.appendChild(head);

    scene.shots.forEach((shot, oi) => {
      const row = document.createElement('div');
      row.className = 'shot-row';
      const idx = document.createElement('span');
      idx.className = 'shot-idx';
      idx.textContent = `${si + 1}.${oi + 1}`;
      const sw = document.createElement('span');
      sw.className = 'swatch';
      sw.style.background = shot.place?.floor || '#888';
      const move = document.createElement('span');
      move.className = 'shot-move';
      move.textContent = shot.camera;
      move.title = shot.place?.name || '';
      const len = document.createElement('span');
      len.className = 'shot-len';
      len.textContent = `${shot.seconds}s`;
      row.append(idx, sw, move, len);
      row.addEventListener('click', () => select(si, oi, true));
      block.appendChild(row);
    });

    const add = document.createElement('button');
    add.className = 'btn btn-small';
    add.style.margin = '4px 0 0 14px';
    add.textContent = '+ shot';
    add.addEventListener('click', () => addShot(si));
    block.appendChild(add);

    listEl.appendChild(block);
  });

  paintSelection();
}

function paintSelection() {
  for (const row of listEl.querySelectorAll('.shot-row')) {
    const [si, oi] = row.dataset.key?.split(',').map(Number) || [];
    const sel = state.sel && si === state.sel.scene && oi === state.sel.shot;
    row.classList.toggle('selected', !!sel);
  }
}

// store keys when building rows (lightweight — set after creation)
const _origRebuild = rebuild;
export function rebuildWithKeys() {
  _origRebuild();
  let i = 0;
  for (const row of listEl.querySelectorAll('.shot-row')) {
    const rec = state.info.shotList[i++];
    if (rec) row.dataset.key = `${rec.scene},${rec.shot}`;
  }
}

function sceneSeconds(scene) {
  return scene.shots.reduce((a, s) => a + s.seconds, 0);
}

function editSceneName(si) {
  const scene = state.doc.scenes[si];
  const name = prompt('Scene name', scene.name || `Scene ${si + 1}`);
  if (name === null) return;
  mutate('rename scene', (doc) => { doc.scenes[si].name = name.trim() || `Scene ${si + 1}`; });
}

function deleteScene(si) {
  if (state.doc.scenes.length <= 1) { toast('a project needs at least one scene'); return; }
  if (!confirm(`Delete scene ${si + 1} and its shots?`)) return;
  mutate('delete scene', (doc) => { doc.scenes.splice(si, 1); });
  toast('scene deleted');
}

export function addScene() {
  mutate('add scene', (doc) => {
    doc.scenes.push({
      id: uid('scene'),
      name: `Scene ${doc.scenes.length + 1}`,
      shots: [JSON.parse(new_shot_json())],
    });
  });
  const si = state.doc.scenes.length - 1;
  select(si, 0, false);
  toast('scene added');
}

function addShot(si) {
  mutate('add shot', (doc) => {
    const scene = doc.scenes[si];
    // inherit the last shot's place so new shots fit the scene
    const last = scene.shots[scene.shots.length - 1];
    const shot = JSON.parse(new_shot_json());
    if (last?.place) shot.place = last.place;
    if (last?.cast?.length) shot.cast = [JSON.parse(new_member_json('character', 'rabbit', 'Rabbit'))];
    scene.shots.push(shot);
  });
  const scene = state.doc.scenes[si];
  select(si, scene.shots.length - 1, false);
  toast('shot added');
}

document.getElementById('btn-add-scene').addEventListener('click', addScene);

on('project', rebuildWithKeys);
on('selection', () => {
  for (const row of listEl.querySelectorAll('.shot-row')) {
    const [si, oi] = (row.dataset.key || '').split(',').map(Number);
    row.classList.toggle('selected', state.sel && si === state.sel.scene && oi === state.sel.shot);
  }
});
