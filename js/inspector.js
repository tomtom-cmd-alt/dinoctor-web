// inspector.js — edit the selected shot. All edits go through state.mutate
// so the engine re-validates, the timeline rebuilds, and undo works.

import { state, mutate, select, toast, on, undo } from './state.js';
import { new_member_json, new_text_json, place_json } from './engine.js';
import { uid } from './uid.js';

const body = document.getElementById('inspector-body');
const idEl = document.getElementById('inspector-id');

const OBJECT_REFS = ['tree', 'rock', 'bush', 'fence'];
const TRANSITIONS = ['cut', 'dip'];

export function rebuild() {
  if (!state.sel || !state.doc) {
    body.innerHTML = '<p id="inspector-empty" class="dim">Select a shot in the scene list or the timeline to edit it.</p>';
    idEl.textContent = '';
    return;
  }
  const { scene: si, shot: oi } = state.sel;
  const scene = state.doc.scenes[si];
  const shot = scene && scene.shots[oi];
  if (!shot) { state.sel = null; return rebuild(); }

  idEl.textContent = shot.id || '';
  body.innerHTML = '';

  addSection('cinematography', null);
  addRow(body, cameraRow(shot, si, oi));
  addRow(body, placeRow(shot, si, oi));
  addRow(body, numberRow(shot, si, oi, 'seconds', 'length (seconds)', 0.5, 60, 0.5));
  addRow(body, rangeRow(shot, si, oi, 'strength', 'strength', 0, 100, 1));
  addRow(body, rangeRow(shot, si, oi, 'wiggle', 'handheld wiggle', 0, 3, 0.1));
  addRow(body, selectRow(shot, si, oi, ['cut', 'dip'], 'transition', 'transition'));
  addRow(body, rangeRow(shot, si, oi, 'lensBlur', 'lens blur', 0, 8, 0.1, shot.lens));

  addSection('cast', {
    label: '+ character',
    fn: () => addMember('character', 'rabbit', 'Rabbit'),
  }, {
    label: '+ prop',
    fn: () => addMember('object', OBJECT_REFS[0], OBJECT_REFS[0][0].toUpperCase() + OBJECT_REFS[0].slice(1)),
  });
  const castList = el('div');
  body.appendChild(castList);
  (shot.cast || []).forEach((m, mi) => castList.appendChild(memberRow(shot, si, oi, m, mi)));

  addSection('texts', { label: '+ text', fn: () => addText(shot, si, oi) });
  const textList = el('div');
  body.appendChild(textList);
  (shot.texts || []).forEach((tx, ti) => textList.appendChild(textRow(shot, si, oi, tx, ti)));

  addSection('shot', null);
  const ops = el('div');
  ops.className = 'btn-row';
  const mk = (label, title, fn, cls = 'btn btn-small') => {
    const b = el('button');
    b.className = cls; b.textContent = label; b.title = title;
    b.addEventListener('click', fn);
    ops.appendChild(b);
  };
  mk('duplicate', 'Duplicate this shot', () => duplicateShot(si, oi));
  mk('move up', 'Move one shot earlier', () => moveShot(si, oi, -1));
  mk('move down', 'Move one shot later', () => moveShot(si, oi, +1));
  mk('delete', 'Delete this shot', () => deleteShot(si, oi), 'btn btn-small btn-danger');
  body.appendChild(ops);

  addSection('place', null);
  body.appendChild(placeSummary(shot));
}

// ---------- generic field builders ----------

function el(tag) { return document.createElement(tag); }

function addRow(parent, row) { parent.appendChild(row); }

function addSection(title, ...buttons) {
  const sec = el('div');
  sec.className = 'f-sec';
  const span = el('span');
  span.textContent = title;
  sec.appendChild(span);
  for (const b of buttons) {
    if (!b) continue;
    const btn = el('button');
    btn.className = 'icon-btn';
    btn.textContent = b.label;
    btn.addEventListener('click', b.fn);
    sec.appendChild(btn);
  }
  body.appendChild(sec);
}

