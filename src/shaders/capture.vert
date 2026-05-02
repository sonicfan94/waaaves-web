#version 300 es
precision highp float;

// Capture-step vertex shader. Applies the 3D model transform (XYZ translate +
// XYZ rotate, in clip space) used when stamping the latest fbo_draw into the
// past-frames ring. Mirrors ofTranslate(aa,ss,dd) + ofRotate ff/gg/hh in the
// original ofApp.cpp:1995-2008.

in vec2 aPosition;        // clip-space [-1, 1]
uniform mat4 uMatrix;     // built CPU-side each frame from translate + rotate
out vec2 vUv;

void main() {
    vUv = aPosition * 0.5 + 0.5;          // [0,1] for sampling fbo_draw
    vec4 p = uMatrix * vec4(aPosition, 0.0, 1.0);
    gl_Position = vec4(p.xy, 0.0, 1.0);   // ignore Z; ring slots have no depth buffer
}
