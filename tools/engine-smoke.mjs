// tools/engine-smoke.mjs — verifies the committed engine artifacts
// (engine/dinoctor_engine.js + engine/dinoctor_engine_bg.wasm) are healthy.
// No build, no server: Node 18+ instantiates the same wasm the browser runs.
//
//   node tools/engine-smoke.mjs

import init, {
  Studio, version, demo_project_json, new_project_json, new_shot_json,
  new_member_json, new_text_json, move_ids_json, places_json, place_json,
} from '../engine/dinoctor_engine.js';
import fs from 'node:fs';

let failed = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok ' : 'FAIL'}  ${msg}`);
  if (!cond) failed = 1;
};

const bytes = fs.readFileSync(new URL('../engine/dinoctor_engine_bg.wasm', import.meta.url));
await init(new Uint8Array(bytes));
console.log('version():', version());
ok(version().includes('dinoctor'), 'engine reports version');

const studio = new Studio(demo_project_json());
const info = JSON.parse(studio.info_json());
ok(info.scenes === 3, `3 scenes (${info.scenes})`);
ok(info.shots === 15, `15 shots (${info.shots})`);
ok(Math.abs(info.totalSeconds - 61.5) < 1e-9, `61.5 s total (${info.totalSeconds})`);

const beat = JSON.parse(studio.beat_json(1.0));
ok(beat.shot === 0 && beat.distance > 0 && beat.eye.length === 3, 'camera beat evaluates');

const px = studio.render(10.0, 320, 180);
ok(px.length === 320 * 180 * 4, 'render buffer size');
let nonBlack = 0;
for (let i = 0; i < px.length; i += 4) if (px[i] | px[i+1] | px[i+2]) nonBlack++;
ok(nonBlack > px.length / 8, `frame is not black (${nonBlack} px)`);

const flat = JSON.parse(studio.flatten_json(10.0));
ok(flat.cmds >= 4, `draw list issues cmds (${flat.cmds})`);

ok(JSON.parse(new Studio(studio.project_json()).info_json()).shots === 15, 'project round-trips');

const moves = JSON.parse(move_ids_json());
ok(moves.length >= 40, `move registry (${moves.length} moves)`);
ok(JSON.parse(places_json()).length === 11, 'place registry (11)');
ok(JSON.parse(place_json('desert')).id === 'desert', 'place lookup by id');

for (const j of [new_project_json(), new_shot_json(), new_member_json('object', 'tree', 'Tree'), new_text_json('Hi')]) {
  ok(typeof JSON.parse(j) === 'object', 'editor defaults serialize');
}

let threw = false;
try { new Studio('{"scenes":'); } catch { threw = true; }
ok(threw, 'malformed JSON throws a catchable error');

console.log(failed ? '\nSMOKE FAILED' : '\nSMOKE PASSED — committed engine artifacts are good');
process.exit(failed);
