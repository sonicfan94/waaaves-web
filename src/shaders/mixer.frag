#version 300 es
precision highp float;
precision highp int;

// Port of Video_Waaaves shader_mixer.frag (~2400 lines, GLSL 120 → GLSL ES 300).
// Algorithm preserved verbatim. Key mechanical conversions:
//   sampler2DRect      → sampler2D + sampleRect()/maskSample() helpers
//   texture2DRect(s,c) → sampleRect(s,c)   (or maskSample for fbXMask)
//   varying            → in / out
//   gl_FragColor       → fragColor (out)
//   loose int/float literals tightened (e.g. mod(x,4) → mod(x,4.0); ==1 → ==1.0 for floats)

const float PI     = 3.1415926535;
const float TWO_PI = 6.2831855;

uniform sampler2D ch1Tex;
uniform sampler2D ch2Tex;
uniform sampler2D fb0;
uniform sampler2D fb1;
uniform sampler2D fb2;
uniform sampler2D fb3;
uniform sampler2D fb0Mask;
uniform sampler2D fb1Mask;
uniform sampler2D fb2Mask;
uniform sampler2D fb3Mask;

uniform float width;
uniform float height;
uniform float inverseWidth;
uniform float inverseHeight;

// ch1
uniform vec2  ch1Dimensions;
uniform float ch1AspectRatio;
uniform vec2  ch1Center;
uniform float ch1Scale;
uniform vec3  ch1HsbAttenuate;
uniform float ch1QuantizeAmount;
uniform float ch1QuantizeAmountDenom;
uniform int   ch1QuantizeSwitch;
uniform int   ch1HueInvert;
uniform int   ch1SaturationInvert;
uniform int   ch1BrightInvert;
uniform int   ch1HMirror;
uniform int   ch1VMirror;
uniform int   ch1PixelSwitch;
uniform int   ch1XPixelScale;
uniform int   ch1YPixelScale;
uniform float ch1PixelMix;
uniform float ch1PixelBrightscale;

// ch2
uniform vec2  ch2Dimensions;
uniform float ch2AspectRatio;
uniform vec2  ch2Center;
uniform float ch2Scale;
uniform vec3  ch2HsbAttenuate;
uniform float ch2QuantizeAmount;
uniform float ch2QuantizeAmountDenom;
uniform int   ch2QuantizeSwitch;
uniform int   ch2HueInvert;
uniform int   ch2SaturationInvert;
uniform int   ch2BrightInvert;
uniform int   ch2KeyOrder;
uniform int   ch2KeyMode;
uniform int   ch2MixType;
uniform int   ch2MixOverflow;
uniform float ch2LumakeyLevel;
uniform float ch2ChromakeyRed;
uniform float ch2ChromakeyGreen;
uniform float ch2ChromakeyBlue;
uniform float ch2KeyThreshold;
uniform float ch2KeySoft;
uniform float ch2Mix;
uniform int   ch2PixelSwitch;
uniform int   ch2XPixelScale;
uniform int   ch2YPixelScale;
uniform float ch2PixelMix;
uniform float ch2PixelBrightscale;

// ===== fb0 =====
uniform float fb0LumakeyLevel; uniform float fb0KeyThreshold;
uniform float fb0ChromakeyRed; uniform float fb0ChromakeyGreen; uniform float fb0ChromakeyBlue;
uniform int   fb0KeyMode; uniform float fb0KeySoft; uniform float fb0Mix;
uniform int   fb0MixType; uniform int fb0KeyOrder; uniform int fb0MixOverflow;
uniform float fb0MaskX; uniform float fb0MaskY; uniform float fb0MaskZ;
uniform float fb0MaskRotate; uniform float fb0MaskTileAmount; uniform int fb0MaskTileMode;
uniform int   fb0MaskTexmod; uniform float fb0MaskTexmodOffset;
uniform float fb0MaskTexmodQuantizeAmount;
uniform float fb0MaskTexmodQuantizeInvert; uniform float fb0MaskTexmodQuantizeMix;
uniform vec3  fb0HsbInvert;
uniform vec3  fb0HsbOffset; uniform vec3 fb0HsbAttenuate;
uniform float fb0HueShaper; uniform vec3 fb0PowMap;
uniform vec3  fb0ColorQuantize; uniform vec3 fb0ColorQuantizeDenom; uniform vec3 fb0ColorQuantizeMix;
uniform float fb0HueDitherMix;        uniform float fb0HueDitherAmount;
uniform float fb0SaturationDitherMix; uniform float fb0SaturationDitherAmount;
uniform float fb0BrightDitherMix;     uniform float fb0BrightDitherAmount;
uniform int   fb0SaturationOverflow;  uniform int fb0BrightOverflow;
uniform vec3  fb0_rescale; uniform float fb0Rotate; uniform vec4 fb0ShearMatrix;
uniform int   fb0RotateMode;
uniform float fb0FisheyeAmount; uniform vec2 fb0FisheyeCenter;
uniform float fb0SpiralAmount;  uniform float fb0SpiralAngle; uniform vec2 fb0SpiralCenter;
uniform float fb0KaleidoscopeSegments; uniform float fb0KaleidoscopeSlice;
// fb0 texmod
uniform float fb0LumakeyLevelTexmod;
uniform float fb0ChromakeyRedTexmod; uniform float fb0ChromakeyGreenTexmod; uniform float fb0ChromakeyBlueTexmod;
uniform float fb0KeyThresholdTexmod; uniform float fb0KeySoftTexmod; uniform float fb0MixTexmod;
uniform float fb0MaskXTexmod; uniform float fb0MaskYTexmod; uniform float fb0MaskZTexmod;
uniform float fb0MaskRotateTexmod;   uniform float fb0MaskTileAmountTexmod;
uniform vec3  fb0HsbOffsetTexmod;    uniform vec3 fb0HsbAttenuateTexmod;
uniform vec3  fb0HsbPowMapTexmod;    uniform float fb0HueShaperTexmod;
uniform vec3  fb0ColorQuantizeTexmod;
uniform vec3  fb0ColorQuantizeDenomTexmod;
uniform vec3  fb0ColorQuantizeMixTexmod;
uniform float fb0HueDitherMixTexmod;        uniform float fb0HueDitherAmountTexmod;
uniform float fb0SaturationDitherMixTexmod; uniform float fb0SaturationDitherAmountTexmod;
uniform float fb0BrightDitherMixTexmod;     uniform float fb0BrightDitherAmountTexmod;
uniform vec3  fb0RescaleTexmod;
uniform float fb0RotateTexmod; uniform vec4 fb0ShearMatrixTexmod;
uniform float fb0FisheyeAmountTexmod; uniform vec2 fb0FisheyeCenterTexmod;
uniform float fb0SpiralAmountTexmod;  uniform float fb0SpiralAngleTexmod; uniform vec2 fb0SpiralCenterTexmod;
uniform float fb0KaleidoscopeSegmentsTexmod; uniform float fb0KaleidoscopeSliceTexmod;
uniform vec2  fb0TexmodLogic;
uniform int   fb0PixelSwitch; uniform int fb0XPixelScale; uniform int fb0YPixelScale;
uniform float fb0PixelMix; uniform float fb0PixelBrightscale;
uniform vec2  fb0_pixel_texmod_logic;
uniform int   fb0XPixelScaleTexmod; uniform int fb0YPixelScaleTexmod;
uniform float fb0PixelMixTexmod;    uniform float fb0PixelBrightscaleTexmod;

