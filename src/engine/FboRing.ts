// 30-frame circular buffer of past frames, used to feed the four delayed
// feedback layers (fb0..fb3). Mirrors `pastFrames[]` + index advance in
// the original ofApp.cpp (lines ~1995-2008).

import { Fbo } from "./gl/Fbo";

export class FboRing {
  readonly gl: WebGL2RenderingContext;
  readonly slots: Fbo[];
  readonly width: number;
  readonly height: number;
  private index = 0;

  constructor(gl: WebGL2RenderingContext, width: number, height: number, count = 30) {
    this.gl = gl;
    this.width = width;
    this.height = height;
    this.slots = [];
    for (let i = 0; i < count; i++) {
      const f = new Fbo(gl, width, height);
      f.clear();
      this.slots.push(f);
    }
  }

  // Returns the slot to write THIS frame's output into.
  current(): Fbo { return this.slots[this.index]; }

  // Returns a past slot, `delayFrames` frames back (clamped to ring length).
  past(delayFrames: number): Fbo {
    const n = this.slots.length;
    let d = Math.max(0, Math.min(n - 1, delayFrames | 0));
    const i = ((this.index - d) % n + n) % n;
    return this.slots[i];
  }

  advance() { this.index = (this.index + 1) % this.slots.length; }
}
