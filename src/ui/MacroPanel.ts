// Vanilla-DOM "big knob" macro panel. Each slider is a normalized [0,1] value
// that drives a curated bundle of underlying State fields. The full ~400-param
// state is still there — the macros are just convenient mappings for casual use.

import type { State, Vec3 } from "../engine/State";
import type { LoadedMask } from "../engine/MaskLoader";
import { PRESETS, applyPreset } from "../engine/presets";
import type { Recorder } from "../engine/Recorder";
import type { InputSource } from "../engine/InputSource";
import type { Pipeline } from "../engine/Pipeline";
import type { LfoBank } from "../engine/Lfo";
import {
  listSaved,
  loadEntry,
  saveNamed,
  deleteNamed,
  applyEntry,
  exportToFile,
  readPresetFile,
  importEntry,
  hasSaved,
  PresetExistsError,
} from "../engine/PresetLibrary";

interface Macro {
  id: string;
  label: string;
  defaultV: number;
  apply: (v: number, s: State) => void;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!
  ));
}
function escapeAttr(s: string): string {
  return escapeHtml(s);
}

const MACROS: Macro[] = [
  {
    id: "feedback", label: "Feedback", defaultV: 0.55,
    apply: (v, s) => {
      s.fb0Mix = v;
      s.fb1Mix = v > 0.7 ? (v - 0.7) * 1.2 : 0;
    },
  },
  {
    id: "delay", label: "Delay", defaultV: 0.07,
    apply: (v, s) => { s.fb0DelayAmount = Math.round(v * 29); },
  },
  {
    id: "drift", label: "Drift", defaultV: 0.0,
    apply: (v, s) => {
      // Couple X + slight rotation so it feels like motion, not jitter.
      const r = (s as Record<string, unknown>).fb0_rescale as Vec3;
      r[0] = v * 30 - 0; // 0..+30
      r[1] = v * 6;
      s.fb0Rotate = v * 0.04;
    },
  },
  {
    id: "warp", label: "Warp", defaultV: 0.0,
    apply: (v, s) => {
      s.fb0FisheyeAmount = v * 0.12;
      s.fb0SpiralAmount  = v * 0.18;
      s.fb0SpiralAngle   = v * 1.2;
    },
  },
  {
    id: "kaleido", label: "Kaleidoscope", defaultV: 0,
    apply: (v, s) => {
      s.fb0KaleidoscopeSegments = Math.round(v * 12);
      s.fb0KaleidoscopeSlice    = v * 0.5;
    },
  },
  {
    id: "hue", label: "Hue Shift", defaultV: 0,
    apply: (v, s) => {
      const o = (s as Record<string, unknown>).fb0HsbOffset as Vec3;
      o[0] = v * 0.2;
      const a = (s as Record<string, unknown>).ch1HsbAttenuate as Vec3;
      a[0] = v * 0.5;
    },
  },
  {
    id: "pixelate", label: "Pixelate", defaultV: 0,
    apply: (v, s) => {
      if (v <= 0.005) {
        s.ch1PixelSwitch = 0;
      } else {
        s.ch1PixelSwitch = 1;
        // Larger v = chunkier pixels (smaller scale value).
        const px = Math.max(2, Math.round(256 - v * 252));
        s.ch1XPixelScale = px;
        s.ch1YPixelScale = px;
      }
    },
  },
  {
    id: "blur", label: "Blur", defaultV: 0.05,
    apply: (v, s) => {
      s.blur_amount = v;
      s.blur_radius = 0.5 + v * 6;
    },
  },
  {
    id: "sharpen", label: "Sharpen", defaultV: 0,
    apply: (v, s) => {
      s.sharpen_amount = v;
      s.sharpen_boost  = v * 0.15;
      s.sharpen_radius = 1 + v * 2;
    },
  },
  {
    id: "react", label: "Reactivity", defaultV: 0,
    apply: (v, s) => {
      // Wire input brightness → many feedback texmod amounts at once.
      // This is the "alive" knob.
      s.fb0RotateTexmod         = v * 0.05;
      s.fb0FisheyeAmountTexmod  = v * 0.06;
      s.fb0SpiralAmountTexmod   = v * 0.06;
      s.fb0KaleidoscopeSegmentsTexmod = v * 4;
      const off = (s as Record<string, unknown>).fb0HsbOffsetTexmod as Vec3;
      off[0] = v * 0.1;
      const att = (s as Record<string, unknown>).fb0HsbAttenuateTexmod as Vec3;
      att[2] = v * 0.5;
      // Activate ch1 → fb0 texmod source so the brightness signal isn't always 0.
      const logic = (s as Record<string, unknown>).fb0TexmodLogic as [number, number];
      logic[0] = v > 0 ? 1 : 0;
      logic[1] = 0;
    },
  },
];