// ===== fb1 =====
uniform float fb1LumakeyLevel; uniform float fb1KeyThreshold;
uniform float fb1ChromakeyRed; uniform float fb1ChromakeyGreen; uniform float fb1ChromakeyBlue;
uniform int   fb1KeyMode; uniform float fb1KeySoft; uniform float fb1Mix;
uniform int   fb1MixType; uniform int fb1KeyOrder; uniform int fb1MixOverflow;
uniform float fb1MaskX; uniform float fb1MaskY; uniform float fb1MaskZ;
uniform float fb1MaskRotate; uniform float fb1MaskTileAmount; uniform int fb1MaskTileMode;
uniform int   fb1MaskTexmod; uniform float fb1MaskTexmodOffset;
uniform float fb1MaskTexmodQuantizeAmount;
uniform float fb1MaskTexmodQuantizeInvert; uniform float fb1MaskTexmodQuantizeMix;
uniform vec3  fb1HsbInvert;
uniform vec3  fb1HsbOffset; uniform vec3 fb1HsbAttenuate;
uniform float fb1HueShaper; uniform vec3 fb1PowMap;
uniform vec3  fb1ColorQuantize; uniform vec3 fb1ColorQuantizeDenom; uniform vec3 fb1ColorQuantizeMix;
uniform float fb1HueDitherMix;        uniform float fb1HueDitherAmount;
uniform float fb1SaturationDitherMix; uniform float fb1SaturationDitherAmount;
uniform float fb1BrightDitherMix;     uniform float fb1BrightDitherAmount;
uniform int   fb1SaturationOverflow;  uniform int fb1BrightOverflow;
uniform vec3  fb1_rescale; uniform float fb1Rotate; uniform vec4 fb1ShearMatrix;
uniform int   fb1RotateMode;
uniform float fb1FisheyeAmount; uniform vec2 fb1FisheyeCenter;
uniform float fb1SpiralAmount;  uniform float fb1SpiralAngle; uniform vec2 fb1SpiralCenter;
uniform float fb1KaleidoscopeSegments; uniform float fb1KaleidoscopeSlice;
uniform float fb1LumakeyLevelTexmod;
uniform float fb1ChromakeyRedTexmod; uniform float fb1ChromakeyGreenTexmod; uniform float fb1ChromakeyBlueTexmod;
uniform float fb1KeyThresholdTexmod; uniform float fb1KeySoftTexmod; uniform float fb1MixTexmod;
uniform float fb1MaskXTexmod; uniform float fb1MaskYTexmod; uniform float fb1MaskZTexmod;
uniform float fb1MaskRotateTexmod; uniform float fb1MaskTileAmountTexmod;
uniform vec3  fb1HsbOffsetTexmod;  uniform vec3 fb1HsbAttenuateTexmod;
uniform vec3  fb1HsbPowMapTexmod;  uniform float fb1HueShaperTexmod;
uniform vec3  fb1ColorQuantizeTexmod;
uniform vec3  fb1ColorQuantizeDenomTexmod;
uniform vec3  fb1ColorQuantizeMixTexmod;
uniform float fb1HueDitherMixTexmod;        uniform float fb1HueDitherAmountTexmod;
uniform float fb1SaturationDitherMixTexmod; uniform float fb1SaturationDitherAmountTexmod;
uniform float fb1BrightDitherMixTexmod;     uniform float fb1BrightDitherAmountTexmod;
uniform vec3  fb1RescaleTexmod;
uniform float fb1RotateTexmod; uniform vec4 fb1ShearMatrixTexmod;
uniform float fb1FisheyeAmountTexmod; uniform vec2 fb1FisheyeCenterTexmod;
uniform float fb1SpiralAmountTexmod;  uniform float fb1SpiralAngleTexmod; uniform vec2 fb1SpiralCenterTexmod;
uniform float fb1KaleidoscopeSegmentsTexmod; uniform float fb1KaleidoscopeSliceTexmod;
uniform vec2  fb1TexmodLogic;
uniform int   fb1PixelSwitch; uniform int fb1XPixelScale; uniform int fb1YPixelScale;
uniform float fb1PixelMix; uniform float fb1PixelBrightscale;
uniform vec2  fb1_pixel_texmod_logic;
uniform int   fb1XPixelScaleTexmod; uniform int fb1YPixelScaleTexmod;
uniform float fb1PixelMixTexmod;    uniform float fb1PixelBrightscaleTexmod;

// ===== fb2 =====
uniform float fb2LumakeyLevel; uniform float fb2KeyThreshold;
uniform float fb2ChromakeyRed; uniform float fb2ChromakeyGreen; uniform float fb2ChromakeyBlue;
uniform int   fb2KeyMode; uniform float fb2KeySoft; uniform float fb2Mix;
uniform int   fb2MixType; uniform int fb2KeyOrder; uniform int fb2MixOverflow;
uniform float fb2MaskX; uniform float fb2MaskY; uniform float fb2MaskZ;
uniform float fb2MaskRotate; uniform float fb2MaskTileAmount; uniform int fb2MaskTileMode;
uniform int   fb2MaskTexmod; uniform float fb2MaskTexmodOffset;
uniform float fb2MaskTexmodQuantizeAmount;
uniform float fb2MaskTexmodQuantizeInvert; uniform float fb2MaskTexmodQuantizeMix;
uniform vec3  fb2HsbInvert;
uniform vec3  fb2HsbOffset; uniform vec3 fb2HsbAttenuate;
uniform float fb2HueShaper; uniform vec3 fb2PowMap;
uniform vec3  fb2ColorQuantize; uniform vec3 fb2ColorQuantizeDenom; uniform vec3 fb2ColorQuantizeMix;
uniform float fb2HueDitherMix;        uniform float fb2HueDitherAmount;
uniform float fb2SaturationDitherMix; uniform float fb2SaturationDitherAmount;
uniform float fb2BrightDitherMix;     uniform float fb2BrightDitherAmount;
uniform int   fb2SaturationOverflow;  uniform int fb2BrightOverflow;
uniform vec3  fb2_rescale; uniform float fb2Rotate; uniform vec4 fb2ShearMatrix;
uniform int   fb2RotateMode;
uniform float fb2FisheyeAmount; uniform vec2 fb2FisheyeCenter;
uniform float fb2SpiralAmount;  uniform float fb2SpiralAngle; uniform vec2 fb2SpiralCenter;
uniform float fb2KaleidoscopeSegments; uniform float fb2KaleidoscopeSlice;
uniform float fb2LumakeyLevelTexmod;
uniform float fb2ChromakeyRedTexmod; uniform float fb2ChromakeyGreenTexmod; uniform float fb2ChromakeyBlueTexmod;
uniform float fb2KeyThresholdTexmod; uniform float fb2KeySoftTexmod; uniform float fb2MixTexmod;
uniform float fb2MaskXTexmod; uniform float fb2MaskYTexmod; uniform float fb2MaskZTexmod;
uniform float fb2MaskRotateTexmod; uniform float fb2MaskTileAmountTexmod;
uniform vec3  fb2HsbOffsetTexmod;  uniform vec3 fb2HsbAttenuateTexmod;
uniform vec3  fb2HsbPowMapTexmod;  uniform float fb2HueShaperTexmod;
uniform vec3  fb2ColorQuantizeTexmod;
uniform vec3  fb2ColorQuantizeDenomTexmod;
uniform vec3  fb2ColorQuantizeMixTexmod;
uniform float fb2HueDitherMixTexmod;        uniform float fb2HueDitherAmountTexmod;
uniform float fb2SaturationDitherMixTexmod; uniform float fb2SaturationDitherAmountTexmod;
uniform float fb2BrightDitherMixTexmod;     uniform float fb2BrightDitherAmountTexmod;
uniform vec3  fb2RescaleTexmod;
uniform float fb2RotateTexmod; uniform vec4 fb2ShearMatrixTexmod;
uniform float fb2FisheyeAmountTexmod; uniform vec2 fb2FisheyeCenterTexmod;
uniform float fb2SpiralAmountTexmod;  uniform float fb2SpiralAngleTexmod; uniform vec2 fb2SpiralCenterTexmod;
uniform float fb2KaleidoscopeSegmentsTexmod; uniform float fb2KaleidoscopeSliceTexmod;
uniform vec2  fb2TexmodLogic;
uniform int   fb2PixelSwitch; uniform int fb2XPixelScale; uniform int fb2YPixelScale;
uniform float fb2PixelMix; uniform float fb2PixelBrightscale;
uniform vec2  fb2_pixel_texmod_logic;
uniform int   fb2XPixelScaleTexmod; uniform int fb2YPixelScaleTexmod;
uniform float fb2PixelMixTexmod;    uniform float fb2PixelBrightscaleTexmod;

// ===== fb3 =====
uniform float fb3LumakeyLevel; uniform float fb3KeyThreshold;
uniform float fb3ChromakeyRed; uniform float fb3ChromakeyGreen; uniform float fb3ChromakeyBlue;
uniform int   fb3KeyMode; uniform float fb3KeySoft; uniform float fb3Mix;
uniform int   fb3MixType; uniform int fb3KeyOrder; uniform int fb3MixOverflow;
uniform float fb3MaskX; uniform float fb3MaskY; uniform float fb3MaskZ;
uniform float fb3MaskRotate; uniform float fb3MaskTileAmount; uniform int fb3MaskTileMode;
uniform int   fb3MaskTexmod; uniform float fb3MaskTexmodOffset;
uniform float fb3MaskTexmodQuantizeAmount;
uniform float fb3MaskTexmodQuantizeInvert; uniform float fb3MaskTexmodQuantizeMix;
uniform vec3  fb3HsbInvert;
uniform vec3  fb3HsbOffset; uniform vec3 fb3HsbAttenuate;
uniform float fb3HueShaper; uniform vec3 fb3PowMap;
uniform vec3  fb3ColorQuantize; uniform vec3 fb3ColorQuantizeDenom; uniform vec3 fb3ColorQuantizeMix;
uniform float fb3HueDitherMix;        uniform float fb3HueDitherAmount;
uniform float fb3SaturationDitherMix; uniform float fb3SaturationDitherAmount;
uniform float fb3BrightDitherMix;     uniform float fb3BrightDitherAmount;
uniform int   fb3SaturationOverflow;  uniform int fb3BrightOverflow;
uniform vec3  fb3_rescale; uniform float fb3Rotate; uniform vec4 fb3ShearMatrix;
uniform int   fb3RotateMode;
uniform float fb3FisheyeAmount; uniform vec2 fb3FisheyeCenter;
uniform float fb3SpiralAmount;  uniform float fb3SpiralAngle; uniform vec2 fb3SpiralCenter;
uniform float fb3KaleidoscopeSegments; uniform float fb3KaleidoscopeSlice;
uniform float fb3LumakeyLevelTexmod;
uniform float fb3ChromakeyRedTexmod; uniform float fb3ChromakeyGreenTexmod; uniform float fb3ChromakeyBlueTexmod;
uniform float fb3KeyThresholdTexmod; uniform float fb3KeySoftTexmod; uniform float fb3MixTexmod;
uniform float fb3MaskXTexmod; uniform float fb3MaskYTexmod; uniform float fb3MaskZTexmod;
uniform float fb3MaskRotateTexmod; uniform float fb3MaskTileAmountTexmod;
uniform vec3  fb3HsbOffsetTexmod;  uniform vec3 fb3HsbAttenuateTexmod;
uniform vec3  fb3HsbPowMapTexmod;  uniform float fb3HueShaperTexmod;
uniform vec3  fb3ColorQuantizeTexmod;
uniform vec3  fb3ColorQuantizeDenomTexmod;
uniform vec3  fb3ColorQuantizeMixTexmod;
uniform float fb3HueDitherMixTexmod;        uniform float fb3HueDitherAmountTexmod;
uniform float fb3SaturationDitherMixTexmod; uniform float fb3SaturationDitherAmountTexmod;
uniform float fb3BrightDitherMixTexmod;     uniform float fb3BrightDitherAmountTexmod;
uniform vec3  fb3RescaleTexmod;
uniform float fb3RotateTexmod; uniform vec4 fb3ShearMatrixTexmod;
uniform float fb3FisheyeAmountTexmod; uniform vec2 fb3FisheyeCenterTexmod;
uniform float fb3SpiralAmountTexmod;  uniform float fb3SpiralAngleTexmod; uniform vec2 fb3SpiralCenterTexmod;
uniform float fb3KaleidoscopeSegmentsTexmod; uniform float fb3KaleidoscopeSliceTexmod;
uniform vec2  fb3TexmodLogic;
uniform int   fb3PixelSwitch; uniform int fb3XPixelScale; uniform int fb3YPixelScale;
uniform float fb3PixelMix; uniform float fb3PixelBrightscale;
uniform vec2  fb3_pixel_texmod_logic;
uniform int   fb3XPixelScaleTexmod; uniform int fb3YPixelScaleTexmod;
uniform float fb3PixelMixTexmod;    uniform float fb3PixelBrightscaleTexmod;

