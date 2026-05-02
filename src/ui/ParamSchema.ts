// Comprehensive parameter schema. Every entry maps to a field on the State
// object (which in turn maps to a uniform in mixer.frag). Defaults and ranges
// are sourced from GuiApp.h in the original Video_Waaaves project so the web
// UI exposes the same controls a desktop user has.
//
// The AdvancedPanel renders this schema directly; no per-control hand-coding.

export type Ctl =
  | {
      kind: "slider";
      field: string;
      index?: number;       // for vec2/3/4 components
      label: string;
      min: number;
      max: number;
      step?: number;
      asInt?: boolean;
      lfo?: boolean;        // true → also create an LFO entry for this param
    }
  | { kind: "toggle"; field: string; label: string; index?: number }
  | { kind: "combo";  field: string; label: string; options: string[] };

export interface SubSection { title: string; ctls: Ctl[]; }
export interface Section    { id: string; title: string; subs: SubSection[]; }

// ---------- per-channel template (CH1, CH2) ----------
function chSection(p: "ch1" | "ch2", title: string): Section {
  const subs: SubSection[] = [
    {
      title: "Adjust",
      ctls: [
        { kind: "slider", field: `${p}Scale`, label: "Scale", min: 0, max: 5, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}HsbAttenuate`, index: 0, label: "Hue Attenuate", min: -1, max: 2, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}HsbAttenuate`, index: 1, label: "Sat Attenuate", min: -1, max: 2, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}HsbAttenuate`, index: 2, label: "Bright Attenuate", min: -1, max: 2, step: 0.001, lfo: true },
        { kind: "toggle", field: `${p}QuantizeSwitch`, label: "Quantize" },
        { kind: "slider", field: `${p}QuantizeAmount`, label: "Quantize Amount", min: 1, max: 32, step: 1, asInt: true, lfo: true },
        { kind: "toggle", field: `${p}HueInvert`, label: "Hue Invert" },
        { kind: "toggle", field: `${p}SaturationInvert`, label: "Sat Invert" },
        { kind: "toggle", field: `${p}BrightInvert`, label: "Bright Invert" },
        { kind: "toggle", field: `${p}HMirror`, label: "Horizontal Mirror" },
        { kind: "toggle", field: `${p}VMirror`, label: "Vertical Mirror" },
      ],
    },
    {
      title: "Pixelate",
      ctls: [
        { kind: "toggle", field: `${p}PixelSwitch`, label: "Pixelate On" },
        { kind: "slider", field: `${p}XPixelScale`, label: "X Pixel Scale", min: 1, max: 256, step: 1, asInt: true, lfo: true },
        { kind: "slider", field: `${p}YPixelScale`, label: "Y Pixel Scale", min: 1, max: 256, step: 1, asInt: true, lfo: true },
        { kind: "slider", field: `${p}PixelMix`, label: "Pixel Mix", min: -2, max: 2, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}PixelBrightscale`, label: "Pixel Bright Scale", min: -2, max: 2, step: 0.001, lfo: true },
      ],
    },
  ];

  if (p === "ch2") {
    subs.unshift({
      title: "Mix & Key",
      ctls: [
        { kind: "combo",  field: "ch2KeyOrder",   label: "Key Order",     options: ["ch1→ch2", "ch2→ch1"] },
        { kind: "combo",  field: "ch2MixType",    label: "Mix Type",      options: ["lerp", "add", "difference", "mult", "dodge"] },
        { kind: "slider", field: "ch2Mix",        label: "Mix Amount",    min: -2, max: 2, step: 0.001, lfo: true },
        { kind: "combo",  field: "ch2MixOverflow",label: "Overflow",      options: ["clamp", "wrap", "fold"] },
        { kind: "combo",  field: "ch2KeyMode",    label: "Key Mode",      options: ["lumakey", "chromakey"] },
        { kind: "slider", field: "ch2LumakeyLevel", label: "Luma Level",  min: 0, max: 1, step: 0.001, lfo: true },
        { kind: "slider", field: "ch2ChromakeyRed",   label: "Chroma R",  min: 0, max: 1, step: 0.001, lfo: true },
        { kind: "slider", field: "ch2ChromakeyGreen", label: "Chroma G",  min: 0, max: 1, step: 0.001, lfo: true },
        { kind: "slider", field: "ch2ChromakeyBlue",  label: "Chroma B",  min: 0, max: 1, step: 0.001, lfo: true },
        { kind: "slider", field: "ch2KeyThreshold",   label: "Key Thresh", min: 0, max: 1.732, step: 0.001, lfo: true },
        { kind: "slider", field: "ch2KeySoft",        label: "Key Soft",   min: 0, max: 1.732, step: 0.001, lfo: true },
      ],
    });
  }
  return { id: p, title, subs };
}