export interface PanelOpts {
  state: State;
  pipeline: Pipeline;
  input: InputSource;
  recorder: Recorder;
  masks: LoadedMask[];
  whiteTex: WebGLTexture;
  toggleAdvanced: () => void;
  lfo: LfoBank;
}

export function mountPanel(opts: PanelOpts) {
  const { state, pipeline, input, recorder, masks, whiteTex, toggleAdvanced, lfo } = opts;
  const root = document.createElement("div");
  root.id = "panel";
  root.innerHTML = `
    <div class="row top">
      <select id="preset" title="Preset look">
        <option value="">— preset —</option>
        <optgroup label="Built-in" id="preset-builtin">
          ${Object.keys(PRESETS).map((n) => `<option value="b:${n}">${n}</option>`).join("")}
        </optgroup>
        <optgroup label="Saved" id="preset-saved"></optgroup>
      </select>
      <button id="save" title="Save current state as a preset">Save…</button>
      <button id="export" title="Download selected saved preset as JSON" disabled>⬇</button>
      <button id="import" title="Import preset from JSON file">⬆</button>
      <button id="delete" title="Delete selected saved preset" disabled>×</button>
      <input id="preset-file" type="file" accept="application/json,.json" hidden />
      <select id="mask" title="Mask shape">
        <option value="-1">no mask</option>
        ${masks.map((m, i) => `<option value="${i}">${m.name}</option>`).join("")}
      </select>
      <button id="rec" class="rec">● Record</button>
      <button id="reset" title="Reset all macros">Reset</button>
      <button id="source" title="Switch source">Use file…</button>
      <button id="adv" title="Open the full ~400-parameter panel">FULL CONTROLS</button>
      <input id="file" type="file" accept="video/*" hidden />
      <span class="spacer"></span>
      <button id="hide" title="Hide panel (press space to show)">▾</button>
    </div>
    <div class="row sliders" id="sliders">
      ${MACROS.map((m) => `
        <div class="slot">
          <label for="m-${m.id}">${m.label}</label>
          <input id="m-${m.id}" type="range" min="0" max="1" step="0.001" value="${m.defaultV}">
          <span class="val" id="v-${m.id}">${m.defaultV.toFixed(2)}</span>
        </div>
      `).join("")}
    </div>
  `;
  document.body.appendChild(root);

  // Apply all macro defaults once so the engine starts at the slider positions.
  for (const m of MACROS) m.apply(m.defaultV, state);

  // Wire sliders.
  for (const m of MACROS) {
    const inp = document.getElementById("m-" + m.id) as HTMLInputElement;
    const val = document.getElementById("v-" + m.id) as HTMLSpanElement;
    inp.addEventListener("input", () => {
      const v = Number(inp.value);
      val.textContent = v.toFixed(2);
      m.apply(v, state);
    });
  }

  // Preset dropdown (built-in + saved). Values are prefixed: "b:Name" / "s:Name".
  const presetEl = document.getElementById("preset") as HTMLSelectElement;
  const exportBtn = document.getElementById("export") as HTMLButtonElement;
  const deleteBtn = document.getElementById("delete") as HTMLButtonElement;

  function reapplyMacros() {
    for (const m of MACROS) {
      const inp = document.getElementById("m-" + m.id) as HTMLInputElement;
      m.apply(Number(inp.value), state);
    }
  }

  function refreshPresetDropdown(selectValue?: string) {
    const savedGroup = document.getElementById("preset-saved") as HTMLOptGroupElement;
    const names = listSaved();
    savedGroup.innerHTML = names
      .map((n) => `<option value="s:${escapeAttr(n)}">${escapeHtml(n)}</option>`)
      .join("");
    if (selectValue !== undefined) presetEl.value = selectValue;
    updatePresetButtonState();
  }

  function updatePresetButtonState() {
    const isSaved = presetEl.value.startsWith("s:");
    exportBtn.disabled = !isSaved;
    deleteBtn.disabled = !isSaved;
  }

  presetEl.addEventListener("change", () => {
    updatePresetButtonState();
    const v = presetEl.value;
    if (!v) return;
    if (v.startsWith("b:")) {
      applyPreset(state, v.slice(2));
      reapplyMacros();
    } else if (v.startsWith("s:")) {
      const name = v.slice(2);
      const entry = loadEntry(name);
      if (!entry) return;
      applyEntry(state, lfo, entry);
      reapplyMacros();
    }
  });

  refreshPresetDropdown();

  // Save current state as a named preset.
  document.getElementById("save")!.addEventListener("click", () => {
    const initial = presetEl.value.startsWith("s:") ? presetEl.value.slice(2) : "";
    const name = (window.prompt("Preset name:", initial) ?? "").trim();
    if (!name) return;
    const overwrite = hasSaved(name)
      ? window.confirm(`Overwrite existing preset "${name}"?`)
      : true;
    if (!overwrite) return;
    try {
      saveNamed(name, state, lfo, { overwrite: true });
      refreshPresetDropdown(`s:${name}`);
    } catch (e) {
      if (e instanceof PresetExistsError) return;
      // eslint-disable-next-line no-alert
      alert(`Save failed: ${(e as Error).message ?? e}`);
    }
  });

  // Export selected saved preset to a downloaded JSON file.
  exportBtn.addEventListener("click", () => {
    if (!presetEl.value.startsWith("s:")) return;
    exportToFile(presetEl.value.slice(2));
  });

  // Import a preset from a JSON file.
  const presetFileEl = document.getElementById("preset-file") as HTMLInputElement;
  document.getElementById("import")!.addEventListener("click", () => {
    presetFileEl.value = "";
    presetFileEl.click();
  });
  presetFileEl.addEventListener("change", async () => {
    const f = presetFileEl.files?.[0];
    if (!f) return;
    try {
      const parsed = await readPresetFile(f);
      let stored;
      try {
        stored = importEntry(parsed);
      } catch (e) {
        if (e instanceof PresetExistsError) {
          if (!window.confirm(`Overwrite existing preset "${e.presetName}"?`)) return;
          stored = importEntry(parsed, { overwrite: true });
        } else { throw e; }
      }
      refreshPresetDropdown(`s:${stored.name}`);
      // Apply the freshly imported preset right away.
      applyEntry(state, lfo, stored);
      reapplyMacros();
    } catch (e) {
      // eslint-disable-next-line no-alert
      alert(`Import failed: ${(e as Error).message ?? e}`);
    }
  });

  // Delete selected saved preset.
  deleteBtn.addEventListener("click", () => {
    if (!presetEl.value.startsWith("s:")) return;
    const name = presetEl.value.slice(2);
    if (!window.confirm(`Delete preset "${name}"?`)) return;
    deleteNamed(name);
    refreshPresetDropdown("");
  });

  // Mask selector.
  const maskEl = document.getElementById("mask") as HTMLSelectElement;
  maskEl.addEventListener("change", () => {
    const i = Number(maskEl.value);
    if (i < 0) {
      pipeline.setMask(0, whiteTex);
      state.fb0KeyMode = 0;
    } else {
      pipeline.setMask(0, masks[i].texture);
      state.fb0KeyMode = 2; // mask mode
      state.fb0MaskZ = 1.0;
      state.fb0MaskTileMode = 0;
    }
  });

  // Record button.
  const recBtn = document.getElementById("rec") as HTMLButtonElement;
  recBtn.addEventListener("click", () => {
    if (recorder.isRecording) {
      recorder.stop();
      recBtn.textContent = "● Record";
      recBtn.classList.remove("on");
    } else {
      const ok = recorder.start(30);
      if (ok) {
        recBtn.textContent = "■ Stop";
        recBtn.classList.add("on");
      }
    }
  });

  // Reset.
  document.getElementById("reset")!.addEventListener("click", () => {
    for (const m of MACROS) {
      const inp = document.getElementById("m-" + m.id) as HTMLInputElement;
      inp.value = String(m.defaultV);
      (document.getElementById("v-" + m.id) as HTMLSpanElement).textContent = m.defaultV.toFixed(2);
      m.apply(m.defaultV, state);
    }
    presetEl.value = "";
    maskEl.value = "-1";
    pipeline.setMask(0, whiteTex);
    state.fb0KeyMode = 0;
  });

  // Source switcher.
  const fileEl = document.getElementById("file") as HTMLInputElement;
  document.getElementById("source")!.addEventListener("click", async () => {
    fileEl.click();
  });
  fileEl.addEventListener("change", async () => {
    const f = fileEl.files?.[0];
    if (!f) return;
    await input.useFile(f);
  });

  // Advanced drawer toggle.
  document.getElementById("adv")!.addEventListener("click", toggleAdvanced);

  // Toggle panel visibility with the chevron or spacebar.
  const hideBtn = document.getElementById("hide") as HTMLButtonElement;
  function togglePanel() {
    root.classList.toggle("collapsed");
    hideBtn.textContent = root.classList.contains("collapsed") ? "▴" : "▾";
  }
  hideBtn.addEventListener("click", togglePanel);
  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" && (e.target as HTMLElement)?.tagName !== "INPUT") {
      e.preventDefault();
      togglePanel();
    }
  });
}