function cameraRow(shot, si, oi) {
  const row = el('div');
  row.className = 'f-row';
  const label = el('label');
  label.textContent = 'camera move';
  const sel = el('select');
  for (const m of state.moves) {
    const o = el('option');
    o.value = m; o.textContent = m;
    sel.appendChild(o);
  }
  sel.value = shot.camera;
  if (sel.value !== shot.camera) sel.value = state.moves[0]; // unknown move
  sel.addEventListener('change', () => {
    mutate('camera move', (doc) => { doc.scenes[si].shots[oi].camera = sel.value; });
  });
  row.append(label, sel);
  return row;
}

function placeRow(shot, si, oi) {
  const row = el('div');
  row.className = 'f-row';
  const label = el('label');
  label.textContent = 'place';
  const sel = el('select');
  for (const p of state.places) {
    const o = el('option');
    o.value = p.id; o.textContent = `${p.name} (${p.id})`;
    sel.appendChild(o);
  }
  sel.value = shot.place?.id;
  if (sel.value !== shot.place?.id) sel.value = state.places[0].id;
  sel.addEventListener('change', () => {
    const place = JSON.parse(place_json(sel.value));
    mutate('place', (doc) => { doc.scenes[si].shots[oi].place = place; });
  });
  row.append(label, sel);
  return row;
}

function numberRow(shot, si, oi, key, label, min, max, step) {
  const row = el('div');
  row.className = 'f-row';
  const lab = el('label');
  lab.textContent = label;
  const input = el('input');
  input.type = 'number';
  input.min = min; input.max = max; input.step = step; input.value = shot[key];
  const commit = () => {
    const v = parseFloat(input.value);
    if (Number.isFinite(v)) {
      mutate(label, (doc) => { doc.scenes[si].shots[oi][key] = Math.max(min, Math.min(max, v)); });
    }
  };
  input.addEventListener('change', commit);
  row.append(lab, input);
  return row;
}

function rangeRow(shot, si, oi, key, label, min, max, step, lensLike) {
  const row = el('div');
  row.className = 'f-row';
  const lab = el('label');
  const readout = el('span');
  readout.className = 'dim mono';
  readout.style.cssText = 'float:right;font-size:10px';
  const get = () => (lensLike ? (shot.lens?.[key === 'lensBlur' ? 'blur' : key] ?? 0) : shot[key]);
  const set = (doc, v) => {
    if (lensLike) {
      const s = doc.scenes[si].shots[oi];
      s.lens = s.lens || {};
      s.lens.blur = v;
    } else {
      doc.scenes[si].shots[oi][key] = v;
    }
  };
  lab.textContent = label;
  const input = el('input');
  input.type = 'range';
  input.min = min; input.max = max; input.step = step;
  input.value = get();
  readout.textContent = get();
  input.addEventListener('input', () => { readout.textContent = input.value; });
  input.addEventListener('change', () => {
    const v = parseFloat(input.value);
    if (Number.isFinite(v)) mutate(label, (doc) => set(doc, v));
  });
  row.append(lab, readout, input);
  return row;
}

function selectRow(shot, si, oi, options, key, label) {
  const row = el('div');
  row.className = 'f-row';
  const lab = el('label');
  lab.textContent = label;
  const sel = el('select');
  for (const o_ of options) {
    const o = el('option');
    o.value = o_; o.textContent = o_;
    sel.appendChild(o);
  }
  sel.value = shot[key];
  if (!options.includes(shot[key])) sel.value = options[0];
  sel.addEventListener('change', () => {
    mutate(label, (doc) => { doc.scenes[si].shots[oi][key] = sel.value; });
  });
  row.append(lab, sel);
  return row;
}

// ---------- cast ----------

