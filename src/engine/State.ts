// Single source of truth for ALL engine parameters. Field names match the GLSL
// uniform names in src/shaders/mixer.frag, blur.frag, sharpen.frag verbatim so
// uploadUniforms() can iterate without translation.
//
// Ranges/defaults are taken from GuiApp.cpp in the original Video_Waaaves
// project. The full ~400-parameter surface is defined here even though the
// macro UI only exposes a curated subset; this lets future versions (or the
// "Advanced" drawer) light up additional knobs without engine changes.

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];
export type Vec4 = [number, number, number, number];

export interface State {
  // ===== render target & timing =====
  width: number;
  height: number;
  inverseWidth: number;
  inverseHeight: number;

  // ===== ch1 =====
  ch1Dimensions: Vec2;
  ch1AspectRatio: number;
  ch1Center: Vec2;
  ch1Scale: number;
  ch1HsbAttenuate: Vec3;
  ch1QuantizeAmount: number;
  ch1QuantizeAmountDenom: number;
  ch1QuantizeSwitch: number;
  ch1HueInvert: number;
  ch1SaturationInvert: number;
  ch1BrightInvert: number;
  ch1HMirror: number;
  ch1VMirror: number;
  ch1PixelSwitch: number;
  ch1XPixelScale: number;
  ch1YPixelScale: number;
  ch1PixelMix: number;
  ch1PixelBrightscale: number;

  // ===== ch2 =====
  ch2Dimensions: Vec2;
  ch2AspectRatio: number;
  ch2Center: Vec2;
  ch2Scale: number;
  ch2HsbAttenuate: Vec3;
  ch2QuantizeAmount: number;
  ch2QuantizeAmountDenom: number;
  ch2QuantizeSwitch: number;
  ch2HueInvert: number;
  ch2SaturationInvert: number;
  ch2BrightInvert: number;
  ch2KeyOrder: number;
  ch2KeyMode: number;
  ch2MixType: number;
  ch2MixOverflow: number;
  ch2LumakeyLevel: number;
  ch2ChromakeyRed: number;
  ch2ChromakeyGreen: number;
  ch2ChromakeyBlue: number;
  ch2KeyThreshold: number;
  ch2KeySoft: number;
  ch2Mix: number;
  ch2PixelSwitch: number;
  ch2XPixelScale: number;
  ch2YPixelScale: number;
  ch2PixelMix: number;
  ch2PixelBrightscale: number;

  // ===== feedback layers (fb0..fb3) — same shape repeated; index by name =====
  // For brevity the type uses an indexed record below.
  [key: string]: number | Vec2 | Vec3 | Vec4;
}

