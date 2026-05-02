// LFO bank. Mirrors the lfo_update() loop in the original ofApp.cpp:2198-2546:
// each entry holds a base value (the slider position), a theta phase, a rate
// (radians per frame), and an amp; every frame the bank writes
// state[field] = base + sin(theta) * amp into the live State.
//
// Vec component support: pass `index` 0..3 to drive a single channel of a
// vec2/3/4 field.

import type { State } from "./State";

interface Entry {
  field: string;
  index: number | null; // null = scalar field; number = vec component
  base: number;
  theta: number;
  rate: number;
  amp: number;
}

export interface SerializedLfoEntry {
  field: string;
  index: number | null;
  rate: number;
  amp: number;
}
export type SerializedLfoState = SerializedLfoEntry[];

function key(field: string, index: number | null): string {
  return index == null ? field : field + "[" + index + "]";
}

export class LfoBank {
  private entries = new Map<string, Entry>();

  // Ensure an entry exists; safe to call repeatedly.
  ensure(field: string, index: number | null, base: number) {
    const k = key(field, index);
    const e = this.entries.get(k);
    if (!e) {
      this.entries.set(k, {
        field, index, base,
        theta: Math.random() * Math.PI * 2,
        rate: 0, amp: 0,
      });
    } else {
      e.base = base;
    }
  }

  // Whenever a slider moves, update its base.
  setBase(field: string, index: number | null, base: number) {
    const k = key(field, index);
    const e = this.entries.get(k);
    if (e) e.base = base;
  }

  setRate(field: string, index: number | null, rate: number) {
    const k = key(field, index);
    const e = this.entries.get(k);
    if (e) e.rate = rate;
  }

  setAmp(field: string, index: number | null, amp: number) {
    const k = key(field, index);
    const e = this.entries.get(k);
    if (e) e.amp = amp;
  }

  // Snapshot all active modulations. base/theta are intentionally omitted —
  // base is the slider position (already captured in the State diff) and
  // theta is purely temporal and re-randomizes on ensure().
  serialize(): SerializedLfoState {
    const out: SerializedLfoEntry[] = [];
    for (const e of this.entries.values()) {
      if (e.rate === 0 && e.amp === 0) continue;
      out.push({ field: e.field, index: e.index, rate: e.rate, amp: e.amp });
    }
    return out;
  }

  // Replace the current bank from a serialized snapshot. The base value is
  // initialized to 0; the next slider touch / macro re-apply resyncs it.
  deserialize(data: SerializedLfoState): void {
    this.entries.clear();
    for (const s of data) {
      this.ensure(s.field, s.index, 0);
      this.setRate(s.field, s.index, s.rate);
      this.setAmp(s.field, s.index, s.amp);
    }
  }

  clear(): void {
    this.entries.clear();
  }

  // Per-frame: advance theta and write modulated values into State.
  update(state: State) {
    for (const e of this.entries.values()) {
      if (e.amp === 0 && e.rate === 0) continue;
      e.theta += e.rate;
      const v = e.base + Math.sin(e.theta) * e.amp;
      const obj = state as Record<string, unknown>;
      if (e.index == null) {
        obj[e.field] = v;
      } else {
        const arr = obj[e.field] as number[] | undefined;
        if (arr && arr.length > e.index) arr[e.index] = v;
      }
    }
  }
}
