# Dinoctor Web — the scene builder, ported to your browser

**▶ Live: <https://tomtom-cmd-alt.github.io/dinoctor-web/>**

A **full web port of the Dinoctor 0.4.8 cinematic scene builder**. The entire
engine — places, keyframes, splines, 87 camera moves, the toon renderer — was
re-written function-by-function in Rust, compiled to WebAssembly, and wrapped
in a zero-build static web app. It runs at **60 fps** in any modern browser,
entirely client-side, and deploys to **GitHub Pages with a single click**.

![screenshot](docs/screenshot.png)

## What is this

| | |
|---|---|
| **Engine** | Rust (`dinoctor-core` + `dinoctor-render`), ~6,000 lines, compiled to `engine/dinoctor_engine_bg.wasm` (1.0 MB) |
| **App** | Hand-written ES modules — no framework, no bundler, no build step |
| **Hot path** | ~1–4 ms of engine time per frame at 640×360 (the 60 fps budget is 16.7 ms) |
| **State** | Your project lives in the page; edits go through the engine for validation; autosaved to `localStorage` |

Features:

- **Player** — 60 fps playback of a film of scenes/shots, play/pause (Space),
  frame stepping (←/→), loop, 0.25×–2× speed, scrubbing on the timeline
- **Editor** — camera move (all 87 verified moves), place (11 built-in sets),
  shot length, strength, handheld wiggle, dip/cut transitions, lens blur,
  cast (characters + props), text bubbles with color, add/duplicate/reorder/
  delete shots and scenes, undo (Ctrl+Z)
- **Camera HUD** — live camera beat (x/y/z, distance, height, angle, roll, eye)
- **Exports** — project `.json` (round-trips with the desktop app schema),
  frame PNG, whole-film **WebM** recording
- **Perf meter** — fps, engine milliseconds, and a live share-of-budget bar

## Run it

Any static file server works (a `file://` double-click won't — browsers block
fetching the `.wasm` over `file://`):

```bash
cd dinoctor-web
python3 -m http.server 8080
# open http://localhost:8080/
```

## Deploy on GitHub Pages (fork-and-go)

This repo contains **only static files** — no CI, no Node, no build. To host
your own copy:

1. **Fork** this repository (or push this folder to a new repo).
2. In the repo: **Settings → Pages → Source: Deploy from a branch**.
3. Pick **main / (root)** and press **Save**.
4. Your studio is live at `https://<user>.github.io/<repo>/` — the app is
   base-path aware (see `404.html` and the relative engine URLs), so it works
   both as a *project site* and as a *user/organization site*.

`.nojekyll` is included so GitHub serves the `engine/` and `js/` folders
untouched. No workflow file is needed; if you prefer deploying through
GitHub Actions instead of branch deployment, any "upload static folder"
Pages action will work.

## Repo layout

```
index.html            app shell (viewport, timeline, inspector, transport)
404.html              routes stray URLs back to the app (Pages project sites)
.nojekyll             disables GitHub's Jekyll processing
css/app.css           studio theme — zero external assets or fonts
js/
  main.js             boot: wasm init, session restore, wiring
  engine.js           thin loader for the wasm-bindgen glue
  state.js            document store: mutate → engine re-validate → undo
  view.js             canvas blit (RGBA → ImageData) + HUD + perf meters
  timeline.js         ruler, shot blocks, playhead scrubbing
  scenes.js           scene/shot sidebar
  inspector.js        the shot editor (all fields, cast, texts, ops)
  transport.js        rAF playback loop + keyboard map + status bar
  io.js               open/save, PNG export, WebM recording
  uid.js              id generator matching the engine's uid() shape
engine/
  dinoctor_engine.js    wasm-bindgen 0.2.130 glue (--target web)
  dinoctor_engine_bg.wasm  the Rust engine, release profile
projects/demo-project.json   the demo film as a plain file
tools/engine-smoke.mjs       node smoke test for the committed engine (no build)
docs/screenshot.png
```

## Test the engine

No build needed — Node 18+ runs the same wasm the browser runs:

```bash
node tools/engine-smoke.mjs
```

20 assertions: boot, demo film totals, camera beats, RGBA render pipeline,
draw-list flatten, project round-trip, the 87-move and 11-place registries,
and malformed-input handling.

## Rebuilding the engine from Rust

The wasm binary is committed so the site needs no toolchain. If you have the
Rust sources and want to regenerate it:

```bash
rustup target add wasm32-unknown-unknown
cargo build --release -p dinoctor-wasm --target wasm32-unknown-unknown
wasm-bindgen --target web --out-name dinoctor_engine \
  target/wasm32-unknown-unknown/release/dinoctor_wasm.wasm --out-dir engine
```

(pinned `wasm-bindgen = 0.2.130` — the CLI version must match exactly.)

## Relation to the official Dinoctor app

This is a **clean-room port**: the engine here was re-implemented from a
function-by-function analysis of Dinoctor 0.4.8 and contains none of the
original app's code, assets, or bundled binaries. Project JSON files follow
the same schema, so scenes round-trip. It is not an official product and is
not affiliated with the original authors.

## License

MIT — see [LICENSE](LICENSE). The Rust engine and this web app are original
clean-room implementations.