// Per-feedback-layer template (8 sections × 4 layers = many fields).
// Returns a flat object with keys like fb0Mix, fb0Rotate, etc.
function fbDefaults(prefix: "fb0" | "fb1" | "fb2" | "fb3", overrides: Record<string, number | Vec2 | Vec3 | Vec4> = {}): Record<string, number | Vec2 | Vec3 | Vec4> {
  const d: Record<string, number | Vec2 | Vec3 | Vec4> = {
    [`${prefix}LumakeyLevel`]:     0.5,
    [`${prefix}KeyThreshold`]:     0.0,
    [`${prefix}ChromakeyRed`]:     0.0,
    [`${prefix}ChromakeyGreen`]:   0.0,
    [`${prefix}ChromakeyBlue`]:    0.0,
    [`${prefix}KeyMode`]:          0,
    [`${prefix}KeySoft`]:          1.0,
    [`${prefix}Mix`]:               0.0,
    [`${prefix}MixType`]:           0,
    [`${prefix}KeyOrder`]:          0,
    [`${prefix}MixOverflow`]:       0,
    [`${prefix}MaskX`]:             0.0,
    [`${prefix}MaskY`]:             0.0,
    [`${prefix}MaskZ`]:             1.0,
    [`${prefix}MaskRotate`]:        0.0,
    [`${prefix}MaskTileAmount`]:    1.0,
    [`${prefix}MaskTileMode`]:      0,
    [`${prefix}MaskTexmod`]:        0,
    [`${prefix}MaskTexmodOffset`]:  0.0,
    [`${prefix}MaskTexmodQuantizeAmount`]:  8.0,
    [`${prefix}MaskTexmodQuantizeInvert`]:  0.125,
    [`${prefix}MaskTexmodQuantizeMix`]:     0.0,
    [`${prefix}HsbInvert`]:         [0, 0, 0] as Vec3,
    [`${prefix}HsbOffset`]:         [0, 0, 0] as Vec3,
    [`${prefix}HsbAttenuate`]:      [1, 1, 1] as Vec3,
    [`${prefix}HueShaper`]:         0.0,
    [`${prefix}PowMap`]:            [1, 1, 1] as Vec3,
    [`${prefix}ColorQuantize`]:     [128, 128, 128] as Vec3,
    [`${prefix}ColorQuantizeDenom`]: [1/128, 1/128, 1/128] as Vec3,
    [`${prefix}ColorQuantizeMix`]:  [0, 0, 0] as Vec3,
    [`${prefix}HueDitherMix`]:        0.0,
    [`${prefix}HueDitherAmount`]:     8.0,
    [`${prefix}SaturationDitherMix`]: 0.0,
    [`${prefix}SaturationDitherAmount`]: 8.0,
    [`${prefix}BrightDitherMix`]:     0.0,
    [`${prefix}BrightDitherAmount`]:  8.0,
    [`${prefix}SaturationOverflow`]:  0,
    [`${prefix}BrightOverflow`]:      0,
    [`${prefix}_rescale`]:            [0, 0, 1] as Vec3,
    [`${prefix}Rotate`]:              0.0,
    [`${prefix}ShearMatrix`]:         [1, 0, 0, 1] as Vec4,
    [`${prefix}RotateMode`]:          1,
    [`${prefix}FisheyeAmount`]:       0.0,
    [`${prefix}FisheyeCenter`]:       [0, 0] as Vec2,
    [`${prefix}SpiralAmount`]:        0.0,
    [`${prefix}SpiralAngle`]:         0.0,
    [`${prefix}SpiralCenter`]:        [0, 0] as Vec2,
    [`${prefix}KaleidoscopeSegments`]: 0.0,
    [`${prefix}KaleidoscopeSlice`]:    0.0,
    [`${prefix}HorizontalMirror`]:     0,
    [`${prefix}VerticalMirror`]:       0,
    [`${prefix}_toroid_switch`]:       0,

    // texmod fields (default 0 — no reactive modulation)
    [`${prefix}LumakeyLevelTexmod`]: 0.0,
    [`${prefix}ChromakeyRedTexmod`]: 0.0, [`${prefix}ChromakeyGreenTexmod`]: 0.0, [`${prefix}ChromakeyBlueTexmod`]: 0.0,
    [`${prefix}KeyThresholdTexmod`]: 0.0, [`${prefix}KeySoftTexmod`]: 0.0, [`${prefix}MixTexmod`]: 0.0,
    [`${prefix}MaskXTexmod`]: 0.0, [`${prefix}MaskYTexmod`]: 0.0, [`${prefix}MaskZTexmod`]: 0.0,
    [`${prefix}MaskRotateTexmod`]: 0.0, [`${prefix}MaskTileAmountTexmod`]: 0.0,
    [`${prefix}HsbOffsetTexmod`]:    [0, 0, 0] as Vec3,
    [`${prefix}HsbAttenuateTexmod`]: [0, 0, 0] as Vec3,
    [`${prefix}HsbPowMapTexmod`]:    [0, 0, 0] as Vec3,
    [`${prefix}HueShaperTexmod`]:    0.0,
    [`${prefix}ColorQuantizeTexmod`]:      [0, 0, 0] as Vec3,
    [`${prefix}ColorQuantizeDenomTexmod`]: [0, 0, 0] as Vec3,
    [`${prefix}ColorQuantizeMixTexmod`]:   [0, 0, 0] as Vec3,
    [`${prefix}HueDitherMixTexmod`]: 0.0, [`${prefix}HueDitherAmountTexmod`]: 0.0,
    [`${prefix}SaturationDitherMixTexmod`]: 0.0, [`${prefix}SaturationDitherAmountTexmod`]: 0.0,
    [`${prefix}BrightDitherMixTexmod`]: 0.0, [`${prefix}BrightDitherAmountTexmod`]: 0.0,
    [`${prefix}RescaleTexmod`]: [0, 0, 0] as Vec3,
    [`${prefix}RotateTexmod`]:  0.0,
    [`${prefix}ShearMatrixTexmod`]: [0, 0, 0, 0] as Vec4,
    [`${prefix}FisheyeAmountTexmod`]: 0.0, [`${prefix}FisheyeCenterTexmod`]: [0, 0] as Vec2,
    [`${prefix}SpiralAmountTexmod`]:  0.0, [`${prefix}SpiralAngleTexmod`]:   0.0,
    [`${prefix}SpiralCenterTexmod`]:  [0, 0] as Vec2,
    [`${prefix}KaleidoscopeSegmentsTexmod`]: 0.0, [`${prefix}KaleidoscopeSliceTexmod`]: 0.0,
    [`${prefix}TexmodLogic`]: [0, 0] as Vec2,

    [`${prefix}PixelSwitch`]: 0,
    [`${prefix}XPixelScale`]: 64,
    [`${prefix}YPixelScale`]: 64,
    [`${prefix}PixelMix`]: 1.0,
    [`${prefix}PixelBrightscale`]: 0.0,
    [`${prefix}_pixel_texmod_logic`]: [0, 0] as Vec2,
    [`${prefix}XPixelScaleTexmod`]: 0,
    [`${prefix}YPixelScaleTexmod`]: 0,
    [`${prefix}PixelMixTexmod`]: 0.0,
    [`${prefix}PixelBrightscaleTexmod`]: 0.0,
  };
  return { ...d, ...overrides };
}

