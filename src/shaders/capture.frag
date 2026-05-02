#version 300 es
precision highp float;

// Capture-step fragment shader: just samples fbo_draw at the transformed UV.
// Pixels falling outside the [0,1] UV range are emitted as transparent black,
// matching how the original ofApp's offscreen draw produced black borders when
// the rotated/translated quad pulled outside its frame.

uniform sampler2D uTex;
in vec2 vUv;
out vec4 fragColor;

void main() {
    if (vUv.x < 0.0 || vUv.x > 1.0 || vUv.y < 0.0 || vUv.y > 1.0) {
        fragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
    fragColor = texture(uTex, vUv);
}
