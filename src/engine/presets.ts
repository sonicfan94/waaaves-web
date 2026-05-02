// Named "Look" presets — each is a partial State that overlays the default.
// Pick from the dropdown in the macro UI.

import type { State, Vec3, Vec4 } from "./State";
import { defaultState } from "./State";

export type Preset = Partial<State>;

// Fields derived from the canvas size or otherwise runtime-only.
// They live in defaultState() purely as a function of width/height and must
// never round-trip through saved presets.
export const EXCLUDED_FROM_DIFF = new Set<string>([
  "width", "height", "inverseWidth", "inverseHeight",
  "ch1Dimensions", "ch1AspectRatio", "ch1Center",
  "ch2Dimensions", "ch2AspectRatio", "ch2Center",
]);

function valuesEqual(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }
  return a === b;
}

// Build a Partial<State> containing only fields that differ from defaultState().
// Vec arrays are deep-compared and deep-cloned on emit.
export function diffFromDefaults(state: State): Partial<State> {
  const w = state.width as number;
  const h = state.height as number;
  const def = defaultState(w, h);
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(state)) {
    if (EXCLUDED_FROM_DIFF.has(k)) continue;
    const v = (state as Record<string, unknown>)[k];
    const d = (def as Record<string, unknown>)[k];
    if (!valuesEqual(v, d)) {
      out[k] = Array.isArray(v) ? [...(v as number[])] : v;
    }
  }
  return out as Partial<State>;
}

// Apply an arbitrary Partial<State> by mutating in place.
// Optional knownKeys filter drops unknown fields (forward/back compat) with a warn.
export function applyPresetObject(
  state: State,
  p: Partial<State>,
  knownKeys?: Set<string>,
): void {
  for (const k of Object.keys(p)) {
    if (knownKeys && !knownKeys.has(k)) {
      // eslint-disable-next-line no-console
      console.warn(`[preset] dropping unknown key: ${k}`);
      continue;
    }
    const v = (p as Record<string, unknown>)[k];
    (state as Record<string, unknown>)[k] = Array.isArray(v) ? [...v] as unknown as number[] : v;
  }
}

// Reset all non-excluded fields back to defaults, preserving canvas-derived ones.
export function resetToDefaults(state: State): void {
  const w = state.width as number;
  const h = state.height as number;
  const def = defaultState(w, h);
  for (const k of Object.keys(def)) {
    if (EXCLUDED_FROM_DIFF.has(k)) continue;
    const v = (def as Record<string, unknown>)[k];
    (state as Record<string, unknown>)[k] = Array.isArray(v) ? [...v] as unknown as number[] : v;
  }
}

export const PRESETS: Record<string, Preset> = {
  Calm: {
    fb0Mix: 0.35,
    fb0_rescale: [0, 0, 0.985] as Vec3,
    fb0Rotate: 0.005,
    fb0KaleidoscopeSegments: 0,
    fb0HsbOffset: [0.001, 0, 0] as Vec3,
    blur_amount: 0.15,
    blur_radius: 1.5,
    sharpen_amount: 0,
  },

  Smear: {
    fb0Mix: 0.85,
    fb0_rescale: [4, 0, 0.995] as Vec3,
    fb0Rotate: 0.0,
    fb0FisheyeAmount: 0.0,
    blur_amount: 0.4,
    blur_radius: 4,
    sharpen_amount: 0.0,
  },

  "Echo Chamber": {
    fb0Mix: 0.65,
    fb0DelayAmount: 8,
    fb0_rescale: [0, 0, 0.93] as Vec3,
    fb0Rotate: 0.04,
    fb0KaleidoscopeSegments: 0,
    fb0HsbOffset: [0.02, 0, 0] as Vec3,
    fb1Mix: 0.25,
    fb1DelayAmount: 18,
    fb1_rescale: [0, 0, 1.07] as Vec3,
    fb1Rotate: -0.03,
    blur_amount: 0.1,
    blur_radius: 2,
  },

  Cathode: {
    fb0Mix: 0.5,
    fb0_rescale: [0, 0, 0.99] as Vec3,
    fb0HsbOffset: [0.04, 0.1, 0.02] as Vec3,
    fb0HsbAttenuate: [1.05, 1.4, 1.0] as Vec3,
    fb0ColorQuantize: [128, 6, 8] as Vec3,
    fb0ColorQuantizeDenom: [1/128, 1/6, 1/8] as Vec3,
    fb0ColorQuantizeMix: [0, 0.6, 0.6] as Vec3,
    fb0BrightDitherMix: 0.4,
    fb0BrightDitherAmount: 4,
    sharpen_amount: 0.4,
    sharpen_radius: 1.2,
    sharpen_boost: 0.05,
  },

  "Fractal Soup": {
    fb0Mix: 0.7,
    fb0KaleidoscopeSegments: 8,
    fb0KaleidoscopeSlice: 0,
    fb0_rescale: [0, 0, 0.97] as Vec3,
    fb0Rotate: 0.03,
    fb0FisheyeAmount: 0.05,
    fb0HsbOffset: [0.005, 0, 0] as Vec3,
    fb0ShearMatrix: [1, 0.05, -0.05, 1] as Vec4,
    blur_amount: 0.1,
    sharpen_amount: 0.2,
  },

  Strobe: {
    fb0Mix: 0.55,
    fb0HsbInvert: [0, 0, 1] as Vec3,
    fb0_rescale: [0, 0, 1.01] as Vec3,
    fb0Rotate: 0.01,
    fb0SpiralAmount: 0.05,
    fb0SpiralAngle: 1.0,
    blur_amount: 0,
    sharpen_amount: 0.6,
    sharpen_boost: 0.1,
  },
};

// Apply a built-in preset by mutating the live state in place.
export function applyPreset(state: State, name: string) {
  const p = PRESETS[name];
  if (!p) return;
  applyPresetObject(state, p);
}