// ---------- per-feedback template (FB0..FB3) ----------
function fbSection(p: "fb0" | "fb1" | "fb2" | "fb3", title: string): Section {
  const subs: SubSection[] = [
    {
      title: "Mix & Key",
      ctls: [
        { kind: "slider", field: `${p}DelayAmount`, label: "Delay (frames)", min: 0, max: 29, step: 1, asInt: true, lfo: true },
        { kind: "slider", field: `${p}Mix`,         label: "Mix",            min: 0, max: 1, step: 0.001, lfo: true },
        { kind: "combo",  field: `${p}MixType`,     label: "Mix Type",       options: ["lerp", "add", "difference", "mult", "dodge"] },
        { kind: "combo",  field: `${p}MixOverflow`, label: "Overflow",       options: ["clamp", "wrap", "fold"] },
        { kind: "combo",  field: `${p}KeyOrder`,    label: "Key Order",      options: ["fb→prev", "prev→fb"] },
        { kind: "combo",  field: `${p}KeyMode`,     label: "Key Mode",       options: ["lumakey", "chromakey", "mask"] },
        { kind: "slider", field: `${p}LumakeyLevel`,  label: "Luma Level",  min: 0, max: 1, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}ChromakeyRed`,  label: "Chroma R",    min: 0, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}ChromakeyGreen`,label: "Chroma G",    min: 0, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}ChromakeyBlue`, label: "Chroma B",    min: 0, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}KeyThreshold`,  label: "Key Thresh",  min: 0, max: 1.732, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}KeySoft`,       label: "Key Soft",    min: 0, max: 1.732, step: 0.001 },
      ],
    },
    {
      title: "Color",
      ctls: [
        { kind: "slider", field: `${p}HsbOffset`,    index: 0, label: "Hue Offset",       min: -1, max: 1, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}HsbOffset`,    index: 1, label: "Sat Offset",       min: -1, max: 1, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}HsbOffset`,    index: 2, label: "Bright Offset",    min: -1, max: 1, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}HsbAttenuate`, index: 0, label: "Hue Attenuate",    min: 0, max: 4, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}HsbAttenuate`, index: 1, label: "Sat Attenuate",    min: 0, max: 4, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}HsbAttenuate`, index: 2, label: "Bright Attenuate", min: 0, max: 4, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}HueShaper`,    label: "Hue Shaper",     min: 0, max: 1, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}PowMap`, index: 0, label: "Hue PowMap",     min: 0.1, max: 4, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}PowMap`, index: 1, label: "Sat PowMap",     min: 0.1, max: 4, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}PowMap`, index: 2, label: "Bright PowMap",  min: 0.1, max: 4, step: 0.001, lfo: true },
        { kind: "toggle", field: `${p}HsbInvert`, index: 0, label: "Hue Invert" },
        { kind: "toggle", field: `${p}HsbInvert`, index: 1, label: "Sat Invert" },
        { kind: "toggle", field: `${p}HsbInvert`, index: 2, label: "Bright Invert" },
        { kind: "combo",  field: `${p}SaturationOverflow`, label: "Sat Overflow",    options: ["clamp", "wrap", "fold"] },
        { kind: "combo",  field: `${p}BrightOverflow`,     label: "Bright Overflow", options: ["clamp", "wrap", "fold"] },
        // Quantize / dither
        { kind: "slider", field: `${p}ColorQuantize`,    index: 0, label: "Hue Quantize",      min: 1, max: 256, step: 1, asInt: true, lfo: true },
        { kind: "slider", field: `${p}ColorQuantizeMix`, index: 0, label: "Hue Quantize Mix",  min: 0, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}ColorQuantize`,    index: 1, label: "Sat Quantize",      min: 1, max: 256, step: 1, asInt: true, lfo: true },
        { kind: "slider", field: `${p}ColorQuantizeMix`, index: 1, label: "Sat Quantize Mix",  min: 0, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}ColorQuantize`,    index: 2, label: "Bright Quantize",   min: 1, max: 256, step: 1, asInt: true, lfo: true },
        { kind: "slider", field: `${p}ColorQuantizeMix`, index: 2, label: "Bright Quantize Mix", min: 0, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}HueDitherAmount`,        label: "Hue Dither Amount",  min: 1, max: 128, step: 1, asInt: true },
        { kind: "slider", field: `${p}HueDitherMix`,           label: "Hue Dither Mix",     min: 0, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}SaturationDitherAmount`, label: "Sat Dither Amount",  min: 1, max: 128, step: 1, asInt: true },
        { kind: "slider", field: `${p}SaturationDitherMix`,    label: "Sat Dither Mix",     min: 0, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}BrightDitherAmount`,     label: "Bright Dither Amount", min: 1, max: 128, step: 1, asInt: true },
        { kind: "slider", field: `${p}BrightDitherMix`,        label: "Bright Dither Mix",  min: 0, max: 1, step: 0.001 },
      ],
    },
    {
      title: "Geometry",
      ctls: [
        { kind: "slider", field: `${p}_rescale`, index: 0, label: "X Displace", min: -100, max: 100, step: 0.1, lfo: true },
        { kind: "slider", field: `${p}_rescale`, index: 1, label: "Y Displace", min: -100, max: 100, step: 0.1, lfo: true },
        { kind: "slider", field: `${p}_rescale`, index: 2, label: "Z Scale",    min: 0.5, max: 1.5, step: 0.0001, lfo: true },
        { kind: "slider", field: `${p}Rotate`,            label: "Rotate (rad)", min: -Math.PI, max: Math.PI, step: 0.001, lfo: true },
        { kind: "toggle", field: `${p}RotateMode`,        label: "Rotate Aspect" },
        { kind: "slider", field: `${p}ShearMatrix`, index: 0, label: "Shear A", min: -2, max: 2, step: 0.001 },
        { kind: "slider", field: `${p}ShearMatrix`, index: 1, label: "Shear B", min: -2, max: 2, step: 0.001 },
        { kind: "slider", field: `${p}ShearMatrix`, index: 2, label: "Shear C", min: -2, max: 2, step: 0.001 },
        { kind: "slider", field: `${p}ShearMatrix`, index: 3, label: "Shear D", min: -2, max: 2, step: 0.001 },
        { kind: "slider", field: `${p}FisheyeAmount`, label: "Fisheye Amount", min: -0.3, max: 0.3, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}FisheyeCenter`, index: 0, label: "Fisheye X", min: -1, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}FisheyeCenter`, index: 1, label: "Fisheye Y", min: -1, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}SpiralAmount`,  label: "Spiral Amount",  min: -0.3, max: 0.3, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}SpiralAngle`,   label: "Spiral Angle",   min: -Math.PI, max: Math.PI, step: 0.001, lfo: true },
        { kind: "slider", field: `${p}SpiralCenter`, index: 0, label: "Spiral X", min: -1, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}SpiralCenter`, index: 1, label: "Spiral Y", min: -1, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}KaleidoscopeSegments`, label: "Kaleidoscope Segments", min: 0, max: 21, step: 1, asInt: true, lfo: true },
        { kind: "slider", field: `${p}KaleidoscopeSlice`,    label: "Kaleidoscope Slice",    min: 0, max: 2 * Math.PI, step: 0.001, lfo: true },
        { kind: "toggle", field: `${p}HorizontalMirror`, label: "H Mirror" },
        { kind: "toggle", field: `${p}VerticalMirror`,   label: "V Mirror" },
        { kind: "combo",  field: `${p}_toroid_switch`,   label: "Edge Mode", options: ["clamp", "toroid", "mirror"] },
      ],
    },
    {
      title: "Mask",
      ctls: [
        { kind: "slider", field: `${p}MaskX`,           label: "Mask X",            min: -640, max: 640, step: 0.5 },
        { kind: "slider", field: `${p}MaskY`,           label: "Mask Y",            min: -360, max: 360, step: 0.5 },
        { kind: "slider", field: `${p}MaskZ`,           label: "Mask Z (scale)",    min: 0.1, max: 4, step: 0.001 },
        { kind: "slider", field: `${p}MaskRotate`,      label: "Mask Rotate",       min: -2 * Math.PI, max: 2 * Math.PI, step: 0.001 },
        { kind: "slider", field: `${p}MaskTileAmount`,  label: "Mask Tile Amount",  min: 0, max: 2, step: 0.001 },
        { kind: "combo",  field: `${p}MaskTileMode`,    label: "Mask Tile Mode",    options: ["off", "basic", "alt rotate", "spiral"] },
      ],
    },
    {
      title: "Pixelate",
      ctls: [
        { kind: "toggle", field: `${p}PixelSwitch`,        label: "Pixelate On" },
        { kind: "slider", field: `${p}XPixelScale`,        label: "X Pixel Scale", min: 1, max: 256, step: 1, asInt: true, lfo: true },
        { kind: "slider", field: `${p}YPixelScale`,        label: "Y Pixel Scale", min: 1, max: 256, step: 1, asInt: true, lfo: true },
        { kind: "slider", field: `${p}PixelMix`,           label: "Pixel Mix", min: -2, max: 2, step: 0.001 },
        { kind: "slider", field: `${p}PixelBrightscale`,   label: "Pixel Brightness Scale", min: -2, max: 2, step: 0.001 },
      ],
    },
    {
      title: "Reactivity (Texmod)",
      ctls: [
        { kind: "slider", field: `${p}TexmodLogic`, index: 0, label: "← from Channel 1", min: 0, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}TexmodLogic`, index: 1, label: "← from Channel 2", min: 0, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}MixTexmod`,                 label: "Mix → Bright",       min: -1, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}RotateTexmod`,              label: "Rotate → Bright",    min: -0.5, max: 0.5, step: 0.001 },
        { kind: "slider", field: `${p}FisheyeAmountTexmod`,       label: "Fisheye → Bright",   min: -0.3, max: 0.3, step: 0.001 },
        { kind: "slider", field: `${p}SpiralAmountTexmod`,        label: "Spiral → Bright",    min: -0.3, max: 0.3, step: 0.001 },
        { kind: "slider", field: `${p}SpiralAngleTexmod`,         label: "Spiral Angle → B",   min: -Math.PI, max: Math.PI, step: 0.001 },
        { kind: "slider", field: `${p}KaleidoscopeSegmentsTexmod`,label: "Kaleido Seg → B",    min: -10, max: 10, step: 0.1 },
        { kind: "slider", field: `${p}HsbOffsetTexmod`,    index: 0, label: "Hue Off → Bright",  min: -0.5, max: 0.5, step: 0.001 },
        { kind: "slider", field: `${p}HsbOffsetTexmod`,    index: 2, label: "Bright Off → B",    min: -0.5, max: 0.5, step: 0.001 },
        { kind: "slider", field: `${p}HsbAttenuateTexmod`, index: 0, label: "Hue Att → Bright",  min: -2, max: 2, step: 0.001 },
        { kind: "slider", field: `${p}HsbAttenuateTexmod`, index: 1, label: "Sat Att → Bright",  min: -2, max: 2, step: 0.001 },
        { kind: "slider", field: `${p}HsbAttenuateTexmod`, index: 2, label: "Bright Att → B",    min: -2, max: 2, step: 0.001 },
        { kind: "slider", field: `${p}LumakeyLevelTexmod`,        label: "Luma Lvl → Bright",  min: -1, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}KeyThresholdTexmod`,        label: "Key Thresh → B",     min: -1, max: 1, step: 0.001 },
        { kind: "slider", field: `${p}MaskZTexmod`,               label: "Mask Z → Bright",    min: -2, max: 2, step: 0.001 },
        { kind: "slider", field: `${p}MaskRotateTexmod`,          label: "Mask Rot → Bright",  min: -Math.PI, max: Math.PI, step: 0.001 },
      ],
    },
  ];
  return { id: p, title, subs };
}

const captureSection: Section = {
  id: "capture",
  title: "3D Capture (feedback transform)",
  subs: [{
    title: "Translate + Rotate",
    ctls: [
      { kind: "slider", field: "captureTranslate", index: 0, label: "X Translate", min: -200, max: 200, step: 0.1, lfo: true },
      { kind: "slider", field: "captureTranslate", index: 1, label: "Y Translate", min: -200, max: 200, step: 0.1, lfo: true },
      { kind: "slider", field: "captureTranslate", index: 2, label: "Z Translate", min: -200, max: 200, step: 0.1 },
      { kind: "slider", field: "captureRotate",    index: 0, label: "X Rotate",    min: -0.3, max: 0.3, step: 0.001, lfo: true },
      { kind: "slider", field: "captureRotate",    index: 1, label: "Y Rotate",    min: -0.3, max: 0.3, step: 0.001, lfo: true },
      { kind: "slider", field: "captureRotate",    index: 2, label: "Z Rotate",    min: -0.3, max: 0.3, step: 0.001, lfo: true },
    ],
  }],
};

const blurSharpenSection: Section = {
  id: "global",
  title: "Global Blur + Sharpen",
  subs: [
    {
      title: "Blur",
      ctls: [
        { kind: "slider", field: "blur_amount",        label: "Blur Amount",     min: 0, max: 1, step: 0.001, lfo: true },
        { kind: "slider", field: "blur_radius",        label: "Blur Radius",     min: 0, max: 16, step: 0.01, lfo: true },
        { kind: "slider", field: "texmod_blur_amount", label: "Reactivity Amt",  min: -1, max: 1, step: 0.001 },
        { kind: "slider", field: "texmod_blur_radius", label: "Reactivity Rad",  min: -16, max: 16, step: 0.01 },
      ],
    },
    {
      title: "Sharpen",
      ctls: [
        { kind: "slider", field: "sharpen_amount", label: "Sharpen Amount", min: 0, max: 1, step: 0.001, lfo: true },
        { kind: "slider", field: "sharpen_radius", label: "Sharpen Radius", min: 0, max: 8, step: 0.01, lfo: true },
        { kind: "slider", field: "sharpen_boost",  label: "Sharpen Boost",  min: -0.3, max: 0.3, step: 0.001, lfo: true },
        { kind: "slider", field: "texmod_sharpen_amount", label: "Reactivity Amt",   min: -1, max: 1, step: 0.001 },
        { kind: "slider", field: "texmod_sharpen_radius", label: "Reactivity Rad",   min: -8, max: 8, step: 0.01 },
        { kind: "slider", field: "texmod_sharpen_boost",  label: "Reactivity Boost", min: -0.3, max: 0.3, step: 0.001 },
      ],
    },
  ],
};

export const SCHEMA: Section[] = [
  chSection("ch1", "Channel 1"),
  chSection("ch2", "Channel 2"),
  fbSection("fb0", "Feedback 0"),
  fbSection("fb1", "Feedback 1"),
  fbSection("fb2", "Feedback 2"),
  fbSection("fb3", "Feedback 3"),
  blurSharpenSection,
  captureSection,
];

// Walk the schema and return every control marked lfo: true. The LFO bank uses
// these to know which fields can be modulated.
export function lfoableControls(): Ctl[] {
  const out: Ctl[] = [];
  for (const s of SCHEMA) {
    for (const sub of s.subs) {
      for (const c of sub.ctls) {
        if (c.kind === "slider" && c.lfo) out.push(c);
      }
    }
  }
  return out;
}
