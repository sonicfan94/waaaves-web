#version 300 es
precision highp float;

// Port of Video_Waaaves shader_blur.frag (GL2 / GLSL 120 → GLSL ES 300).
// Algorithm preserved verbatim: 8-tap cross blur with brightness-modulated radius.

uniform sampler2D tex0;
uniform sampler2D texmod;
uniform float width;
uniform float height;

uniform float blur_amount;
uniform float blur_radius;
uniform float texmod_blur_amount;
uniform float texmod_blur_radius;

in vec2 texCoordVarying;
out vec4 fragColor;

vec4 sampleRect(sampler2D s, vec2 c) {
    return texture(s, c / vec2(width, height));
}

void main() {
    vec4 color_blur = vec4(0.0, 0.0, 0.0, 1.0);

    vec4 texmod_color = sampleRect(texmod, texCoordVarying);
    float texmod_bright = texmod_color.r * 0.299 + texmod_color.g * 0.587 + texmod_color.b * 0.114;

    float blur_mod = texmod_bright * texmod_blur_amount + blur_amount;
    float blur_radius_mod = texmod_blur_radius * texmod_bright + blur_radius;

    vec4 blur_kernel  = sampleRect(tex0, texCoordVarying + vec2( blur_radius_mod,  blur_radius_mod));
    blur_kernel      += sampleRect(tex0, texCoordVarying + vec2(0.0,               blur_radius_mod));
    blur_kernel      += sampleRect(tex0, texCoordVarying + vec2(-blur_radius_mod,  blur_radius_mod));
    blur_kernel      += sampleRect(tex0, texCoordVarying + vec2(-blur_radius_mod,  0.0));
    blur_kernel      += sampleRect(tex0, texCoordVarying + vec2(-blur_radius_mod, -blur_radius_mod));
    blur_kernel      += sampleRect(tex0, texCoordVarying + vec2(0.0,              -blur_radius_mod));
    blur_kernel      += sampleRect(tex0, texCoordVarying + vec2( blur_radius_mod, -blur_radius_mod));
    blur_kernel      += sampleRect(tex0, texCoordVarying + vec2( blur_radius_mod,  0.0));
    blur_kernel *= 0.125;

    color_blur.rgb = sampleRect(tex0, texCoordVarying).rgb * (1.0 - blur_mod)
                   + blur_kernel.rgb * blur_mod;

    fragColor = color_blur;
}
