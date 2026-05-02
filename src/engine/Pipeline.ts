// Per-frame orchestrator: input → mixer → blur → sharpen → present → capture.
// Mirrors ofApp::draw() in the original Video_Waaaves (~lines 701-2008).

import { Fbo } from "./gl/Fbo";
import { FullscreenQuad } from "./gl/FullscreenQuad";
import { Program } from "./gl/Program";
import { FboRing } from "./FboRing";
import type { InputSource } from "./InputSource";
import type { State, Vec2, Vec3, Vec4 } from "./State";

import vertSrc       from "../shaders/fullscreen.vert?raw";
import mixerSrc      from "../shaders/mixer.frag?raw";
import blurSrc       from "../shaders/blur.frag?raw";
import sharpenSrc    from "../shaders/sharpen.frag?raw";
import captureVert   from "../shaders/capture.vert?raw";
import captureFrag   from "../shaders/capture.frag?raw";

// Generic 1×1 white texture used as a fallback for unbound mask slots so the
// shader's `texture()` calls always have a valid sampler.
function makeWhite(gl: WebGL2RenderingContext): WebGLTexture {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
                new Uint8Array([255, 255, 255, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export class Pipeline {
  readonly gl: WebGL2RenderingContext;
  readonly width: number;
  readonly height: number;

  private input: InputSource;
  private quad: FullscreenQuad;
  private mixer: Program;
  private blur:  Program;
  private sharpen: Program;
  private capture: Program;

  private fboDraw: Fbo;
  private fboBlur: Fbo;
  private ring: FboRing;
  private whiteTex: WebGLTexture;

  // Per-fb mask textures (start as white — visible everywhere).
  private fbMasks: WebGLTexture[];

  constructor(gl: WebGL2RenderingContext, input: InputSource, width: number, height: number) {
    this.gl = gl;
    this.input = input;
    this.width = width;
    this.height = height;

    this.quad    = new FullscreenQuad(gl);
    this.mixer   = new Program(gl, vertSrc, mixerSrc,   "mixer");
    this.blur    = new Program(gl, vertSrc, blurSrc,    "blur");
    this.sharpen = new Program(gl, vertSrc, sharpenSrc, "sharpen");
    this.capture = new Program(gl, captureVert, captureFrag, "capture");

    this.fboDraw = new Fbo(gl, width, height);
    this.fboBlur = new Fbo(gl, width, height);
    this.ring    = new FboRing(gl, width, height, 30);
    this.whiteTex = makeWhite(gl);
    this.fbMasks = [this.whiteTex, this.whiteTex, this.whiteTex, this.whiteTex];
  }

  // Replace one of the four mask textures (call after loading PNG into a GL texture).
  setMask(index: 0 | 1 | 2 | 3, tex: WebGLTexture) { this.fbMasks[index] = tex; }

  // Used by the UI to clear a mask back to "no mask" (white = always visible).
  get defaultMask(): WebGLTexture { return this.whiteTex; }

  draw(state: State, canvasWidth: number, canvasHeight: number) {
    const gl = this.gl;
    this.input.update();

    // ---- Pass 1: mixer ----
    this.fboDraw.bind();
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    this.mixer.use();
    this.uploadMixerUniforms(state);

    // bind input as ch1 + ch2 (single-source default; future: separate ch2)
    this.mixer.uTex("ch1Tex", 0, this.input.texture);
    this.mixer.uTex("ch2Tex", 1, this.input.texture);

    // bind feedback layers from the ring at their delay offsets
    const fb0Delay = (state.fb0DelayAmount as number) ?? 1;
    const fb1Delay = (state.fb1DelayAmount as number) ?? 5;
    const fb2Delay = (state.fb2DelayAmount as number) ?? 10;
    const fb3Delay = (state.fb3DelayAmount as number) ?? 20;
    this.mixer.uTex("fb0", 2, this.ring.past(fb0Delay).texture);
    this.mixer.uTex("fb1", 3, this.ring.past(fb1Delay).texture);
    this.mixer.uTex("fb2", 4, this.ring.past(fb2Delay).texture);
    this.mixer.uTex("fb3", 5, this.ring.past(fb3Delay).texture);

    this.mixer.uTex("fb0Mask", 6, this.fbMasks[0]);
    this.mixer.uTex("fb1Mask", 7, this.fbMasks[1]);
    this.mixer.uTex("fb2Mask", 8, this.fbMasks[2]);
    this.mixer.uTex("fb3Mask", 9, this.fbMasks[3]);

    this.mixer.ui("uFlipY", 0);
    this.quad.draw();

    // ---- Pass 2: blur (fboDraw → fboBlur) ----
    this.fboBlur.bind();
    this.blur.use();
    this.blur.uf("width",  this.width);
    this.blur.uf("height", this.height);
    this.blur.uf("blur_amount",        state.blur_amount as number);
    this.blur.uf("blur_radius",        state.blur_radius as number);
    this.blur.uf("texmod_blur_amount", state.texmod_blur_amount as number);
    this.blur.uf("texmod_blur_radius", state.texmod_blur_radius as number);
    this.blur.uTex("tex0",   0, this.fboDraw.texture);
    this.blur.uTex("texmod", 1, this.input.texture);
    this.blur.ui("uFlipY", 0);
    this.quad.draw();

    // ---- Pass 3: sharpen (fboBlur → fboDraw) ----
    this.fboDraw.bind();
    this.sharpen.use();
    this.sharpen.uf("width",  this.width);
    this.sharpen.uf("height", this.height);
    this.sharpen.uf("sharpen_amount",        state.sharpen_amount as number);
    this.sharpen.uf("sharpen_radius",        state.sharpen_radius as number);
    this.sharpen.uf("sharpen_boost",         state.sharpen_boost as number);
    this.sharpen.uf("texmod_sharpen_amount", state.texmod_sharpen_amount as number);
    this.sharpen.uf("texmod_sharpen_radius", state.texmod_sharpen_radius as number);
    this.sharpen.uf("texmod_sharpen_boost",  state.texmod_sharpen_boost as number);
    this.sharpen.uTex("tex0",   0, this.fboBlur.texture);
    this.sharpen.uTex("texmod", 1, this.input.texture);
    this.sharpen.ui("uFlipY", 0);
    this.quad.draw();

    // ---- Capture: stamp fboDraw into ring.current() through 3D transform ----
    // Mirrors ofTranslate(aa,ss,dd) + 3 ofRotates around X/Y/Z in the original
    // ofApp.cpp:1995-2008. Translate is in pixels (host scales to clip space).
    const tx = ((state as Record<string, unknown>).captureTranslate as [number, number, number] | undefined) ?? [0, 0, 0];
    const rx = ((state as Record<string, unknown>).captureRotate    as [number, number, number] | undefined) ?? [0, 0, 0];
    const matrix = buildCaptureMatrix(tx, rx, this.width, this.height);

    const slot = this.ring.current();
    slot.bind();
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.capture.use();
    this.capture.uTex("uTex", 0, this.fboDraw.texture);
    const loc = this.capture.loc("uMatrix");
    if (loc) gl.uniformMatrix4fv(loc, false, matrix);
    this.quad.draw();
    this.ring.advance();

    // ---- Present: blit fboDraw to default framebuffer ----
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fboDraw.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.viewport(0, 0, canvasWidth, canvasHeight);
    // Flip Y so the image is right-side-up on the canvas (FBO origin is bottom-left).
    gl.blitFramebuffer(0, 0, this.width, this.height,
                       0, canvasHeight, canvasWidth, 0,
                       gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  }

  // Walk the State object and upload every numeric field whose name matches a
  // uniform in the mixer shader. Vec2/3/4 are sent as multi-component floats.
  private uploadMixerUniforms(state: State) {
    for (const k of Object.keys(state)) {
      const v = (state as Record<string, unknown>)[k];
      if (typeof v === "number") {
        // Heuristic: a handful of fields are int uniforms in the shader.
        // Names ending in Switch / Mode / Order / Mirror / Overflow / Texmod with
        // PixelScale/etc are int. Float setter works for most floats; for ints we
        // still need ui() so type matches. Simplest: try float first, fall back to int.
        // The Program class silently no-ops missing uniforms; here we use the field
        // name as a hint.
        if (looksLikeInt(k)) this.mixer.ui(k, v);
        else                 this.mixer.uf(k, v);
      } else if (Array.isArray(v)) {
        if (v.length === 2) this.mixer.ufv2(k, v as Vec2);
        if (v.length === 3) this.mixer.ufv3(k, v as Vec3);
        if (v.length === 4) this.mixer.ufv4(k, v as Vec4);
      }
    }
  }
}

// Build a column-major mat4 = T(tx,ty,tz) * Rx(rx) * Ry(ry) * Rz(rz),
// with tx/ty in PIXELS (converted to clip-space) and rx/ry/rz in radians.
// Matches ofTranslate(...) + 3 ofRotate(...) ordering in the original capture step.
function buildCaptureMatrix(t: [number, number, number], r: [number, number, number],
                            width: number, height: number): Float32Array {
  const tx = t[0] / (width / 2);   // pixel → clip-space
  const ty = t[1] / (height / 2);
  const tz = t[2] / 1000;          // arbitrary depth scale (not used in 2D output)
  const sx = Math.sin(r[0]), cx = Math.cos(r[0]);
  const sy = Math.sin(r[1]), cy = Math.cos(r[1]);
  const sz = Math.sin(r[2]), cz = Math.cos(r[2]);

  // Rx
  const Rx: number[] = [1, 0, 0, 0,  0, cx, sx, 0,  0, -sx, cx, 0,  0, 0, 0, 1];
  const Ry: number[] = [cy, 0, -sy, 0,  0, 1, 0, 0,  sy, 0, cy, 0,  0, 0, 0, 1];
  const Rz: number[] = [cz, sz, 0, 0,  -sz, cz, 0, 0,  0, 0, 1, 0,  0, 0, 0, 1];

  const Rxy = mul4(Rx, Ry);
  const Rxyz = mul4(Rxy, Rz);
  const T: number[] = [1, 0, 0, 0,  0, 1, 0, 0,  0, 0, 1, 0,  tx, ty, tz, 1];
  const M = mul4(T, Rxyz);
  return new Float32Array(M);
}

// 4×4 column-major matrix multiply (returns plain array length 16).
function mul4(a: number[], b: number[]): number[] {
  const r = new Array<number>(16);
  for (let c = 0; c < 4; c++) {
    for (let row = 0; row < 4; row++) {
      r[c * 4 + row] =
        a[0 * 4 + row] * b[c * 4 + 0] +
        a[1 * 4 + row] * b[c * 4 + 1] +
        a[2 * 4 + row] * b[c * 4 + 2] +
        a[3 * 4 + row] * b[c * 4 + 3];
    }
  }
  return r;
}

// Return true if the uniform name corresponds to a GLSL `int` declaration in mixer.frag.
function looksLikeInt(name: string): boolean {
  if (/Switch$|Mode$|Order$|Mirror$|Overflow$|Invert$|Texmod$/.test(name)) {
    // *Texmod is mostly float (texmod amount), but a few are int (PixelScaleTexmod, MaskTileMode).
    if (/PixelScaleTexmod$/.test(name)) return true;
    if (/Texmod$/.test(name) && !/MaskTexmod$|MaskTileMode$|MaskMode$/.test(name)) return false;
    return true;
  }
  if (name === "ch1XPixelScale" || name === "ch1YPixelScale") return true;
  if (name === "ch2XPixelScale" || name === "ch2YPixelScale") return true;
  if (/^fb[0-3]XPixelScale$|^fb[0-3]YPixelScale$/.test(name)) return true;
  if (/^fb[0-3]XPixelScaleTexmod$|^fb[0-3]YPixelScaleTexmod$/.test(name)) return true;
  if (/^fb[0-3]_toroid_switch$/.test(name)) return true;
  if (name.endsWith("DelayAmount")) return true;       // host-side only, harmless
  return false;
}
