// User preset library: localStorage-backed CRUD plus file download/upload.
//
// Each saved preset is a diff from defaultState() (only fields that differ),
// paired with a serialized LFO snapshot. The diff shape matches the existing
// Partial<State> built-ins in presets.ts, so once you collect a few "cool"
// saves the keys present across them tell you which params actually matter.

import type { State } from "./State";
import { defaultState } from "./State";
import { LfoBank, type SerializedLfoState } from "./Lfo";
import {
  applyPresetObject,
  diffFromDefaults,
  resetToDefaults,
  PRESETS,
} from "./presets";

const STORAGE_KEY = "waaaves.presetLibrary.v1";
const CURRENT_SCHEMA_VERSION = 1;

export interface PresetFile {
  schemaVersion: number;
  name: string;
  savedAt: string; // ISO 8601
  stateDiff: Partial<State>;
  lfos: SerializedLfoState;
}

type Library = Record<string, PresetFile>;

export class PresetExistsError extends Error {
  constructor(public presetName: string) {
    super(`Preset "${presetName}" already exists`);
    this.name = "PresetExistsError";
  }
}

function readLibrary(): Library {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed as Library;
    return {};
  } catch {
    return {};
  }
}

function writeLibrary(lib: Library): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lib));
  } catch (e) {
    const msg = (e as Error).message ?? String(e);
    // eslint-disable-next-line no-alert
    alert(`Failed to save preset library: ${msg}`);
    throw e;
  }
}

export function listSaved(): string[] {
  return Object.keys(readLibrary()).sort((a, b) => a.localeCompare(b));
}

export function loadEntry(name: string): PresetFile | null {
  return readLibrary()[name] ?? null;
}

export function hasSaved(name: string): boolean {
  return name in readLibrary();
}

export function saveNamed(
  name: string,
  state: State,
  lfo: LfoBank,
  opts: { overwrite?: boolean } = {},
): PresetFile {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Preset name is required");
  const lib = readLibrary();
  if (lib[trimmed] && !opts.overwrite) throw new PresetExistsError(trimmed);
  const entry: PresetFile = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    name: trimmed,
    savedAt: new Date().toISOString(),
    stateDiff: diffFromDefaults(state),
    lfos: lfo.serialize(),
  };
  lib[trimmed] = entry;
  writeLibrary(lib);
  return entry;
}

export function deleteNamed(name: string): void {
  const lib = readLibrary();
  if (!(name in lib)) return;
  delete lib[name];
  writeLibrary(lib);
}

// Build a fresh known-keys set from a default State. Used to filter unknown
// fields on apply (handles forward/back compat as the schema evolves).
function knownKeysFor(state: State): Set<string> {
  const w = state.width as number;
  const h = state.height as number;
  return new Set(Object.keys(defaultState(w, h)));
}

// Apply a saved preset over defaults: reset → apply diff → restore LFOs.
// The caller is responsible for re-applying live macro slider values on top
// (so macro positions stay authoritative — see MacroPanel).
export function applyEntry(state: State, lfo: LfoBank, entry: PresetFile): void {
  const known = knownKeysFor(state);
  resetToDefaults(state);
  applyPresetObject(state, entry.stateDiff, known);
  lfo.deserialize(entry.lfos ?? []);
}

function validateFile(obj: unknown): asserts obj is PresetFile {
  if (!obj || typeof obj !== "object") throw new Error("Not a preset file");
  const o = obj as Record<string, unknown>;
  const sv = typeof o.schemaVersion === "number" ? o.schemaVersion : 1;
  if (sv > CURRENT_SCHEMA_VERSION) {
    throw new Error(`Unsupported schemaVersion ${sv} (this build understands up to ${CURRENT_SCHEMA_VERSION})`);
  }
  if (typeof o.name !== "string") throw new Error("Missing 'name'");
  if (!o.stateDiff || typeof o.stateDiff !== "object") throw new Error("Missing 'stateDiff'");
  if (!Array.isArray(o.lfos)) throw new Error("Missing 'lfos' array");
}

export function exportToFile(name: string): void {
  const entry = loadEntry(name);
  if (!entry) {
    // eslint-disable-next-line no-alert
    alert(`No saved preset named "${name}"`);
    return;
  }
  const blob = new Blob([JSON.stringify(entry, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = sanitizeFilename(entry.name) + ".waaaves.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeFilename(s: string): string {
  return s.replace(/[^a-z0-9-_]+/gi, "_").replace(/^_+|_+$/g, "") || "preset";
}

// Read + validate. Returns the parsed entry without saving.
export async function readPresetFile(file: File): Promise<PresetFile> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  validateFile(parsed);
  parsed.schemaVersion = parsed.schemaVersion ?? 1;
  return parsed as PresetFile;
}

// Save an imported preset to the library. Auto-renames to avoid collisions
// with built-in PRESETS keys; for collisions with existing saved entries,
// callers should resolve via overwrite or rename before calling save.
export function importEntry(entry: PresetFile, opts: { overwrite?: boolean } = {}): PresetFile {
  let name = entry.name.trim() || "imported";
  if (name in PRESETS) name = `${name} (imported)`;
  const lib = readLibrary();
  if (lib[name] && !opts.overwrite) throw new PresetExistsError(name);
  const stored: PresetFile = { ...entry, name };
  lib[name] = stored;
  writeLibrary(lib);
  return stored;
}