uniform int   fb0HorizontalMirror; uniform int fb0VerticalMirror;
uniform int   fb1HorizontalMirror; uniform int fb1VerticalMirror;
uniform int   fb2HorizontalMirror; uniform int fb2VerticalMirror;
uniform int   fb3HorizontalMirror; uniform int fb3VerticalMirror;
uniform int   fb0_toroid_switch;   uniform int fb1_toroid_switch;
uniform int   fb2_toroid_switch;   uniform int fb3_toroid_switch;

in vec2 texCoordVarying;
out vec4 fragColor;

vec4 sampleRect(sampler2D s, vec2 c) { return texture(s, c / vec2(width, height)); }

const int indexMatrix4x4[16] = int[](0,  8,  2,  10,
                                     12, 4,  14, 6,
                                     3,  11, 1,  9,
                                     15, 7,  13, 5);

const int indexMatrix8x8[64] = int[](0,  32, 8,  40, 2,  34, 10, 42,
                                     48, 16, 56, 24, 50, 18, 58, 26,
                                     12, 44, 4,  36, 14, 46, 6,  38,
                                     60, 28, 52, 20, 62, 30, 54, 22,
                                     3,  35, 11, 43, 1,  33, 9,  41,
                                     51, 19, 59, 27, 49, 17, 57, 25,
                                     15, 47, 7,  39, 13, 45, 5,  37,
                                     63, 31, 55, 23, 61, 29, 53, 21);

void closestColors(float inColor, float paletteSize, out float closestOut, out float secondClosestOut) {
    float closest = -2.0;
    float secondClosest = -2.0;
    int N = int(paletteSize);
    for (int i = 0; i < N; i++) {
        float temp = float(i) / paletteSize;
        float tempDistance = distance(temp, inColor);
        if (tempDistance < distance(closest, inColor)) {
            secondClosest = closest;
            closest = temp;
        } else if (tempDistance < distance(secondClosest, inColor)) {
            secondClosest = temp;
        }
    }
    closestOut = closest;
    secondClosestOut = secondClosest;
}

float dither2(float inColor, vec2 inCoord, float ditherPalette) {
    int x = int(mod(inCoord.x, 8.0));
    int y = int(mod(inCoord.y, 8.0));
    float indexValue = float(indexMatrix8x8[x + y * 8]) * 0.015625;

    float closest, secondClosest;
    closestColors(inColor, ditherPalette, closest, secondClosest);

    float denom = distance(secondClosest, closest);
    float colorDiff = (denom > 0.0) ? distance(inColor, closest) / denom : 0.0;
    return (colorDiff < indexValue) ? closest : secondClosest;
}

