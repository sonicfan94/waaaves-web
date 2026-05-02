# Waaaves Web

A browser port of [Andre_Jay's `Video_Waaaves 2.718`](https://github.com/) — a real-time
VFX glitch engine originally written in C++ on openFrameworks. This rebuild keeps the
GLSL shaders almost verbatim and replaces the desktop host (cameras, FBOs, MIDI, NDI,
ImGui) with WebGL2 + TypeScript so it runs on any modern browser, with a simplified
"big knob" macro UI on top of the same underlying ~400-parameter engine state.

## Run locally

```
npm install
npm run dev
```

Then open http://localhost:5173, allow webcam access, and start twisting knobs.

## What was ported

- Pipeline: input → mixer → blur → sharpen → 30-frame feedback ring → display
- Shaders (GLSL ES 300 ports): `mixer.frag`, `blur.frag`, `sharpen.frag`
- Inputs: webcam (getUserMedia), uploaded video file (drop on page)
- Macro UI for casual users; full state retained internally

## Not ported (yet)

- NDI input/output (use screen-capture instead later)
- MIDI control (Web MIDI API would work, future)
- Two simultaneous webcams (most laptops have one; a 2nd source can come from a file)
