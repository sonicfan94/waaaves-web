// Entry point. Boot order: GL context → input → load masks → pipeline → panels
// → start input source → run frame loop. The frame loop runs the LFO bank once
// per frame before pipeline.draw so any oscillating params are written into
// State before they're uploaded as uniforms.

import { Pipeline } from "./engine/Pipeline";
import { InputSource } from "./engine/InputSource";
import { defaultState } from "./engine/State";
import { loadAllMasks } from "./engine/MaskLoader";
import { Recorder } from "./engine/Recorder";
import { LfoBank } from "./engine/Lfo";
import { mountPanel } from "./ui/MacroPanel";
import { mountAdvancedPanel } from "./ui/AdvancedPanel";

const RENDER_WIDTH  = 1280;
const RENDER_HEIGHT = 720;

async function boot() {
  const canvas = document.getElementById("canvas") as HTMLCanvasElement;
  const status = document.getElementById("status") as HTMLDivElement;

  const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: false });
  if (!gl) { showError("WebGL2 is not available in this browser."); return; }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width  = Math.floor(canvas.clientWidth  * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  const input = new InputSource(gl, RENDER_WIDTH, RENDER_HEIGHT);
  let pipeline: Pipeline;
  try {
    pipeline = new Pipeline(gl, input, RENDER_WIDTH, RENDER_HEIGHT);
  } catch (e) { showError(String((e as Error).message ?? e)); return; }

  const state    = defaultState(RENDER_WIDTH, RENDER_HEIGHT);
  const recorder = new Recorder(canvas);
  const lfo      = new LfoBank();
  const masks    = await loadAllMasks(gl);

  // Expose for console tinkering.
  (window as unknown as Record<string, unknown>).waaaves = { state, pipeline, input, recorder, lfo };

  let started = false;
  let lastErr = "";
  let frame = 0;
  let lastFpsT = performance.now();

  function startLoop() {
    if (started) return;
    started = true;
    document.getElementById("boot")!.classList.add("hide");

    const adv = mountAdvancedPanel({ state, lfo });
    mountPanel({
      state, pipeline, input, recorder, masks, lfo,
      whiteTex: pipeline.defaultMask,
      toggleAdvanced: adv.toggle,
    });

    const tick = () => {
      try {
        lfo.update(state);
        pipeline.draw(state, canvas.width, canvas.height);
        frame++;
        if (frame % 30 === 0) {
          const now = performance.now();
          const fps = (30 * 1000 / (now - lastFpsT)).toFixed(0);
          lastFpsT = now;
          status.textContent = `${RENDER_WIDTH}×${RENDER_HEIGHT} · ${fps} fps`;
        }
      } catch (e) {
        const msg = String((e as Error).message ?? e);
        if (msg !== lastErr) { lastErr = msg; showError(msg); }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  const startBtn = document.getElementById("start") as HTMLButtonElement;
  startBtn.addEventListener("click", async () => {
    try {
      await input.useWebcam();
      startLoop();
    } catch (e) {
      showError("Webcam failed: " + String((e as Error).message ?? e) +
                "\n\nDrop a video file onto the page to use a file instead.");
    }
  });

  document.body.addEventListener("dragover", (e) => { e.preventDefault(); });
  document.body.addEventListener("drop", async (e) => {
    e.preventDefault();
    const f = e.dataTransfer?.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("video/") && !/\.(mp4|webm|mov|m4v|ogv)$/i.test(f.name)) {
      showError(`Not a video: ${f.name} (${f.type})`);
      return;
    }
    try {
      await input.useFile(f);
      startLoop();
    } catch (e) {
      showError("File load failed: " + String((e as Error).message ?? e));
    }
  });
}

function showError(msg: string) {
  let el = document.getElementById("err");
  if (!el) {
    el = document.createElement("div");
    el.id = "err";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  // eslint-disable-next-line no-console
  console.error(msg);
}

boot();
