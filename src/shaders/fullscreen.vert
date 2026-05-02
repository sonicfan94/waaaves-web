#version 300 es
precision highp float;

// Fullscreen quad vertex shader for all VFX passes.
// Position is clip-space [-1,1]; texCoordVarying is delivered in PIXEL SPACE
// to match the original GL2 shaders that used sampler2DRect (pixel-space coords).
// All fragment shaders divide by vec2(width,height) where they sample.

in vec2 aPosition;
uniform float width;
uniform float height;
uniform int uFlipY; // 1 to flip vertically (for video sources rendered to texture0,0 origin)

out vec2 texCoordVarying;

void main() {
    vec2 uv = aPosition * 0.5 + 0.5;     // [0,1]
    if (uFlipY == 1) uv.y = 1.0 - uv.y;
    texCoordVarying = uv * vec2(width, height);
    gl_Position = vec4(aPosition, 0.0, 1.0);
}