function memberRow(shot, si, oi, m, mi) {
  const card = el('div');
  card.className = 'list-row';
  const head = el('div');
  head.className = 'row-head';
  const name = el('input');
  name.type = 'text';
  name.value = m.name || '';
  name.style.cssText = 'flex:1;background:var(--bg);border:1px solid var(--line);border-radius:3px;color:var(--text);padding:3px 5px;font-size:11px';
  name.addEventListener('change', () => {
    mutate('rename cast', (doc) => { doc.scenes[si].shots[oi].cast[mi].name = name.value; });
  });
  const del = el('button');
  del.className = 'row-del';
  del.textContent = '×';
  del.title = 'Remove from cast';
  del.addEventListener('click', () => {
    mutate('remove cast', (doc) => { doc.scenes[si].shots[oi].cast.splice(mi, 1); });
  });
  head.append(name, del);

  const grid = el('div');
  grid.className = 'row-body';
  const cell = (labelText, value, min, max, step, key, isX) => {
    const cellEl = el('div');
    const l = el('label');
    l.textContent = labelText;
    const i = el('input');
    i.type = 'number';
    i.value = value; i.min = min; i.max = max; i.step = step;
    i.addEventListener('change', () => {
      const v = parseFloat(i.value);
      if (!Number.isFinite(v)) return;
      mutate('cast position', (doc) => {
        const mem = doc.scenes[si].shots[oi].cast[mi];
        if (key === 'size') mem.size = Math.max(0.2, Math.min(4, v));
        else mem[key] = Math.max(min, Math.min(max, v));
      });
    });
    cellEl.append(l, i);
    return cellEl;
  };
  const kind = el('div');
  const kindLabel = el('label');
  kindLabel.textContent = 'kind';
  const kindSel = el('select');
  for (const r of ['rabbit', ...OBJECT_REFS]) {
    const o = el('option');
    o.value = r; o.textContent = r;
    kindSel.appendChild(o);
  }
  kindSel.value = m.source === 'character' ? 'rabbit' : (m.ref || OBJECT_REFS[0]);
  kindSel.addEventListener('change', () => {
    const v = kindSel.value;
    mutate('cast kind', (doc) => {
      const mem = doc.scenes[si].shots[oi].cast[mi];
      if (v === 'rabbit') { mem.source = 'character'; mem.ref = 'rabbit'; mem.name = mem.name || 'Rabbit'; }
      else { mem.source = 'object'; mem.ref = v; mem.name = v[0].toUpperCase() + v.slice(1); }
    });
  });
  kind.append(kindLabel, kindSel);
  grid.append(
    cell('x', m.x ?? 0, -15, 15, 0.5, 'x'),
    cell('depth z', m.z ?? 0, -10, 4, 0.5, 'z'),
    cell('size', m.size ?? 1, 0.2, 4, 0.1, 'size'),
    kind,
  );
  card.append(head, grid);
  return card;
}

function addMember(source, ref, name) {
  const { scene: si, shot: oi } = state.sel;
  mutate('add cast', (doc) => {
    doc.scenes[si].shots[oi].cast.push(JSON.parse(new_member_json(source, ref, name)));
  });
}

// ---------- texts ----------