vec3 rgb2hsv(vec3 c) {
    vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    float e = 1.0e-10;
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

float colorQuantize(float inColor, float amount, float amountInvert) {
    inColor = inColor * amount;
    inColor = floor(inColor);
    inColor = inColor * amountInvert;
    return inColor;
}

float hueShaper(float inHue, float shaper) {
    return fract(abs(inHue + shaper * sin(inHue * 0.3184713)));
}

float wrap(float inColor) {
    if (inColor < 0.0) inColor = 1.0 - abs(inColor);
    if (inColor > 1.0) inColor = fract(inColor);
    return inColor;
}

float foldover(float inColor) {
    if (inColor < 0.0) inColor = abs(inColor);
    if (inColor > 1.0) inColor = 1.0 - fract(inColor);
    if (inColor < 0.0) inColor = abs(inColor);
    return inColor;
}

vec4 mixnKeyVideo(vec4 fg, vec4 bg, float amount, int selectMixMode, float keyThreshold,
                  float keySoft, vec3 keyValue, int keyOrder, int mixOverflow,
                  vec4 mask, int keyMaskSwitch) {
    if (keyOrder == 1) { vec4 dummy = fg; fg = bg; bg = dummy; }

    vec4 outColor = vec4(0.0, 0.0, 0.0, 1.0);
    if (selectMixMode == 0) outColor = mix(fg, bg, amount);
    if (selectMixMode == 1) outColor.rgb = fg.rgb + amount * bg.rgb;
    if (selectMixMode == 2) outColor.rgb = abs(fg.rgb - amount * bg.rgb);
    if (selectMixMode == 3) outColor.rgb = mix(fg.rgb, fg.rgb * bg.rgb, amount);
    if (selectMixMode == 4) outColor.rgb = mix(fg.rgb, fg.rgb / (1.00001 - bg.rgb), amount);

    if (mixOverflow == 0) outColor.rgb = clamp(outColor.rgb, 0.0, 1.0);
    if (mixOverflow == 1) {
        outColor.r = wrap(outColor.r);
        outColor.g = wrap(outColor.g);
        outColor.b = wrap(outColor.b);
    }
    if (mixOverflow == 2) {
        outColor.r = foldover(outColor.r);
        outColor.g = foldover(outColor.g);
        outColor.b = foldover(outColor.b);
    }

    float chromaDistance = distance(keyValue, fg.rgb);
    if (chromaDistance < keyThreshold) {
        outColor = mix(bg, outColor, keySoft * abs(1.0 - (chromaDistance - keyThreshold)));
    }

    if (keyMaskSwitch == 1) {
        outColor = mix(outColor, bg, mask.g);
    }
    return outColor;
}

vec2 rotate(vec2 coord, float theta, int mode) {
    vec2 rotate_coord = vec2(0.0, 0.0);
    if (mode == 0) {
        vec2 center_coord = vec2(coord.x - width / 2.0, coord.y - height / 2.0);
        float spiral = abs(coord.x + coord.y) / 2.0 * width;
        coord.x = spiral + coord.x;
        coord.y = spiral + coord.y;
        rotate_coord.x = center_coord.x * cos(theta) - center_coord.y * sin(theta);
        rotate_coord.y = center_coord.x * sin(theta) + center_coord.y * cos(theta);
        rotate_coord = rotate_coord + vec2(width / 2.0, height / 2.0);
    }
    if (mode == 1) {
        vec2 center_coord = vec2((coord.x - width / 2.0) * inverseWidth,
                                 (coord.y - height / 2.0) * inverseHeight);
        float spiral = abs(coord.x + coord.y) / 2.0 * width;
        coord.x = spiral + coord.x;
        coord.y = spiral + coord.y;
        rotate_coord.x = center_coord.x * cos(theta) - center_coord.y * sin(theta);
        rotate_coord.y = center_coord.x * sin(theta) + center_coord.y * cos(theta);
        rotate_coord.x = width  * rotate_coord.x + width  / 2.0;
        rotate_coord.y = height * rotate_coord.y + height / 2.0;
    }
    return rotate_coord;
}

vec2 shear(vec2 inCoord, vec4 shearMatrix) {
    inCoord.x -= 0.5; inCoord.y -= 0.5;
    float nx = shearMatrix.x * inCoord.x + shearMatrix.y * inCoord.y;
    float ny = shearMatrix.z * inCoord.x + shearMatrix.w * inCoord.y;
    inCoord.x = nx + 0.5; inCoord.y = ny + 0.5;
    return inCoord;
}

vec2 fisheye(vec2 inCoord, float amnt, vec2 center) {
    inCoord.x = inCoord.x / width;
    inCoord.y = inCoord.y / height;
    inCoord = 2.0 * inCoord - 1.0;
    float theta = atan(inCoord.y, inCoord.x);
    float radius = distance(inCoord, vec2(center.x, center.y));
    float c3 = 5.0;
    radius = pow(radius, (amnt + 1.0 / c3) * c3);
    inCoord.x = radius * cos(theta);
    inCoord.y = radius * sin(theta);
    inCoord *= 0.5;
    inCoord += 0.5;
    inCoord.x *= width;
    inCoord.y *= height;
    return inCoord;
}

vec2 spiralize(vec2 inCoord, float amount, float angle, vec2 center) {
    inCoord.x = inCoord.x / width;
    inCoord.y = inCoord.y / height;
    inCoord = 2.0 * inCoord - 1.0;
    float radius = distance(inCoord, vec2(center.x, center.y));
    radius = (amount - radius) / amount;
    float theta = radius * angle;
    float s = sin(theta);
    float c = cos(theta);
    inCoord = vec2(dot(inCoord, vec2(c, -s)), dot(inCoord, vec2(s, c)));
    inCoord *= 0.5; inCoord += 0.5;
    inCoord.x *= width; inCoord.y *= height;
    return inCoord;
}

vec2 kaleidoscope(vec2 inCoord, float segment, float slice) {
    if (segment > 0.0) {
        inCoord = rotate(inCoord, slice, 1);
        inCoord.x = inCoord.x / width;
        inCoord.y = inCoord.y / height;
        inCoord = 2.0 * inCoord - 1.0;
        float radius = sqrt(dot(inCoord, inCoord));
        float angle = atan(inCoord.y, inCoord.x);
        float segmentAngle = TWO_PI / segment;
        angle -= segmentAngle * floor(angle / segmentAngle);
        angle = min(angle, segmentAngle - angle);
        inCoord = radius * vec2(cos(angle), sin(angle));
        inCoord = 0.5 * (inCoord + 1.0);
        inCoord.x *= width; inCoord.y *= height;
        inCoord = rotate(inCoord, -slice, 1);
    }
    return inCoord;
}

vec4 pixelate(float x_scale, float y_scale, vec2 coord, sampler2D pixelTex,
              float pixelMixxx, vec4 c, float brightscale) {
    vec4 pixel_color = sampleRect(pixelTex, coord);
    vec2 pixelScaleCoord = coord;
    float bScale = (1.0 - brightscale) + brightscale * (0.33 * pixel_color.r + 0.5 * pixel_color.g + 0.16 * pixel_color.b);
    x_scale = floor(x_scale * bScale);
    y_scale = floor(y_scale * bScale);
    if (x_scale < 1.0) x_scale = 1.0;
    if (y_scale < 1.0) y_scale = 1.0;

    pixelScaleCoord.x = coord.x / width;
    pixelScaleCoord.y = coord.y / width; // matches "new1" branch in original
    pixelScaleCoord.x = floor(x_scale * pixelScaleCoord.x) / x_scale;
    pixelScaleCoord.y = floor(y_scale * pixelScaleCoord.y) / y_scale;
    pixelScaleCoord.x = width * pixelScaleCoord.x + (width / x_scale) * 0.5;
    pixelScaleCoord.y = width * pixelScaleCoord.y + (width / y_scale) * 0.5;

    pixel_color = sampleRect(pixelTex, pixelScaleCoord);
    return mix(c, pixel_color, pixelMixxx);
}

vec2 wrapCoord(vec2 coord) {
    if (abs(coord.x) > width)  coord.x = abs(width  - coord.x);
    if (abs(coord.y) > height) coord.y = abs(height - coord.y);
    coord.x = mod(coord.x, width);
    coord.y = mod(coord.y, height);
    return coord;
}

vec2 mirrorCoord(vec2 coord) {
    if (coord.x > width)  coord.x = width  - mod(coord.x, width);
    if (coord.y > height) coord.y = height - mod(coord.y, height);
    if (coord.x < 0.0)    coord.x = abs(coord.x);
    if (coord.y < 0.0)    coord.y = abs(coord.y);
    return coord;
}

void main() {
    // ===== CH1 =====
    vec4 ch1Color = vec4(0.0);
    vec2 ch1Coords = texCoordVarying;
    if (ch1HMirror == 1) {
        if (ch1Coords.x > width / 2.0) ch1Coords.x = abs(width - ch1Coords.x);
    }
    if (ch1VMirror == 1) {
        if (ch1Coords.y > height / 2.0) ch1Coords.y = abs(height - ch1Coords.y);
    }
    ch1Coords -= ch1Center;
    ch1Coords *= ch1Scale;
    ch1Coords += ch1Center;
    ch1Color = sampleRect(ch1Tex, ch1Coords);
    if (ch1Coords.x > ch1Dimensions.x || ch1Coords.y > ch1Dimensions.y) ch1Color = vec4(0.0, 0.0, 0.0, 1.0);
    if (ch1Coords.x < 0.0 || ch1Coords.y < 0.0) ch1Color = vec4(0.0, 0.0, 0.0, 1.0);
    if (ch1PixelSwitch == 1) {
        ch1Color = pixelate(float(ch1XPixelScale), float(ch1YPixelScale),
                            ch1Coords, ch1Tex, ch1PixelMix, ch1Color, ch1PixelBrightscale);
    }
    vec3 ch1ColorHsb = rgb2hsv(ch1Color.rgb);
    ch1ColorHsb = ch1ColorHsb * (1.0 + ch1HsbAttenuate);
    if (ch1HueInvert == 1)        ch1ColorHsb.x = 1.0 - ch1ColorHsb.x;
    if (ch1SaturationInvert == 1) ch1ColorHsb.y = 1.0 - ch1ColorHsb.y;
    if (ch1BrightInvert == 1)     ch1ColorHsb.z = 1.0 - ch1ColorHsb.z;
    if (ch1QuantizeSwitch == 1) {
        ch1ColorHsb.z = colorQuantize(ch1ColorHsb.z, ch1QuantizeAmount, ch1QuantizeAmountDenom);
    }
    ch1Color.rgb = hsv2rgb(ch1ColorHsb);

    // ===== CH2 =====
    vec4 ch2Color = vec4(0.0);
    vec2 ch2Coords = texCoordVarying;
    ch2Coords -= ch2Center; ch2Coords *= ch2Scale; ch2Coords += ch2Center;
    ch2Color = sampleRect(ch2Tex, ch2Coords);
    if (ch2Coords.x > ch2Dimensions.x || ch2Coords.y > ch2Dimensions.y) ch2Color = vec4(0.0, 0.0, 0.0, 1.0);
    if (ch2Coords.x < 0.0 || ch2Coords.y < 0.0) ch2Color = vec4(0.0, 0.0, 0.0, 1.0);
    if (ch2PixelSwitch == 1) {
        ch2Color = pixelate(float(ch2XPixelScale), float(ch2YPixelScale),
                            ch2Coords, ch2Tex, ch2PixelMix, ch2Color, ch2PixelBrightscale);
    }
    vec3 ch2ColorHsb = rgb2hsv(ch2Color.rgb);
    ch2ColorHsb = ch2ColorHsb * (1.0 + ch2HsbAttenuate);
    if (ch2HueInvert == 1)        ch2ColorHsb.x = 1.0 - ch2ColorHsb.x;
    if (ch2SaturationInvert == 1) ch2ColorHsb.y = 1.0 - ch2ColorHsb.y;
    if (ch2BrightInvert == 1)     ch2ColorHsb.z = 1.0 - ch2ColorHsb.z;
    if (ch2QuantizeSwitch == 1) {
        ch2ColorHsb.z = colorQuantize(ch2ColorHsb.z, ch2QuantizeAmount, ch2QuantizeAmountDenom);
    }
    ch2Color.rgb = hsv2rgb(ch2ColorHsb);

    vec2 center = vec2(width / 2.0, height / 2.0);

    // ===== fb0 GEOMETRY =====
    float fb0Texmod = fb0TexmodLogic.x * ch1ColorHsb.z + fb0TexmodLogic.y * ch2ColorHsb.z;
    vec2 fb0_coord = texCoordVarying;
    fb0_coord = kaleidoscope(fb0_coord,
        fb0KaleidoscopeSegments + fb0KaleidoscopeSegmentsTexmod * fb0Texmod,
        fb0KaleidoscopeSlice    + fb0KaleidoscopeSliceTexmod    * fb0Texmod);
    fb0_coord -= center;
    fb0_coord = fb0_coord * (fb0_rescale.z + fb0RescaleTexmod.z * fb0Texmod);
    fb0_coord.xy = fb0_rescale.xy + fb0_coord.xy;
    fb0_coord.x = fb0RescaleTexmod.x * fb0Texmod + fb0_coord.x + center.x;
    fb0_coord.y = fb0RescaleTexmod.y * fb0Texmod + fb0_coord.y + center.y;
    if (fb0HorizontalMirror == 1) { if (fb0_coord.x > width  / 2.0) fb0_coord.x = abs(width  - fb0_coord.x); }
    if (fb0VerticalMirror   == 1) { if (fb0_coord.y > height / 2.0) fb0_coord.y = abs(height - fb0_coord.y); }
    fb0_coord = rotate(fb0_coord, fb0Rotate + fb0RotateTexmod * fb0Texmod, fb0RotateMode);
    fb0_coord = shear(fb0_coord, fb0ShearMatrix + fb0ShearMatrixTexmod * fb0Texmod);
    fb0_coord = fisheye(fb0_coord, fb0FisheyeAmount + fb0FisheyeAmountTexmod * fb0Texmod,
                        fb0FisheyeCenter + fb0FisheyeCenterTexmod * fb0Texmod);
    fb0_coord = spiralize(fb0_coord, fb0SpiralAmount + fb0SpiralAmountTexmod * fb0Texmod,
                          fb0SpiralAngle + fb0SpiralAngleTexmod * fb0Texmod,
                          fb0SpiralCenter + fb0SpiralCenterTexmod * fb0Texmod);
    if (fb0_toroid_switch == 1) fb0_coord = wrapCoord(fb0_coord);
    if (fb0_toroid_switch == 2) fb0_coord = mirrorCoord(fb0_coord);
    vec4 fb0Color = sampleRect(fb0, fb0_coord);
    if (abs(fb0_coord.x - width / 2.0) >= width / 2.0 || abs(fb0_coord.y - height / 2.0) >= height / 2.0) fb0Color = vec4(0.0, 0.0, 0.0, 1.0);
    if (fb0PixelSwitch == 1) {
        fb0Color = pixelate(float(fb0XPixelScale) + float(fb0XPixelScaleTexmod) * fb0Texmod,
                            float(fb0YPixelScale) + float(fb0YPixelScaleTexmod) * fb0Texmod,
                            fb0_coord, fb0,
                            fb0PixelMix + fb0PixelMixTexmod * fb0Texmod,
                            fb0Color,
                            fb0PixelBrightscale + fb0PixelBrightscaleTexmod * fb0Texmod);
    }

    // ===== fb1 GEOMETRY =====
    float fb1Texmod = fb1TexmodLogic.x * ch1ColorHsb.z + fb1TexmodLogic.y * ch2ColorHsb.z;
    vec2 fb1_coord = texCoordVarying;
    fb1_coord = kaleidoscope(fb1_coord, fb1KaleidoscopeSegments + fb1KaleidoscopeSegmentsTexmod * fb1Texmod,
                             fb1KaleidoscopeSlice + fb1KaleidoscopeSliceTexmod * fb1Texmod);
    fb1_coord -= center;
    fb1_coord = fb1_coord * (fb1_rescale.z + fb1RescaleTexmod.z * fb1Texmod);
    fb1_coord.xy = fb1_rescale.xy + fb1_coord.xy;
    fb1_coord.x = fb1RescaleTexmod.x * fb1Texmod + fb1_coord.x + center.x;
    fb1_coord.y = fb1RescaleTexmod.y * fb1Texmod + fb1_coord.y + center.y;
    if (fb1HorizontalMirror == 1) { if (fb1_coord.x > width  / 2.0) fb1_coord.x = abs(width  - fb1_coord.x); }
    if (fb1VerticalMirror   == 1) { if (fb1_coord.y > height / 2.0) fb1_coord.y = abs(height - fb1_coord.y); }
    fb1_coord = rotate(fb1_coord, fb1Rotate + fb1RotateTexmod * fb1Texmod, fb1RotateMode);
    fb1_coord = shear(fb1_coord, fb1ShearMatrix + fb1ShearMatrixTexmod * fb1Texmod);
    fb1_coord = fisheye(fb1_coord, fb1FisheyeAmount + fb1FisheyeAmountTexmod * fb1Texmod,
                        fb1FisheyeCenter + fb1FisheyeCenterTexmod * fb1Texmod);
    fb1_coord = spiralize(fb1_coord, fb1SpiralAmount + fb1SpiralAmountTexmod * fb1Texmod,
                          fb1SpiralAngle + fb1SpiralAngleTexmod * fb1Texmod,
                          fb1SpiralCenter + fb1SpiralCenterTexmod * fb1Texmod);
    if (fb1_toroid_switch == 1) fb1_coord = wrapCoord(fb1_coord);
    if (fb1_toroid_switch == 2) fb1_coord = mirrorCoord(fb1_coord);
    vec4 fb1Color = sampleRect(fb1, fb1_coord);
    if (abs(fb1_coord.x - width / 2.0) >= width / 2.0 || abs(fb1_coord.y - height / 2.0) >= height / 2.0) fb1Color = vec4(0.0, 0.0, 0.0, 1.0);
    if (fb1PixelSwitch == 1) {
        fb1Color = pixelate(float(fb1XPixelScale) + float(fb1XPixelScaleTexmod) * fb1Texmod,
                            float(fb1YPixelScale) + float(fb1YPixelScaleTexmod) * fb1Texmod,
                            fb1_coord, fb1,
                            fb1PixelMix + fb1PixelMixTexmod * fb1Texmod,
                            fb1Color,
                            fb1PixelBrightscale + fb1PixelBrightscaleTexmod * fb1Texmod);
    }

    // ===== fb2 GEOMETRY =====
    float fb2Texmod = fb2TexmodLogic.x * ch1ColorHsb.z + fb2TexmodLogic.y * ch2ColorHsb.z;
    vec2 fb2_coord = texCoordVarying;
    fb2_coord = kaleidoscope(fb2_coord, fb2KaleidoscopeSegments + fb2KaleidoscopeSegmentsTexmod * fb2Texmod,
                             fb2KaleidoscopeSlice + fb2KaleidoscopeSliceTexmod * fb2Texmod);
    fb2_coord -= center;
    fb2_coord = fb2_coord * (fb2_rescale.z + fb2RescaleTexmod.z * fb2Texmod);
    fb2_coord.xy = fb2_rescale.xy + fb2_coord.xy;
    fb2_coord.x = fb2RescaleTexmod.x * fb2Texmod + fb2_coord.x + center.x;
    fb2_coord.y = fb2RescaleTexmod.y * fb2Texmod + fb2_coord.y + center.y;
    if (fb2HorizontalMirror == 1) { if (fb2_coord.x > width  / 2.0) fb2_coord.x = abs(width  - fb2_coord.x); }
    if (fb2VerticalMirror   == 1) { if (fb2_coord.y > height / 2.0) fb2_coord.y = abs(height - fb2_coord.y); }
    fb2_coord = rotate(fb2_coord, fb2Rotate + fb2RotateTexmod * fb2Texmod, fb2RotateMode);
    fb2_coord = shear(fb2_coord, fb2ShearMatrix + fb2ShearMatrixTexmod * fb2Texmod);
    fb2_coord = fisheye(fb2_coord, fb2FisheyeAmount + fb2FisheyeAmountTexmod * fb2Texmod,
                        fb2FisheyeCenter + fb2FisheyeCenterTexmod * fb2Texmod);
    fb2_coord = spiralize(fb2_coord, fb2SpiralAmount + fb2SpiralAmountTexmod * fb2Texmod,
                          fb2SpiralAngle + fb2SpiralAngleTexmod * fb2Texmod,
                          fb2SpiralCenter + fb2SpiralCenterTexmod * fb2Texmod);
    if (fb2_toroid_switch == 1) fb2_coord = wrapCoord(fb2_coord);
    if (fb2_toroid_switch == 2) fb2_coord = mirrorCoord(fb2_coord);
    vec4 fb2Color = sampleRect(fb2, fb2_coord);
    if (abs(fb2_coord.x - width / 2.0) >= width / 2.0 || abs(fb2_coord.y - height / 2.0) >= height / 2.0) fb2Color = vec4(0.0, 0.0, 0.0, 1.0);
    if (fb2PixelSwitch == 1) {
        fb2Color = pixelate(float(fb2XPixelScale) + float(fb2XPixelScaleTexmod) * fb2Texmod,
                            float(fb2YPixelScale) + float(fb2YPixelScaleTexmod) * fb2Texmod,
                            fb2_coord, fb2,
                            fb2PixelMix + fb2PixelMixTexmod * fb2Texmod,
                            fb2Color,
                            fb2PixelBrightscale + fb2PixelBrightscaleTexmod * fb2Texmod);
    }

    // ===== fb3 GEOMETRY =====
    float fb3Texmod = fb3TexmodLogic.x * ch1ColorHsb.z + fb3TexmodLogic.y * ch2ColorHsb.z;
    vec2 fb3_coord = texCoordVarying;
    fb3_coord = kaleidoscope(fb3_coord, fb3KaleidoscopeSegments + fb3KaleidoscopeSegmentsTexmod * fb3Texmod,
                             fb3KaleidoscopeSlice + fb3KaleidoscopeSliceTexmod * fb3Texmod);
    fb3_coord -= center;
    fb3_coord = fb3_coord * (fb3_rescale.z + fb3RescaleTexmod.z * fb3Texmod);
    fb3_coord.xy = fb3_rescale.xy + fb3_coord.xy;
    fb3_coord.x = fb3RescaleTexmod.x * fb3Texmod + fb3_coord.x + center.x;
    fb3_coord.y = fb3RescaleTexmod.y * fb3Texmod + fb3_coord.y + center.y;
    if (fb3HorizontalMirror == 1) { if (fb3_coord.x > width  / 2.0) fb3_coord.x = abs(width  - fb3_coord.x); }
    if (fb3VerticalMirror   == 1) { if (fb3_coord.y > height / 2.0) fb3_coord.y = abs(height - fb3_coord.y); }
    fb3_coord = rotate(fb3_coord, fb3Rotate + fb3RotateTexmod * fb3Texmod, fb3RotateMode);
    fb3_coord = shear(fb3_coord, fb3ShearMatrix + fb3ShearMatrixTexmod * fb3Texmod);
    fb3_coord = fisheye(fb3_coord, fb3FisheyeAmount + fb3FisheyeAmountTexmod * fb3Texmod,
                        fb3FisheyeCenter + fb3FisheyeCenterTexmod * fb3Texmod);
    fb3_coord = spiralize(fb3_coord, fb3SpiralAmount + fb3SpiralAmountTexmod * fb3Texmod,
                          fb3SpiralAngle + fb3SpiralAngleTexmod * fb3Texmod,
                          fb3SpiralCenter + fb3SpiralCenterTexmod * fb3Texmod);
    if (fb3_toroid_switch == 1) fb3_coord = wrapCoord(fb3_coord);
    if (fb3_toroid_switch == 2) fb3_coord = mirrorCoord(fb3_coord);
    vec4 fb3Color = sampleRect(fb3, fb3_coord);
    if (abs(fb3_coord.x - width / 2.0) >= width / 2.0 || abs(fb3_coord.y - height / 2.0) >= height / 2.0) fb3Color = vec4(0.0, 0.0, 0.0, 1.0);
    if (fb3PixelSwitch == 1) {
        fb3Color = pixelate(float(fb3XPixelScale) + float(fb3XPixelScaleTexmod) * fb3Texmod,
                            float(fb3YPixelScale) + float(fb3YPixelScaleTexmod) * fb3Texmod,
                            fb3_coord, fb3,
                            fb3PixelMix + fb3PixelMixTexmod * fb3Texmod,
                            fb3Color,
                            fb3PixelBrightscale + fb3PixelBrightscaleTexmod * fb3Texmod);
    }

    vec3 fb0ColorHsb = rgb2hsv(fb0Color.rgb);
    vec3 fb1ColorHsb = rgb2hsv(fb1Color.rgb);
    vec3 fb2ColorHsb = rgb2hsv(fb2Color.rgb);
    vec3 fb3ColorHsb = rgb2hsv(fb3Color.rgb);

    // ===== fb0 COLOR =====
    fb0ColorHsb.x = hueShaper(fb0ColorHsb.x, fb0HueShaper + fb0Texmod * fb0HueShaperTexmod);
    fb0ColorHsb = (fb0ColorHsb + fb0HsbOffset + fb0Texmod * fb0HsbOffsetTexmod)
                * (fb0HsbAttenuate + fb0Texmod * fb0HsbAttenuateTexmod);
    fb0ColorHsb.x = mix(fb0ColorHsb.x, colorQuantize(fb0ColorHsb.x, fb0ColorQuantize.x, fb0ColorQuantizeDenom.x), fb0ColorQuantizeMix.x);
    fb0ColorHsb.y = mix(fb0ColorHsb.y, colorQuantize(fb0ColorHsb.y, fb0ColorQuantize.y, fb0ColorQuantizeDenom.y), fb0ColorQuantizeMix.y);
    fb0ColorHsb.z = mix(fb0ColorHsb.z, colorQuantize(fb0ColorHsb.z, fb0ColorQuantize.z, fb0ColorQuantizeDenom.z), fb0ColorQuantizeMix.z);
    fb0ColorHsb.x = mix(fb0ColorHsb.x, dither2(fb0ColorHsb.x, fb0_coord, fb0HueDitherAmount),        fb0HueDitherMix);
    fb0ColorHsb.y = mix(fb0ColorHsb.y, dither2(fb0ColorHsb.y, fb0_coord, fb0SaturationDitherAmount), fb0SaturationDitherMix);
    fb0ColorHsb.z = mix(fb0ColorHsb.z, dither2(fb0ColorHsb.z, fb0_coord, fb0BrightDitherAmount),     fb0BrightDitherMix);
    if (fb0HsbInvert.x == 1.0) fb0ColorHsb.x = 1.0 - fb0ColorHsb.x;
    if (fb0HsbInvert.y == 1.0) fb0ColorHsb.y = 1.0 - fb0ColorHsb.y;
    if (fb0HsbInvert.z == 1.0) fb0ColorHsb.z = 1.0 - fb0ColorHsb.z;
    if (fb0SaturationOverflow == 0) fb0ColorHsb.y = clamp(fb0ColorHsb.y, 0.0, 1.0);
    if (fb0SaturationOverflow == 1) fb0ColorHsb.y = wrap(fb0ColorHsb.y);
    if (fb0SaturationOverflow == 2) fb0ColorHsb.y = foldover(fb0ColorHsb.y);
    if (fb0BrightOverflow     == 0) fb0ColorHsb.z = clamp(fb0ColorHsb.z, 0.0, 1.0);
    if (fb0BrightOverflow     == 1) fb0ColorHsb.z = wrap(fb0ColorHsb.z);
    if (fb0BrightOverflow     == 2) fb0ColorHsb.z = foldover(fb0ColorHsb.z);
    fb0ColorHsb = pow(max(fb0ColorHsb, 0.0), fb0PowMap + fb0Texmod * fb0HsbPowMapTexmod);

    // ===== fb1 COLOR =====
    fb1ColorHsb.x = hueShaper(fb1ColorHsb.x, fb1HueShaper + fb1Texmod * fb1HueShaperTexmod);
    fb1ColorHsb = (fb1ColorHsb + fb1HsbOffset + fb1Texmod * fb1HsbOffsetTexmod)
                * (fb1HsbAttenuate + fb1Texmod * fb1HsbAttenuateTexmod);
    fb1ColorHsb.x = mix(fb1ColorHsb.x, colorQuantize(fb1ColorHsb.x, fb1ColorQuantize.x, fb1ColorQuantizeDenom.x), fb1ColorQuantizeMix.x);
    fb1ColorHsb.y = mix(fb1ColorHsb.y, colorQuantize(fb1ColorHsb.y, fb1ColorQuantize.y, fb1ColorQuantizeDenom.y), fb1ColorQuantizeMix.y);
    fb1ColorHsb.z = mix(fb1ColorHsb.z, colorQuantize(fb1ColorHsb.z, fb1ColorQuantize.z, fb1ColorQuantizeDenom.z), fb1ColorQuantizeMix.z);
    fb1ColorHsb.x = mix(fb1ColorHsb.x, dither2(fb1ColorHsb.x, fb1_coord, fb1HueDitherAmount),        fb1HueDitherMix);
    fb1ColorHsb.y = mix(fb1ColorHsb.y, dither2(fb1ColorHsb.y, fb1_coord, fb1SaturationDitherAmount), fb1SaturationDitherMix);
    fb1ColorHsb.z = mix(fb1ColorHsb.z, dither2(fb1ColorHsb.z, fb1_coord, fb1BrightDitherAmount),     fb1BrightDitherMix);
    if (fb1HsbInvert.x == 1.0) fb1ColorHsb.x = 1.0 - fb1ColorHsb.x;
    if (fb1HsbInvert.y == 1.0) fb1ColorHsb.y = 1.0 - fb1ColorHsb.y;
    if (fb1HsbInvert.z == 1.0) fb1ColorHsb.z = 1.0 - fb1ColorHsb.z;
    if (fb1SaturationOverflow == 0) fb1ColorHsb.y = clamp(fb1ColorHsb.y, 0.0, 1.0);
    if (fb1SaturationOverflow == 1) fb1ColorHsb.y = wrap(fb1ColorHsb.y);
    if (fb1SaturationOverflow == 2) fb1ColorHsb.y = foldover(fb1ColorHsb.y);
    if (fb1BrightOverflow     == 0) fb1ColorHsb.z = clamp(fb1ColorHsb.z, 0.0, 1.0);
    if (fb1BrightOverflow     == 1) fb1ColorHsb.z = wrap(fb1ColorHsb.z);
    if (fb1BrightOverflow     == 2) fb1ColorHsb.z = foldover(fb1ColorHsb.z);
    fb1ColorHsb = pow(max(fb1ColorHsb, 0.0), fb1PowMap + fb1Texmod * fb1HsbPowMapTexmod);

    // ===== fb2 COLOR =====
    fb2ColorHsb.x = hueShaper(fb2ColorHsb.x, fb2HueShaper + fb2Texmod * fb2HueShaperTexmod);
    fb2ColorHsb = (fb2ColorHsb + fb2HsbOffset + fb2Texmod * fb2HsbOffsetTexmod)
                * (fb2HsbAttenuate + fb2Texmod * fb2HsbAttenuateTexmod);
    fb2ColorHsb.x = mix(fb2ColorHsb.x, colorQuantize(fb2ColorHsb.x, fb2ColorQuantize.x, fb2ColorQuantizeDenom.x), fb2ColorQuantizeMix.x);
    fb2ColorHsb.y = mix(fb2ColorHsb.y, colorQuantize(fb2ColorHsb.y, fb2ColorQuantize.y, fb2ColorQuantizeDenom.y), fb2ColorQuantizeMix.y);
    fb2ColorHsb.z = mix(fb2ColorHsb.z, colorQuantize(fb2ColorHsb.z, fb2ColorQuantize.z, fb2ColorQuantizeDenom.z), fb2ColorQuantizeMix.z);
    fb2ColorHsb.x = mix(fb2ColorHsb.x, dither2(fb2ColorHsb.x, fb2_coord, fb2HueDitherAmount),        fb2HueDitherMix);
    fb2ColorHsb.y = mix(fb2ColorHsb.y, dither2(fb2ColorHsb.y, fb2_coord, fb2SaturationDitherAmount), fb2SaturationDitherMix);
    fb2ColorHsb.z = mix(fb2ColorHsb.z, dither2(fb2ColorHsb.z, fb2_coord, fb2BrightDitherAmount),     fb2BrightDitherMix);
    if (fb2HsbInvert.x == 1.0) fb2ColorHsb.x = 1.0 - fb2ColorHsb.x;
    if (fb2HsbInvert.y == 1.0) fb2ColorHsb.y = 1.0 - fb2ColorHsb.y;
    if (fb2HsbInvert.z == 1.0) fb2ColorHsb.z = 1.0 - fb2ColorHsb.z;
    if (fb2SaturationOverflow == 0) fb2ColorHsb.y = clamp(fb2ColorHsb.y, 0.0, 1.0);
    if (fb2SaturationOverflow == 1) fb2ColorHsb.y = wrap(fb2ColorHsb.y);
    if (fb2SaturationOverflow == 2) fb2ColorHsb.y = foldover(fb2ColorHsb.y);
    if (fb2BrightOverflow     == 0) fb2ColorHsb.z = clamp(fb2ColorHsb.z, 0.0, 1.0);
    if (fb2BrightOverflow     == 1) fb2ColorHsb.z = wrap(fb2ColorHsb.z);
    if (fb2BrightOverflow     == 2) fb2ColorHsb.z = foldover(fb2ColorHsb.z);
    fb2ColorHsb = pow(max(fb2ColorHsb, 0.0), fb2PowMap + fb2Texmod * fb2HsbPowMapTexmod);

    // ===== fb3 COLOR =====
    fb3ColorHsb.x = hueShaper(fb3ColorHsb.x, fb3HueShaper + fb3Texmod * fb3HueShaperTexmod);
    fb3ColorHsb = (fb3ColorHsb + fb3HsbOffset + fb3Texmod * fb3HsbOffsetTexmod)
                * (fb3HsbAttenuate + fb3Texmod * fb3HsbAttenuateTexmod);
    fb3ColorHsb.x = mix(fb3ColorHsb.x, colorQuantize(fb3ColorHsb.x, fb3ColorQuantize.x, fb3ColorQuantizeDenom.x), fb3ColorQuantizeMix.x);
    fb3ColorHsb.y = mix(fb3ColorHsb.y, colorQuantize(fb3ColorHsb.y, fb3ColorQuantize.y, fb3ColorQuantizeDenom.y), fb3ColorQuantizeMix.y);
    fb3ColorHsb.z = mix(fb3ColorHsb.z, colorQuantize(fb3ColorHsb.z, fb3ColorQuantize.z, fb3ColorQuantizeDenom.z), fb3ColorQuantizeMix.z);
    fb3ColorHsb.x = mix(fb3ColorHsb.x, dither2(fb3ColorHsb.x, fb3_coord, fb3HueDitherAmount),        fb3HueDitherMix);
    fb3ColorHsb.y = mix(fb3ColorHsb.y, dither2(fb3ColorHsb.y, fb3_coord, fb3SaturationDitherAmount), fb3SaturationDitherMix);
    fb3ColorHsb.z = mix(fb3ColorHsb.z, dither2(fb3ColorHsb.z, fb3_coord, fb3BrightDitherAmount),     fb3BrightDitherMix);
    if (fb3HsbInvert.x == 1.0) fb3ColorHsb.x = 1.0 - fb3ColorHsb.x;
    if (fb3HsbInvert.y == 1.0) fb3ColorHsb.y = 1.0 - fb3ColorHsb.y;
    if (fb3HsbInvert.z == 1.0) fb3ColorHsb.z = 1.0 - fb3ColorHsb.z;
    if (fb3SaturationOverflow == 0) fb3ColorHsb.y = clamp(fb3ColorHsb.y, 0.0, 1.0);
    if (fb3SaturationOverflow == 1) fb3ColorHsb.y = wrap(fb3ColorHsb.y);
    if (fb3SaturationOverflow == 2) fb3ColorHsb.y = foldover(fb3ColorHsb.y);
    if (fb3BrightOverflow     == 0) fb3ColorHsb.z = clamp(fb3ColorHsb.z, 0.0, 1.0);
    if (fb3BrightOverflow     == 1) fb3ColorHsb.z = wrap(fb3ColorHsb.z);
    if (fb3BrightOverflow     == 2) fb3ColorHsb.z = foldover(fb3ColorHsb.z);
    fb3ColorHsb = pow(max(fb3ColorHsb, 0.0), fb3PowMap + fb3Texmod * fb3HsbPowMapTexmod);

    fb0Color = vec4(hsv2rgb(fb0ColorHsb), 1.0);
    fb1Color = vec4(hsv2rgb(fb1ColorHsb), 1.0);
    fb2Color = vec4(hsv2rgb(fb2ColorHsb), 1.0);
    fb3Color = vec4(hsv2rgb(fb3ColorHsb), 1.0);

    // ===== MASKS =====
    float maskWidth  = 1280.0;
    float maskHeight = 720.0;
    float maskWidthRatio  = maskWidth  / width;
    float maskHeightRatio = maskHeight / height;
    vec2  maskCenter = vec2(center.x * maskWidthRatio, center.y * maskHeightRatio);

    // fb0 mask
    vec4 fb0MaskColor = vec4(0.0);
    if (fb0MaskTexmod != 4) {
        vec2 mc = texCoordVarying;
        mc.x = maskWidthRatio  * mc.x;
        mc.y = maskHeightRatio * mc.y;
        mc -= maskCenter;
        mc *= (fb0MaskZ + fb0MaskZTexmod * fb0Texmod);
        if (fb0MaskTileMode == 1) {
            mc += maskCenter;
            mc = mod(mc, vec2((fb0MaskTileAmount + fb0MaskTileAmountTexmod * fb0Texmod) * width,
                              (fb0MaskTileAmount + fb0MaskTileAmountTexmod * fb0Texmod) * height));
            mc -= maskCenter;
        }
        if (fb0MaskTileMode == 3) {
            mc += maskCenter;
            mc = spiralize(mc, 1.0, 1.57, vec2(0.0));
            mc = mod(mc, vec2((fb0MaskTileAmount + fb0MaskTileAmountTexmod * fb0Texmod) * width,
                              (fb0MaskTileAmount + fb0MaskTileAmountTexmod * fb0Texmod) * height));
            mc -= maskCenter;
        }
        mc += vec2(fb0MaskX + fb0MaskXTexmod * fb0Texmod,
                   fb0MaskY + fb0MaskYTexmod * fb0Texmod) + maskCenter;
        mc.x /= maskWidthRatio; mc.y /= maskHeightRatio;
        mc = rotate(mc, fb0MaskRotate + fb0MaskRotateTexmod * fb0Texmod, 0);
        mc.x *= maskWidthRatio; mc.y *= maskHeightRatio;
        if (fb0MaskTileMode == 2) {
            mc = mod(mc, vec2((fb0MaskTileAmount + fb0MaskTileAmountTexmod * fb0Texmod) * width,
                              (fb0MaskTileAmount + fb0MaskTileAmountTexmod * fb0Texmod) * height));
        }
        fb0MaskColor = texture(fb0Mask, mc / vec2(maskWidth, maskHeight));
    }
    if (fb0MaskTexmod == 4) {
        float q = colorQuantize(fb0Texmod + fb0MaskTexmodOffset, fb0MaskTexmodQuantizeAmount, fb0MaskTexmodQuantizeInvert);
        fb0MaskColor = mix(vec4(fb0Texmod, fb0Texmod, fb0Texmod, 1.0),
                           vec4(q, q, q, 1.0),
                           fb0MaskTexmodQuantizeMix);
    }

    // fb1 mask
    vec4 fb1MaskColor = vec4(0.0);
    if (fb1MaskTexmod != 4) {
        vec2 mc = texCoordVarying;
        mc.x = maskWidthRatio * mc.x; mc.y = maskHeightRatio * mc.y;
        mc -= maskCenter;
        mc *= (fb1MaskZ + fb1MaskZTexmod * fb1Texmod);
        if (fb1MaskTileMode == 1) {
            mc += maskCenter;
            mc = mod(mc, vec2((fb1MaskTileAmount + fb1MaskTileAmountTexmod * fb1Texmod) * width,
                              (fb1MaskTileAmount + fb1MaskTileAmountTexmod * fb1Texmod) * height));
            mc -= maskCenter;
        }
        if (fb1MaskTileMode == 3) {
            mc += maskCenter;
            mc = spiralize(mc, 1.0, 1.57, vec2(0.0));
            mc = mod(mc, vec2((fb1MaskTileAmount + fb1MaskTileAmountTexmod * fb1Texmod) * width,
                              (fb1MaskTileAmount + fb1MaskTileAmountTexmod * fb1Texmod) * height));
            mc -= maskCenter;
        }
        mc += vec2(fb1MaskX + fb1MaskXTexmod * fb1Texmod,
                   fb1MaskY + fb1MaskYTexmod * fb1Texmod) + maskCenter;
        mc.x /= maskWidthRatio; mc.y /= maskHeightRatio;
        mc = rotate(mc, fb1MaskRotate + fb1MaskRotateTexmod * fb1Texmod, 0);
        mc.x *= maskWidthRatio; mc.y *= maskHeightRatio;
        if (fb1MaskTileMode == 2) {
            mc = mod(mc, vec2((fb1MaskTileAmount + fb1MaskTileAmountTexmod * fb1Texmod) * width,
                              (fb1MaskTileAmount + fb1MaskTileAmountTexmod * fb1Texmod) * height));
        }
        fb1MaskColor = texture(fb1Mask, mc / vec2(maskWidth, maskHeight));
    }
    if (fb1MaskTexmod == 4) {
        float q = colorQuantize(fb1Texmod + fb1MaskTexmodOffset, fb1MaskTexmodQuantizeAmount, fb1MaskTexmodQuantizeInvert);
        fb1MaskColor = mix(vec4(fb1Texmod, fb1Texmod, fb1Texmod, 1.0), vec4(q, q, q, 1.0), fb1MaskTexmodQuantizeMix);
    }

    // fb2 mask
    vec4 fb2MaskColor = vec4(0.0);
    if (fb2MaskTexmod != 4) {
        vec2 mc = texCoordVarying;
        mc.x = maskWidthRatio * mc.x; mc.y = maskHeightRatio * mc.y;
        mc -= maskCenter;
        mc *= (fb2MaskZ + fb2MaskZTexmod * fb2Texmod);
        if (fb2MaskTileMode == 1) {
            mc += maskCenter;
            mc = mod(mc, vec2((fb2MaskTileAmount + fb2MaskTileAmountTexmod * fb2Texmod) * width,
                              (fb2MaskTileAmount + fb2MaskTileAmountTexmod * fb2Texmod) * height));
            mc -= maskCenter;
        }
        if (fb2MaskTileMode == 3) {
            mc += maskCenter;
            mc = spiralize(mc, 1.0, 1.57, vec2(0.0));
            mc = mod(mc, vec2((fb2MaskTileAmount + fb2MaskTileAmountTexmod * fb2Texmod) * width,
                              (fb2MaskTileAmount + fb2MaskTileAmountTexmod * fb2Texmod) * height));
            mc -= maskCenter;
        }
        mc += vec2(fb2MaskX + fb2MaskXTexmod * fb2Texmod,
                   fb2MaskY + fb2MaskYTexmod * fb2Texmod) + maskCenter;
        mc.x /= maskWidthRatio; mc.y /= maskHeightRatio;
        mc = rotate(mc, fb2MaskRotate + fb2MaskRotateTexmod * fb2Texmod, 0);
        mc.x *= maskWidthRatio; mc.y *= maskHeightRatio;
        if (fb2MaskTileMode == 2) {
            mc = mod(mc, vec2((fb2MaskTileAmount + fb2MaskTileAmountTexmod * fb2Texmod) * width,
                              (fb2MaskTileAmount + fb2MaskTileAmountTexmod * fb2Texmod) * height));
        }
        fb2MaskColor = texture(fb2Mask, mc / vec2(maskWidth, maskHeight));
    }
    if (fb2MaskTexmod == 4) {
        float q = colorQuantize(fb2Texmod + fb2MaskTexmodOffset, fb2MaskTexmodQuantizeAmount, fb2MaskTexmodQuantizeInvert);
        fb2MaskColor = mix(vec4(fb2Texmod, fb2Texmod, fb2Texmod, 1.0), vec4(q, q, q, 1.0), fb2MaskTexmodQuantizeMix);
    }

    // fb3 mask
    vec4 fb3MaskColor = vec4(0.0);
    if (fb3MaskTexmod != 4) {
        vec2 mc = texCoordVarying;
        mc.x = maskWidthRatio * mc.x; mc.y = maskHeightRatio * mc.y;
        mc -= maskCenter;
        mc *= (fb3MaskZ + fb3MaskZTexmod * fb3Texmod);
        if (fb3MaskTileMode == 1) {
            mc += maskCenter;
            mc = mod(mc, vec2((fb3MaskTileAmount + fb3MaskTileAmountTexmod * fb3Texmod) * width,
                              (fb3MaskTileAmount + fb3MaskTileAmountTexmod * fb3Texmod) * height));
            mc -= maskCenter;
        }
        if (fb3MaskTileMode == 3) {
            mc += maskCenter;
            mc = spiralize(mc, 1.0, 1.57, vec2(0.0));
            mc = mod(mc, vec2((fb3MaskTileAmount + fb3MaskTileAmountTexmod * fb3Texmod) * width,
                              (fb3MaskTileAmount + fb3MaskTileAmountTexmod * fb3Texmod) * height));
            mc -= maskCenter;
        }
        mc += vec2(fb3MaskX + fb3MaskXTexmod * fb3Texmod,
                   fb3MaskY + fb3MaskYTexmod * fb3Texmod) + maskCenter;
        mc.x /= maskWidthRatio; mc.y /= maskHeightRatio;
        mc = rotate(mc, fb3MaskRotate + fb3MaskRotateTexmod * fb3Texmod, 0);
        mc.x *= maskWidthRatio; mc.y *= maskHeightRatio;
        if (fb3MaskTileMode == 2) {
            mc = mod(mc, vec2((fb3MaskTileAmount + fb3MaskTileAmountTexmod * fb3Texmod) * width,
                              (fb3MaskTileAmount + fb3MaskTileAmountTexmod * fb3Texmod) * height));
        }
        fb3MaskColor = texture(fb3Mask, mc / vec2(maskWidth, maskHeight));
    }
    if (fb3MaskTexmod == 4) {
        float q = colorQuantize(fb3Texmod + fb3MaskTexmodOffset, fb3MaskTexmodQuantizeAmount, fb3MaskTexmodQuantizeInvert);
        fb3MaskColor = mix(vec4(fb3Texmod, fb3Texmod, fb3Texmod, 1.0), vec4(q, q, q, 1.0), fb3MaskTexmodQuantizeMix);
    }

    // ===== COMPOSITE =====
    vec4 mixout_color = ch1Color;

    // ch2
    vec3 keyValue = vec3(ch2LumakeyLevel);
    if (ch2KeyMode == 1) keyValue = vec3(ch2ChromakeyRed, ch2ChromakeyGreen, ch2ChromakeyBlue);
    mixout_color = mixnKeyVideo(ch1Color, ch2Color, ch2Mix, ch2MixType, ch2KeyThreshold, ch2KeySoft,
                                keyValue, ch2KeyOrder, ch2MixOverflow, vec4(0.0), 0);

    // fb0
    keyValue = vec3(fb0LumakeyLevel + fb0LumakeyLevelTexmod * fb0Texmod);
    int maskSwitch = 0;
    if (fb0KeyMode == 1) keyValue = vec3(fb0ChromakeyRed   + fb0ChromakeyRedTexmod   * fb0Texmod,
                                         fb0ChromakeyGreen + fb0ChromakeyGreenTexmod * fb0Texmod,
                                         fb0ChromakeyBlue  + fb0ChromakeyBlueTexmod  * fb0Texmod);
    if (fb0KeyMode == 2) maskSwitch = 1;
    mixout_color = mixnKeyVideo(mixout_color, fb0Color, fb0Mix + fb0MixTexmod * fb0Texmod,
                                fb0MixType, fb0KeyThreshold + fb0KeyThresholdTexmod * fb0Texmod,
                                fb0KeySoft + fb0KeySoftTexmod * fb0Texmod, keyValue,
                                fb0KeyOrder, fb0MixOverflow, fb0MaskColor, maskSwitch);

    // fb1
    keyValue = vec3(fb1LumakeyLevel + fb1LumakeyLevelTexmod * fb1Texmod);
    maskSwitch = 0;
    if (fb1KeyMode == 1) keyValue = vec3(fb1ChromakeyRed   + fb1ChromakeyRedTexmod   * fb1Texmod,
                                         fb1ChromakeyGreen + fb1ChromakeyGreenTexmod * fb1Texmod,
                                         fb1ChromakeyBlue  + fb1ChromakeyBlueTexmod  * fb1Texmod);
    if (fb1KeyMode == 2) maskSwitch = 1;
    mixout_color = mixnKeyVideo(mixout_color, fb1Color, fb1Mix + fb1MixTexmod * fb1Texmod,
                                fb1MixType, fb1KeyThreshold + fb1KeyThresholdTexmod * fb1Texmod,
                                fb1KeySoft + fb1KeySoftTexmod * fb1Texmod, keyValue,
                                fb1KeyOrder, fb1MixOverflow, fb1MaskColor, maskSwitch);

    // fb2
    keyValue = vec3(fb2LumakeyLevel + fb2LumakeyLevelTexmod * fb2Texmod);
    maskSwitch = 0;
    if (fb2KeyMode == 1) keyValue = vec3(fb2ChromakeyRed   + fb2ChromakeyRedTexmod   * fb2Texmod,
                                         fb2ChromakeyGreen + fb2ChromakeyGreenTexmod * fb2Texmod,
                                         fb2ChromakeyBlue  + fb2ChromakeyBlueTexmod  * fb2Texmod);
    if (fb2KeyMode == 2) maskSwitch = 1;
    mixout_color = mixnKeyVideo(mixout_color, fb2Color, fb2Mix + fb2MixTexmod * fb2Texmod,
                                fb2MixType, fb2KeyThreshold + fb2KeyThresholdTexmod * fb2Texmod,
                                fb2KeySoft + fb2KeySoftTexmod * fb2Texmod, keyValue,
                                fb2KeyOrder, fb2MixOverflow, fb2MaskColor, maskSwitch);

    // fb3
    keyValue = vec3(fb3LumakeyLevel + fb3LumakeyLevelTexmod * fb3Texmod);
    maskSwitch = 0;
    if (fb3KeyMode == 1) keyValue = vec3(fb3ChromakeyRed   + fb3ChromakeyRedTexmod   * fb3Texmod,
                                         fb3ChromakeyGreen + fb3ChromakeyGreenTexmod * fb3Texmod,
                                         fb3ChromakeyBlue  + fb3ChromakeyBlueTexmod  * fb3Texmod);
    if (fb3KeyMode == 2) maskSwitch = 1;
    mixout_color = mixnKeyVideo(mixout_color, fb3Color, fb3Mix + fb3MixTexmod * fb3Texmod,
                                fb3MixType, fb3KeyThreshold + fb3KeyThresholdTexmod * fb3Texmod,
                                fb3KeySoft + fb3KeySoftTexmod * fb3Texmod, keyValue,
                                fb3KeyOrder, fb3MixOverflow, fb3MaskColor, maskSwitch);

    fragColor = mixout_color;
}