export function defaultState(width: number, height: number): State {
  const s: State = {
    width,
    height,
    inverseWidth: 1 / width,
    inverseHeight: 1 / height,

    // ch1
    ch1Dimensions: [width, height],
    ch1AspectRatio: width / height,
    ch1Center: [width / 2, height / 2],
    ch1Scale: 1.0,
    ch1HsbAttenuate: [0, 0, 0],
    ch1QuantizeAmount: 32,
    ch1QuantizeAmountDenom: 1 / 32,
    ch1QuantizeSwitch: 0,
    ch1HueInvert: 0, ch1SaturationInvert: 0, ch1BrightInvert: 0,
    ch1HMirror: 0, ch1VMirror: 0,
    ch1PixelSwitch: 0, ch1XPixelScale: 64, ch1YPixelScale: 64,
    ch1PixelMix: 1.0, ch1PixelBrightscale: 0.0,

    // ch2
    ch2Dimensions: [width, height],
    ch2AspectRatio: width / height,
    ch2Center: [width / 2, height / 2],
    ch2Scale: 1.0,
    ch2HsbAttenuate: [0, 0, 0],
    ch2QuantizeAmount: 32,
    ch2QuantizeAmountDenom: 1 / 32,
    ch2QuantizeSwitch: 0,
    ch2HueInvert: 0, ch2SaturationInvert: 0, ch2BrightInvert: 0,
    ch2KeyOrder: 0, ch2KeyMode: 0, ch2MixType: 0, ch2MixOverflow: 0,
    ch2LumakeyLevel: 0.5,
    ch2ChromakeyRed: 0, ch2ChromakeyGreen: 0, ch2ChromakeyBlue: 0,
    ch2KeyThreshold: 0, ch2KeySoft: 1.0, ch2Mix: 0.0,
    ch2PixelSwitch: 0, ch2XPixelScale: 64, ch2YPixelScale: 64,
    ch2PixelMix: 1.0, ch2PixelBrightscale: 0.0,

    // global blur/sharpen
    blur_amount: 0.0,
    blur_radius: 1.0,
    texmod_blur_amount: 0.0,
    texmod_blur_radius: 0.0,
    sharpen_amount: 0.0,
    sharpen_radius: 1.0,
    sharpen_boost: 0.0,
    texmod_sharpen_amount: 0.0,
    texmod_sharpen_radius: 0.0,
    texmod_sharpen_boost: 0.0,

    // capture-transform applied when stamping fbo_draw → past frames
    captureTranslate: [0, 0, 0] as Vec3,
    captureRotate:    [0, 0, 0] as Vec3, // X, Y, Z radians

    // fb0 starts at safe values; the macro UI applies its own defaults on mount.
    ...fbDefaults("fb0", {
      fb0_rescale: [0, 0, 0.98] as Vec3, // tiny zoom for classic feedback bloom when fb0Mix > 0
    }),
    ...fbDefaults("fb1"),
    ...fbDefaults("fb2"),
    ...fbDefaults("fb3"),

    // delay (frames into the past) for each feedback layer
    fb0DelayAmount: 1,
    fb1DelayAmount: 5,
    fb2DelayAmount: 10,
    fb3DelayAmount: 20,
  } as State;

  return s;
}
