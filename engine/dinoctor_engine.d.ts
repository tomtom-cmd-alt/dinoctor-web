/* tslint:disable */
/* eslint-disable */

/**
 * One loaded Dinoctor project — the whole engine state for the page.
 */
export class Studio {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Camera state + active shot at global time `t` (the 60fps hot path,
     * the same evaluator the desktop player uses).
     */
    beat_json(t: number): string;
    /**
     * The flattened draw list for the frame at time `t` — the same
     * command stream the GPU backend consumes (debug/inspector view).
     */
    flatten_json(t: number): string;
    frame_height(): number;
    /**
     * Width/height of the last rendered frame (0 before the first call).
     */
    frame_width(): number;
    /**
     * Light summary for the UI: totals + one record per shot.
     */
    info_json(): string;
    /**
     * Parse a project JSON (the desktop app's schema) and normalize it.
     */
    constructor(json: string);
    /**
     * The normalized project serialized back out (round-trips exactly).
     */
    project_json(): string;
    /**
     * Rasterize the frame at global time `t` at `w` x `h` (RGBA, row
     * major, no alpha premultiply — ready for `ImageData`). Includes the
     * dip transition fade at shot boundaries, exactly like the desktop
     * renderer. Returns a zero-copy view; consume before the next call.
     */
    render(t: number, w: number, h: number): Uint8Array;
    /**
     * Total film length in seconds.
     */
    total_seconds(): number;
}

/**
 * The built-in demo film: "Pip and the Pixel Desert" — 3 scenes,
 * 15 shots, exercising places, moves, texts, dips, lens blur and bars.
 */
export function demo_project_json(): string;

/**
 * Every verified camera move id (the moves.ts registry).
 */
export function move_ids_json(): string;

/**
 * `newMember(source, ref, name)` defaults.
 */
export function new_member_json(source: string, ref_id: string, name: string): string;

/**
 * `emptyProject()` — one scene, one default shot.
 */
export function new_project_json(): string;

/**
 * `newShot()` defaults (pixel desert, static-medium, Pip the rabbit).
 */
export function new_shot_json(): string;

/**
 * `newText(words)` defaults (bubble preset, pop action).
 */
export function new_text_json(words: string): string;

/**
 * The full place definition (to assign onto a shot when switching places).
 */
export function place_json(id: string): string;

/**
 * Place library summaries: pixel desert + the ten tn-* places.
 */
export function places_json(): string;

/**
 * Log Rust panics to the browser console instead of dying silently.
 */
export function set_panic_hook(): void;

/**
 * Engine identity for the UI status bar.
 */
export function version(): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_studio_free: (a: number, b: number) => void;
    readonly demo_project_json: () => [number, number];
    readonly move_ids_json: () => [number, number];
    readonly new_member_json: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly new_project_json: () => [number, number];
    readonly new_shot_json: () => [number, number];
    readonly new_text_json: (a: number, b: number) => [number, number];
    readonly place_json: (a: number, b: number) => [number, number];
    readonly places_json: () => [number, number];
    readonly set_panic_hook: () => void;
    readonly studio_beat_json: (a: number, b: number) => [number, number];
    readonly studio_flatten_json: (a: number, b: number) => [number, number];
    readonly studio_frame_height: (a: number) => number;
    readonly studio_frame_width: (a: number) => number;
    readonly studio_info_json: (a: number) => [number, number];
    readonly studio_new: (a: number, b: number) => [number, number, number];
    readonly studio_project_json: (a: number) => [number, number];
    readonly studio_render: (a: number, b: number, c: number, d: number) => any;
    readonly studio_total_seconds: (a: number) => number;
    readonly version: () => [number, number];
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