function textRow(shot, si, oi, tx, ti) {
  const card = el('div');
  card.className = 'list-row';
  const head = el('div');
  head.className = 'row-head';
  const words = el('input');
  words.type = 'text';
  words.value = tx.words || '';
  words.style.cssText = 'flex:1;background:var(--bg);border:1px solid var(--line);border-radius:3px;color:var(--text);padding:3px 5px;font-size:11px';
  words.addEventListener('change', () => {
    mutate('edit text', (doc) => { doc.scenes[si].shots[oi].texts[ti].words = words.value; });
  });
  const del = el('button');
  del.className = 'row-del';
  del.textContent = '×';
  del.addEventListener('click', () => {
    mutate('remove text', (doc) => { doc.scenes[si].shots[oi].texts.splice(ti, 1); });
  });
  head.append(words, del);

  const grid = el('div');
  grid.className = 'row-body';
  const num = (labelText, key, min, max, step) => {
    const c = el('div');
    const l = el('label');
    l.textContent = labelText;
    const i = el('input');
    i.type = 'number';
    i.value = tx[key] ?? 0; i.min = min; i.max = max; i.step = step;
    i.addEventListener('change', () => {
      const v = parseFloat(i.value);
      if (Number.isFinite(v)) mutate('text position', (doc) => {
        doc.scenes[si].shots[oi].texts[ti][key] = Math.max(min, Math.min(max, v));
      });
    });
    c.append(l, i);
    return c;
  };
  const color = el('div');
  const cl = el('label');
  cl.textContent = 'color';
  const ci = el('input');
  ci.type = 'color';
  ci.value = tx.color || '#FFFFFF';
  ci.addEventListener('change', () => {
    mutate('text color', (doc) => { doc.scenes[si].shots[oi].texts[ti].color = ci.value; });
  });
  color.append(cl, ci);
  grid.append(
    num('x %', 'x', 0, 100, 1),
    num('y %', 'y', 0, 100, 1),
    num('size', 'size', 0.5, 4, 0.1),
    color,
  );
  card.append(head, grid);
  return card;
}

function addText() {
  const { scene: si, shot: oi } = state.sel;
  mutate('add text', (doc) => {
    const t = JSON.parse(new_text_json('New text'));
    doc.scenes[si].shots[oi].texts.push(t);
  });
}

// ---------- shot ops ----------

function duplicateShot(si, oi) {
  mutate('duplicate shot', (doc) => {
    const scene = doc.scenes[si];
    const copy = JSON.parse(JSON.stringify(scene.shots[oi]));
    copy.id = uid('shot');
    scene.shots.splice(oi + 1, 0, copy);
  });
  select(si, oi + 1, false);
  toast('shot duplicated');
}

function moveShot(si, oi, dir) {
  const scene = state.doc.scenes[si];
  const to = oi + dir;
  if (to < 0 || to >= scene.shots.length) return;
  mutate('reorder shot', (doc) => {
    const list = doc.scenes[si].shots;
    const [s] = list.splice(oi, 1);
    list.splice(to, 0, s);
  });
  select(si, to, false);
}

function deleteShot(si, oi) {
  const scene = state.doc.scenes[si];
  if (scene.shots.length <= 1) { toast('a scene needs at least one shot'); return; }
  mutate('delete shot', (doc) => { doc.scenes[si].shots.splice(oi, 1); });
  select(si, Math.min(oi, state.doc.scenes[si].shots.length - 1), false);
  toast('shot deleted');
}

// ---------- place summary ----------

function placeSummary(shot) {
  const p = shot.place || {};
  const box = el('div');
  box.className = 'mono dim';
  box.style.cssText = 'font-size:10px;line-height:1.7';
  const swatches = ['sky', 'horizon', 'floor'].map(k => {
    const s = el('span');
    s.style.cssText = `display:inline-block;width:10px;height:10px;border-radius:2px;background:${p[k] || '#888'};margin:0 3px 0 8px;vertical-align:middle;border:1px solid #0008`;
    return s;
  });
  const line1 = el('div');
  line1.textContent = `${p.name || p.id || '?'} — ${p.dark ? 'night' : 'day'}${p.stars ? ' · stars' : ''}${p.clouds ? ' · clouds' : ''}${p.walls ? ' · walls' : ''}`;
  const line2 = el('div');
  line2.style.marginTop = '4px';
  line2.append('palette sky', swatches[0], 'horizon', swatches[1], 'floor', swatches[2]);
  const line3 = el('div');
  line3.style.marginTop = '4px';
  line3.textContent = `props on set: ${(p.items || []).map(i => i.id).join(', ') || '—'}`;
  box.append(line1, line2, line3);
  return box;
}

on('project', rebuild);
on('selection', rebuild);
