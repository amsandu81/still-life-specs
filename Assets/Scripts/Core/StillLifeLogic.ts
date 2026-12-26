/**
 * Pure TypeScript domain logic, 4-stop symmetric lighting, 2D/3D projection math,
 * and continuous proximity-driven painter choreography for Still Life.
 *
 * Kept strictly free of Lens Studio runtime globals so all state transitions,
 * distance fade curves, monotonic canvas latching, continuous pause/resume brush
 * progress, additive luminance floors, and 3D-to-2D SVG guide equations can be
 * verified deterministically in Node unit tests as well as inside Lens Studio.
 */

export type FormId = "mug" | "apple" | "vase";
export type SunStopId = "far-left" | "upper-left" | "upper-right" | "far-right";
export type AppPhase = "setup" | "flattening" | "step1" | "step2" | "step3" | "finished";
export type PaintingStep = 0 | 1 | 2 | 3;
export type LatchedStage = 0 | 1 | 2 | 3;

export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface LinearRgb {
  r: number;
  g: number;
  b: number;
}

export interface LinearRgba extends LinearRgb {
  a: number;
}

export interface StillLifeState {
  phase: AppPhase;
  form: FormId;
  sun: SunStopId;
  latchedStage: LatchedStage;
  flattenProgress: number;
}

export interface UiViewSpec {
  showStartButton: boolean;
  startButtonText: string;
  showStepHeader: boolean;
  headerText: string;
  showBaseColorDot: boolean;
  baseColorHex: string;
  baseColorLinear: LinearRgb;
  showNavRow: boolean;
  leftButtonText: string;
  rightButtonText: string;
}

export interface DistanceFadeOutput {
  distanceCm: number;
  innerGuideOpacity: number;
  cornerTicksOpacity: number;
  miniatureAndHeaderOpacity: number;
  latchedStage: LatchedStage;
  didAdvanceLatch: boolean;
}

export interface FlattenKinematics {
  progress: number;
  eased: number;
  scaleXY: number;
  scaleZ: number;
  sculptureAlpha: number;
  step1ContourAlpha: number;
}

export interface FormPalette {
  label: string;
  baseHex: string;
  baseBrushHex: string;
  shadowHex: string;
  shadowDeepHex: string;
  highlightHex: string;
  highlightWarmHex: string;
  accentHex: string;
}

export interface SunStopConfig {
  id: SunStopId;
  label: string;
  orbLocalPosCm: Vec3;
  lightDirLocal: Vec3;
  terminatorBiasX: number;
  terminatorTiltY: number;
  castShadowOffsetXCm: number;
  castShadowOffsetYCm: number;
  highlightSide: -1 | 1;
  highlightHeightRatio: number;
}

export interface PainterStepState {
  activeStep: PaintingStep;
  stepProgress01: number;
  isLeaningIn: boolean;
  engagementBlend01: number;
  dipPhase01: number;
  leanInCountForStep: number;
}

export interface PainterPoseSample {
  paletteLocalPosCm: Vec3;
  paletteLocalRotDeg: Vec3;
  brushTipLocalPosCm: Vec3;
  brushLocalRotDeg: Vec3;
  activeTipColorHex: string;
  isActivelyStrokingCanvas: boolean;
  visualCrossfadeAlpha: number;
}

export const FORM_ORDER: readonly FormId[] = ["mug", "apple", "vase"];
export const SUN_STOP_ORDER: readonly SunStopId[] = [
  "far-left",
  "upper-left",
  "upper-right",
  "far-right",
];

export const CANVAS_WIDTH_CM = 24.0;
export const CANVAS_HEIGHT_CM = 18.0;
export const SVG_WIDTH_PX = 960;
export const SVG_HEIGHT_PX = 720;
export const PX_PER_CM = SVG_WIDTH_PX / CANVAS_WIDTH_CM; // 40 px/cm

export const SUN_ARC_HALF_SPAN_CM = 9.2;
export const SUN_ARC_Z_CM = 1.2;

export const EASEL_WORLD_POS_CM: Readonly<Vec3> = { x: 0, y: -6.5, z: -88.0 };
export const EASEL_WORLD_ROT_DEG: Readonly<Vec3> = { x: -15, y: 20, z: 0 };
export const LIGHT_BUDDY_LOCAL_POS_CM: Readonly<Vec3> = { x: -13.5, y: 10.5, z: 1.5 };

export const SCULPTURE_CENTER_Z_CM = 3.5;
export const PERSPECTIVE_FLATTEN_SCALE = 1.045;
export const FLATTEN_DURATION_MS = 350;
export const FLATTEN_DISSOLVE_START_MS = 200;

export const DIST_FULL_GUIDE_CM = 75.0;
export const DIST_STEP1_HOLD_START_CM = 68.0;
export const DIST_BRUSH_LATCH_CM = 62.0;
export const DIST_STEP1_HOLD_END_CM = 56.0;
export const DIST_STEP1_CLOSE_FADE_CM = 48.0;

export const PAINTER_ENGAGE_DIST_CM = DIST_BRUSH_LATCH_CM; // 62.0 cm
export const PAINTER_RETREAT_DIST_CM = 65.0; // 3 cm hysteresis against boundary jitter
export const STEP_PAINT_DURATION_SEC = 4.6; // comfortable cumulative brush time inside reach for 0% -> 100%
export const STEP_DIP_LEAD_IN_SEC = 0.48; // brief palette dip before bristles touch canvas

export const GUIDE_PAINTING_OPACITY = 0.45; // clear, non-vanishing AR guide transparency inside <= 62 cm
export const CORNER_TICKS_OPACITY = 0.25;
export const MINIATURE_DIM_OPACITY = 0.45;
export const MIN_OPAQUE_LINEAR_LUMINANCE = 0.18;

export const PALETTE_REST_POS_CM: Readonly<Vec3> = { x: -16.4, y: -10.45, z: 0.35 };
export const PALETTE_REST_ROT_DEG: Readonly<Vec3> = { x: 52, y: 18, z: -10 };
// Raised low-left painter hold: 100% visible inside 32 deg SPECS FOV at 52-60 cm without overlapping form or UI
export const PALETTE_ACTIVE_POS_CM: Readonly<Vec3> = { x: -9.8, y: -5.6, z: 4.8 };
export const PALETTE_ACTIVE_ROT_DEG: Readonly<Vec3> = { x: 38, y: 22, z: -14 };

// Local pigment dab offsets on the wooden palette surface (in palette local cm)
export const PALETTE_DAB_LOCAL_OFFSETS_CM: Readonly<Record<1 | 2 | 3, Vec3>> = {
  1: { x: -1.85, y: 1.05, z: 0.34 },
  2: { x: 0.25, y: 1.55, z: 0.34 },
  3: { x: 2.15, y: 0.72, z: 0.34 },
};

// Brush origin (0, 0, 0) is the bristle tip; handle extends along local +Z
export const BRUSH_REST_TIP_POS_CM: Readonly<Vec3> = { x: 15.0, y: -10.25, z: 0.35 };
export const BRUSH_REST_ROT_DEG: Readonly<Vec3> = { x: 18, y: 26, z: -8 };

export const AR_GUIDE_COLORS = {
  transparentBlack: "#000000",
  outlineIvory: "#FFF6E0",
  outlineEmerald: "#38F5B8",
  outlineEmeraldCore: "#DCFFF4",
  shadowCyan: "#4DF4FF",
  shadowCyanCore: "#E2FCFF",
  highlightGold: "#FFD166",
  highlightGoldCore: "#FFF9DC",
} as const;

export const STAND_IN_COMMON_COLORS = {
  linenBaseHex: "#D8C9AE",
  linenWeaveHex: "#CAB99B",
  linenWarmGrainHex: "#CFBEA1",
  linenBorderHex: "#BFA988",
  pencilSketchHex: "#877566",
  castShadowHex: "#828B99",
  castShadowSoftHex: "#959CA7",
} as const;

export const FORM_PALETTES: Readonly<Record<FormId, FormPalette>> = {
  mug: {
    label: "Mug",
    baseHex: "#D99B66",
    baseBrushHex: "#CE8F5B",
    shadowHex: "#9E7668",
    shadowDeepHex: "#967063",
    highlightHex: "#F7D794",
    highlightWarmHex: "#FCE4AE",
    accentHex: "#C78A59",
  },
  apple: {
    label: "Apple",
    baseHex: "#DE7E6A",
    baseBrushHex: "#D1715E",
    shadowHex: "#9E6E78",
    shadowDeepHex: "#9B6E78",
    highlightHex: "#FFE09E",
    highlightWarmHex: "#FFF0C2",
    accentHex: "#8E7B64",
  },
  vase: {
    label: "Vase",
    baseHex: "#88B8A8",
    baseBrushHex: "#7AA999",
    shadowHex: "#6E8A94",
    shadowDeepHex: "#6C8892",
    highlightHex: "#DCF2DF",
    highlightWarmHex: "#EAF8EC",
    accentHex: "#79A697",
  },
};

function normalizeVec3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len <= 1e-8) {
    return { x: 0, y: 0, z: 1 };
  }
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

/**
 * Shared parabolic arc equation y(x) in EaselRoot local cm for the Sun Arc track
 * and all 4 symmetric light markers (skipping x = 0 dead-center front light).
 */
export function evaluateSunArcY(xCm: number): number {
  const norm = xCm / 8.0;
  return Number((12.64 - 1.54 * norm * norm).toFixed(2));
}

export const SUN_STOP_CONFIGS: Readonly<Record<SunStopId, SunStopConfig>> = {
  "far-left": {
    id: "far-left",
    label: "Far-Left",
    orbLocalPosCm: { x: -8.0, y: evaluateSunArcY(-8.0), z: SUN_ARC_Z_CM },
    lightDirLocal: normalizeVec3({ x: -0.84, y: 0.32, z: 0.44 }),
    terminatorBiasX: 0.18,
    terminatorTiltY: 0.12,
    castShadowOffsetXCm: 2.20,
    castShadowOffsetYCm: -0.16,
    highlightSide: -1,
    highlightHeightRatio: 0.54,
  },
  "upper-left": {
    id: "upper-left",
    label: "Upper-Left",
    orbLocalPosCm: { x: -3.1, y: evaluateSunArcY(-3.1), z: SUN_ARC_Z_CM },
    lightDirLocal: normalizeVec3({ x: -0.54, y: 0.73, z: 0.42 }),
    terminatorBiasX: -0.08,
    terminatorTiltY: 0.36,
    castShadowOffsetXCm: 1.45,
    castShadowOffsetYCm: -0.28,
    highlightSide: -1,
    highlightHeightRatio: 0.70,
  },
  "upper-right": {
    id: "upper-right",
    label: "Upper-Right",
    orbLocalPosCm: { x: 3.1, y: evaluateSunArcY(3.1), z: SUN_ARC_Z_CM },
    lightDirLocal: normalizeVec3({ x: 0.54, y: 0.73, z: 0.42 }),
    terminatorBiasX: 0.08,
    terminatorTiltY: -0.36,
    castShadowOffsetXCm: -1.45,
    castShadowOffsetYCm: -0.28,
    highlightSide: 1,
    highlightHeightRatio: 0.70,
  },
  "far-right": {
    id: "far-right",
    label: "Far-Right",
    orbLocalPosCm: { x: 8.0, y: evaluateSunArcY(8.0), z: SUN_ARC_Z_CM },
    lightDirLocal: normalizeVec3({ x: 0.84, y: 0.32, z: 0.44 }),
    terminatorBiasX: -0.18,
    terminatorTiltY: -0.12,
    castShadowOffsetXCm: -2.20,
    castShadowOffsetYCm: -0.16,
    highlightSide: 1,
    highlightHeightRatio: 0.54,
  },
};

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function smoothstep01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  const u = clamp01(t);
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    z: a.z + (b.z - a.z) * u,
  };
}

export function euclideanDistance3D(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

// ---------------------------------------------------------------------------
// Additive Waveguide Color & Linear Luminance Math
// ---------------------------------------------------------------------------

export function srgbUnitToLinear(srgb01: number): number {
  const s = clamp01(srgb01);
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function linearToSrgbUnit(linear01: number): number {
  const l = clamp01(linear01);
  return l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
}

export function hexToLinearRgb(hex: string): LinearRgb {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid 6-digit hex color: "${hex}"`);
  }
  const r8 = parseInt(clean.slice(0, 2), 16) / 255;
  const g8 = parseInt(clean.slice(2, 4), 16) / 255;
  const b8 = parseInt(clean.slice(4, 6), 16) / 255;
  return {
    r: srgbUnitToLinear(r8),
    g: srgbUnitToLinear(g8),
    b: srgbUnitToLinear(b8),
  };
}

export function linearRgbToHex(rgb: LinearRgb): string {
  const toByte = (c: number): string =>
    Math.round(clamp01(linearToSrgbUnit(c)) * 255)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${toByte(rgb.r)}${toByte(rgb.g)}${toByte(rgb.b)}`;
}

export function linearLuminance(rgb: LinearRgb): number {
  return 0.2126 * clamp01(rgb.r) + 0.7152 * clamp01(rgb.g) + 0.0722 * clamp01(rgb.b);
}

export function hexLinearLuminance(hex: string): number {
  return linearLuminance(hexToLinearRgb(hex));
}

export function enforceLinearLuminanceFloor(
  rgb: LinearRgb,
  minLuminance: number = MIN_OPAQUE_LINEAR_LUMINANCE
): LinearRgb {
  const target = clamp(minLuminance, 0, 1);
  const clamped: LinearRgb = {
    r: clamp01(rgb.r),
    g: clamp01(rgb.g),
    b: clamp01(rgb.b),
  };
  const current = linearLuminance(clamped);
  if (current >= target) {
    return clamped;
  }
  if (current <= 1e-6) {
    return { r: target, g: target, b: target };
  }
  const scale = target / current;
  const scaled: LinearRgb = {
    r: clamp01(clamped.r * scale),
    g: clamp01(clamped.g * scale),
    b: clamp01(clamped.b * scale),
  };
  const afterScale = linearLuminance(scaled);
  if (afterScale >= target - 1e-6) {
    return scaled;
  }
  const deficit = target - afterScale;
  return {
    r: clamp01(scaled.r + deficit),
    g: clamp01(scaled.g + deficit),
    b: clamp01(scaled.b + deficit),
  };
}

/**
 * Rest-normal locked directional shading for 3D forms (Sculpture3DRoot and LightBuddy3D).
 * Warm gold on the sunny side and cool cyan on the shaded side; never recalculates from
 * flattened Z-normals and never exceeds 1.0 linear RGB, preventing white flash during flatten.
 */
export function evaluateSculptureVertexColor(normalLocal: Vec3, sun: SunStopId): LinearRgba {
  const n = normalizeVec3(normalLocal);
  const light = SUN_STOP_CONFIGS[sun].lightDirLocal;
  const ndotl = clamp(n.x * light.x + n.y * light.y + n.z * light.z, -1, 1);

  const shadowCyan: LinearRgb = { r: 0.14, g: 0.58, b: 0.76 };
  const midWarm: LinearRgb = { r: 0.48, g: 0.46, b: 0.42 };
  const sunnyGold: LinearRgb = { r: 0.94, g: 0.68, b: 0.24 };
  const crownGold: LinearRgb = { r: 1.0, g: 0.85, b: 0.44 };

  let out: LinearRgb;
  if (ndotl < 0) {
    const t = smoothstep01(ndotl + 1); // -1 -> 0 maps to 0 -> 1
    out = {
      r: shadowCyan.r + (midWarm.r - shadowCyan.r) * t,
      g: shadowCyan.g + (midWarm.g - shadowCyan.g) * t,
      b: shadowCyan.b + (midWarm.b - shadowCyan.b) * t,
    };
  } else if (ndotl < 0.78) {
    const t = smoothstep01(ndotl / 0.78);
    out = {
      r: midWarm.r + (sunnyGold.r - midWarm.r) * t,
      g: midWarm.g + (sunnyGold.g - midWarm.g) * t,
      b: midWarm.b + (sunnyGold.b - midWarm.b) * t,
    };
  } else {
    const t = smoothstep01((ndotl - 0.78) / 0.22);
    out = {
      r: sunnyGold.r + (crownGold.r - sunnyGold.r) * t,
      g: sunnyGold.g + (crownGold.g - sunnyGold.g) * t,
      b: sunnyGold.b + (crownGold.b - sunnyGold.b) * t,
    };
  }

  const safe = enforceLinearLuminanceFloor(out, MIN_OPAQUE_LINEAR_LUMINANCE);
  return { r: safe.r, g: safe.g, b: safe.b, a: 1.0 };
}

// ---------------------------------------------------------------------------
// State Machine, Flatten Kinematics, and Distance Auto-Fade
// ---------------------------------------------------------------------------

export function createInitialState(): StillLifeState {
  return {
    phase: "setup",
    form: "mug",
    sun: "upper-left",
    latchedStage: 0,
    flattenProgress: 0,
  };
}

export function getPhaseStep(phase: AppPhase): PaintingStep {
  if (phase === "step1") return 1;
  if (phase === "step2") return 2;
  if (phase === "step3") return 3;
  return 0;
}

export function cycleForm(state: StillLifeState): StillLifeState {
  if (state.phase !== "setup") return state;
  const idx = FORM_ORDER.indexOf(state.form);
  const nextForm = FORM_ORDER[(idx + 1) % FORM_ORDER.length];
  return {
    ...state,
    form: nextForm,
    latchedStage: 0,
  };
}

export function cycleSun(state: StillLifeState): StillLifeState {
  if (state.phase !== "setup") return state;
  const idx = SUN_STOP_ORDER.indexOf(state.sun);
  const nextSun = SUN_STOP_ORDER[(idx + 1) % SUN_STOP_ORDER.length];
  return {
    ...state,
    sun: nextSun,
    latchedStage: 0,
  };
}

export function selectSun(state: StillLifeState, targetSun: SunStopId): StillLifeState {
  if (state.phase !== "setup" || state.sun === targetSun) return state;
  return {
    ...state,
    sun: targetSun,
    latchedStage: 0,
  };
}

export function startPainting(state: StillLifeState): StillLifeState {
  if (state.phase !== "setup") return state;
  return {
    ...state,
    phase: "flattening",
    flattenProgress: 0,
  };
}

export function advanceFlatten(state: StillLifeState, dtMs: number): StillLifeState {
  if (state.phase !== "flattening") return state;
  const delta = Math.max(0, dtMs) / FLATTEN_DURATION_MS;
  const nextProgress = clamp01(state.flattenProgress + delta);
  if (nextProgress >= 1.0 - 1e-6) {
    return {
      ...state,
      phase: "step1",
      flattenProgress: 1.0,
    };
  }
  return {
    ...state,
    flattenProgress: nextProgress,
  };
}

export function completeFlatten(state: StillLifeState): StillLifeState {
  if (state.phase !== "flattening" && state.phase !== "setup") return state;
  return {
    ...state,
    phase: "step1",
    flattenProgress: 1.0,
  };
}

export function pressNext(state: StillLifeState): StillLifeState {
  switch (state.phase) {
    case "step1":
      return { ...state, phase: "step2" };
    case "step2":
      return { ...state, phase: "step3" };
    case "step3":
      return { ...state, phase: "finished" };
    case "finished":
      // "Paint Another" resets stand-in canvas to bare linen and returns to 3D setup.
      return {
        ...state,
        phase: "setup",
        latchedStage: 0,
        flattenProgress: 0,
      };
    default:
      return state;
  }
}

export function pressBack(state: StillLifeState): StillLifeState {
  switch (state.phase) {
    case "step1":
      return {
        ...state,
        phase: "setup",
        flattenProgress: 0,
      };
    case "step2":
      return { ...state, phase: "step1" };
    case "step3":
      return { ...state, phase: "step2" };
    case "finished":
      return { ...state, phase: "step3" };
    default:
      return state;
  }
}

export function computeFlattenKinematics(progress01: number): FlattenKinematics {
  const p = clamp01(progress01);
  const eased = 1 - Math.pow(1 - p, 3);
  const scaleXY = 1.0 + (PERSPECTIVE_FLATTEN_SCALE - 1.0) * eased;
  const scaleZ = 1.0 - 0.99 * eased; // 1.0 -> 0.01

  const dissolveStart = FLATTEN_DISSOLVE_START_MS / FLATTEN_DURATION_MS; // 200 / 350
  let dissolveT = 0;
  if (p > dissolveStart) {
    dissolveT = smoothstep01((p - dissolveStart) / (1 - dissolveStart));
  }

  return {
    progress: p,
    eased,
    scaleXY,
    scaleZ,
    sculptureAlpha: 1.0 - dissolveT,
    step1ContourAlpha: dissolveT,
  };
}

/**
 * Unified hands-free proximity dimming across Steps 1, 2, and 3:
 * - 100% opacity at >= 75 cm (far overview / step-back check)
 * - Smoothly dims across 75 -> 62 cm
 * - Holds clearly visible 45% opacity at <= 62 cm so the painter always sees the contour
 *   under their brush without harsh waveguide glare (clears to 0% only on Finish).
 */
export function computeGuideInnerOpacity(distanceCm: number): number {
  if (distanceCm >= DIST_FULL_GUIDE_CM) {
    return 1.0;
  }
  if (distanceCm > DIST_BRUSH_LATCH_CM) {
    const t =
      (distanceCm - DIST_BRUSH_LATCH_CM) / (DIST_FULL_GUIDE_CM - DIST_BRUSH_LATCH_CM);
    return GUIDE_PAINTING_OPACITY + (1.0 - GUIDE_PAINTING_OPACITY) * smoothstep01(t);
  }
  return GUIDE_PAINTING_OPACITY;
}

export function computeStep1InnerOpacity(distanceCm: number): number {
  return computeGuideInnerOpacity(distanceCm);
}

export function computeStep2Or3InnerOpacity(distanceCm: number): number {
  return computeGuideInnerOpacity(distanceCm);
}

export function computeMiniatureOpacity(phase: AppPhase, distanceCm: number): number {
  const step = getPhaseStep(phase);
  if (step === 0) return 0.0;
  if (distanceCm >= DIST_FULL_GUIDE_CM) return 1.0;
  if (distanceCm <= DIST_BRUSH_LATCH_CM) return MINIATURE_DIM_OPACITY;
  const t =
    (distanceCm - DIST_BRUSH_LATCH_CM) / (DIST_FULL_GUIDE_CM - DIST_BRUSH_LATCH_CM);
  return MINIATURE_DIM_OPACITY + (1.0 - MINIATURE_DIM_OPACITY) * t;
}

export function evaluateDistanceAndLatch(
  state: StillLifeState,
  distanceCm: number
): { nextState: StillLifeState; output: DistanceFadeOutput } {
  const step = getPhaseStep(state.phase);
  let innerGuideOpacity = 0.0;
  let cornerTicksOpacity = 0.0;

  if (state.phase === "flattening") {
    const kin = computeFlattenKinematics(state.flattenProgress);
    innerGuideOpacity = kin.step1ContourAlpha;
    cornerTicksOpacity = CORNER_TICKS_OPACITY * kin.step1ContourAlpha;
  } else if (step === 1) {
    innerGuideOpacity = computeStep1InnerOpacity(distanceCm);
    cornerTicksOpacity = CORNER_TICKS_OPACITY;
  } else if (step === 2 || step === 3) {
    innerGuideOpacity = computeStep2Or3InnerOpacity(distanceCm);
    cornerTicksOpacity = CORNER_TICKS_OPACITY;
  }

  let nextLatched: LatchedStage = state.latchedStage;
  let didAdvanceLatch = false;
  if (step > 0 && distanceCm <= DIST_BRUSH_LATCH_CM && step > state.latchedStage) {
    nextLatched = step as LatchedStage;
    didAdvanceLatch = true;
  }

  const nextState: StillLifeState = didAdvanceLatch
    ? { ...state, latchedStage: nextLatched }
    : state;

  return {
    nextState,
    output: {
      distanceCm,
      innerGuideOpacity,
      cornerTicksOpacity,
      miniatureAndHeaderOpacity: computeMiniatureOpacity(state.phase, distanceCm),
      latchedStage: nextLatched,
      didAdvanceLatch,
    },
  };
}

export function getUiViewSpec(state: StillLifeState): UiViewSpec {
  const palette = FORM_PALETTES[state.form];
  const baseLinear = enforceLinearLuminanceFloor(hexToLinearRgb(palette.baseHex));

  switch (state.phase) {
    case "setup":
      return {
        showStartButton: true,
        startButtonText: "Start Painting",
        showStepHeader: false,
        headerText: "",
        showBaseColorDot: false,
        baseColorHex: palette.baseHex,
        baseColorLinear: baseLinear,
        showNavRow: false,
        leftButtonText: "",
        rightButtonText: "",
      };
    case "flattening":
      return {
        showStartButton: false,
        startButtonText: "Start Painting",
        showStepHeader: false,
        headerText: "",
        showBaseColorDot: false,
        baseColorHex: palette.baseHex,
        baseColorLinear: baseLinear,
        showNavRow: false,
        leftButtonText: "",
        rightButtonText: "",
      };
    case "step1":
      return {
        showStartButton: false,
        startButtonText: "",
        showStepHeader: true,
        headerText: "1/3 - Outline & Base",
        showBaseColorDot: true,
        baseColorHex: palette.baseHex,
        baseColorLinear: baseLinear,
        showNavRow: true,
        leftButtonText: "Back",
        rightButtonText: "Next: Shadow",
      };
    case "step2":
      return {
        showStartButton: false,
        startButtonText: "",
        showStepHeader: true,
        headerText: "2/3 - Shadow",
        showBaseColorDot: false,
        baseColorHex: palette.baseHex,
        baseColorLinear: baseLinear,
        showNavRow: true,
        leftButtonText: "Back",
        rightButtonText: "Next: Light",
      };
    case "step3":
      return {
        showStartButton: false,
        startButtonText: "",
        showStepHeader: true,
        headerText: "3/3 - Light",
        showBaseColorDot: false,
        baseColorHex: palette.baseHex,
        baseColorLinear: baseLinear,
        showNavRow: true,
        leftButtonText: "Back",
        rightButtonText: "Finish",
      };
    case "finished":
      return {
        showStartButton: false,
        startButtonText: "",
        showStepHeader: false,
        headerText: "",
        showBaseColorDot: false,
        baseColorHex: palette.baseHex,
        baseColorLinear: baseLinear,
        showNavRow: true,
        leftButtonText: "Back",
        rightButtonText: "Paint Another",
      };
  }
}

// ---------------------------------------------------------------------------
// Continuous Per-Step Painter Stand-In Progress & 3D Brush/Palette Kinematics
// ---------------------------------------------------------------------------

export function createInitialPainterStepState(): PainterStepState {
  return {
    activeStep: 0,
    stepProgress01: 0,
    isLeaningIn: false,
    engagementBlend01: 0,
    dipPhase01: 0,
    leanInCountForStep: 0,
  };
}

/**
 * Transitions the painter stand-in state when entering a new phase (`step1..3`, `setup`, `finished`).
 * If returning via `Back` to a step that was already completed (`alreadyCommitted`), starts at 1.0
 * so finished paint stays intact and the brush remains parked aside.
 */
export function enterPainterPhase(
  phase: AppPhase,
  alreadyCommittedForStep: boolean
): PainterStepState {
  const step = getPhaseStep(phase);
  if (step === 0) {
    return createInitialPainterStepState();
  }
  return {
    activeStep: step,
    stepProgress01: alreadyCommittedForStep ? 1.0 : 0.0,
    isLeaningIn: false,
    engagementBlend01: 0.0,
    dipPhase01: alreadyCommittedForStep ? 1.0 : 0.0,
    leanInCountForStep: 0,
  };
}

/**
 * Advances continuous per-step painter progress based on real 3D head-to-canvas distance:
 * - Leaning inside <= 62 cm raises palette & dips brush, then advances `stepProgress01` (0 -> 1).
 * - Stepping back >= 65 cm freezes `stepProgress01` in place and lowers palette/brush to rest.
 * - Leaning in a 2nd time resumes seamlessly from the frozen `stepProgress01`!
 * - Once `stepProgress01 >= 1.0` (including on a 3rd+ lean-in), paint stays at 100% and
 *   palette/brush settle quietly aside so close-up inspection is completely unobstructed.
 */
export function advancePainterStepState(
  painter: PainterStepState,
  phase: AppPhase,
  distanceCm: number,
  dtSec: number
): PainterStepState {
  const step = getPhaseStep(phase);
  const dt = Math.max(0, dtSec);

  if (step === 0 || step !== painter.activeStep) {
    return createInitialPainterStepState();
  }

  let isLeaningIn = painter.isLeaningIn;
  let leanInCountForStep = painter.leanInCountForStep;
  let dipPhase01 = painter.dipPhase01;
  let stepProgress01 = clamp01(painter.stepProgress01);

  if (!isLeaningIn && distanceCm <= PAINTER_ENGAGE_DIST_CM) {
    isLeaningIn = true;
    leanInCountForStep += 1;
    if (stepProgress01 < 1.0 - 1e-6) {
      // Reload bristle tip on the active palette dab at the start of each painting lean-in
      dipPhase01 = 0.0;
    }
  } else if (isLeaningIn && distanceCm >= PAINTER_RETREAT_DIST_CM) {
    isLeaningIn = false;
  }

  const activelyPainting = isLeaningIn && stepProgress01 < 1.0 - 1e-6;

  if (activelyPainting) {
    if (dipPhase01 < 1.0) {
      const dipDelta = dt / STEP_DIP_LEAD_IN_SEC;
      const nextDip = dipPhase01 + dipDelta;
      if (nextDip <= 1.0) {
        dipPhase01 = nextDip;
      } else {
        const leftoverSec = (nextDip - 1.0) * STEP_DIP_LEAD_IN_SEC;
        dipPhase01 = 1.0;
        stepProgress01 = clamp01(stepProgress01 + leftoverSec / STEP_PAINT_DURATION_SEC);
      }
    } else {
      stepProgress01 = clamp01(stepProgress01 + dt / STEP_PAINT_DURATION_SEC);
    }
  }

  // Once stepProgress01 hits 100%, smoothly park palette & brush aside even if user stays close
  const shouldRaiseTools = isLeaningIn && stepProgress01 < 1.0 - 1e-6;
  const blendRatePerSec = shouldRaiseTools ? 3.6 : 2.8;
  const engagementBlend01 = shouldRaiseTools
    ? clamp01(painter.engagementBlend01 + dt * blendRatePerSec)
    : clamp01(painter.engagementBlend01 - dt * blendRatePerSec);

  return {
    activeStep: step,
    stepProgress01,
    isLeaningIn,
    engagementBlend01,
    dipPhase01,
    leanInCountForStep,
  };
}

function getActiveStepPigmentHex(form: FormId, step: PaintingStep): string {
  const pal = FORM_PALETTES[form];
  if (step === 2) return pal.shadowHex;
  if (step === 3) return pal.highlightHex;
  return pal.baseHex;
}

function getPaletteDabWorldInEaselSpace(
  palettePosCm: Vec3,
  step: 1 | 2 | 3
): Vec3 {
  const dab = PALETTE_DAB_LOCAL_OFFSETS_CM[step];
  // Approximate rotated offset of the raised palette slab for clean bristle-tip contact
  return {
    x: palettePosCm.x + dab.x * 0.88,
    y: palettePosCm.y + dab.y * 0.65 + 0.35,
    z: palettePosCm.z + dab.z + 0.45,
  };
}

/**
 * Evaluates the exact canvas stroke coordinate (in EaselRoot local cm, Z = +0.20 cm)
 * for `stepProgress01` in [0, 1]. Hand-tuned to Apple's anatomy (cheek contour, stem dimple,
 * gouache body sweeps, crescent form shadow + base oval cast shadow, and sunny cheek highlight)
 * while adapting cleanly to Mug and Vase body profiles.
 */
export function evaluateCanvasBrushStrokeTargetCm(
  form: FormId,
  sun: SunStopId,
  step: 1 | 2 | 3,
  progress01: number
): Vec3 {
  const p = clamp01(progress01);
  const profile = sampleFormBodyProfile(form, 32);
  const sunCfg = SUN_STOP_CONFIGS[sun];
  const shadowSide: -1 | 1 = sunCfg.highlightSide === -1 ? 1 : -1;
  const sunnySide: -1 | 1 = sunCfg.highlightSide;
  const zContact = 0.22;

  const sampleAt = (tNorm: number): LatheProfileSample => {
    const idx = clamp(Math.round(clamp01(tNorm) * (profile.length - 1)), 0, profile.length - 1);
    return profile[idx];
  };

  if (step === 1) {
    // Pass 1 (Outline & Base):
    // 0.00..0.36: Sketch outer contour & crown/stem landmark
    // 0.36..0.70: Upper-to-mid curved gouache wash sweeps
    // 0.70..1.00: Mid-to-lower curved gouache wash sweeps
    if (p < 0.36) {
      const u = p / 0.36;
      const angle = u * Math.PI * 2;
      const tProfile = 0.5 + 0.44 * Math.sin(angle);
      const s = sampleAt(tProfile);
      const sideSign = Math.cos(angle) >= 0 ? 1 : -1;
      const x = sideSign * s.radiusCm * (0.94 * Math.abs(Math.cos(angle)) + 0.06);
      return { x: x * PERSPECTIVE_FLATTEN_SCALE, y: s.yCm * PERSPECTIVE_FLATTEN_SCALE, z: zContact };
    }
    const u = (p - 0.36) / 0.64;
    const tHeight = 0.84 - 0.68 * u;
    const s = sampleAt(tHeight);
    const sweepX = Math.sin(u * Math.PI * 3.5) * s.radiusCm * 0.76;
    const arcDipY = -0.25 * Math.cos(u * Math.PI * 3.5);
    return {
      x: sweepX * PERSPECTIVE_FLATTEN_SCALE,
      y: (s.yCm + arcDipY) * PERSPECTIVE_FLATTEN_SCALE,
      z: zContact,
    };
  }

  if (step === 2) {
    // Pass 2 (Shadow):
    // 0.00..0.70: Curved crescent sweeps down the shaded side between terminator and contour
    // 0.70..1.00: Horizontal elliptical brush stroke laying down the base cast shadow
    if (p < 0.70) {
      const u = p / 0.70;
      const tHeight = 0.86 - 0.72 * u;
      const s = sampleAt(tHeight);
      const termX = computeTerminatorXCm(s, sunCfg);
      const outerX = shadowSide * s.radiusCm * 0.88;
      const crossOsc = 0.5 + 0.38 * Math.sin(u * Math.PI * 4.0);
      const x = termX + (outerX - termX) * crossOsc;
      return {
        x: x * PERSPECTIVE_FLATTEN_SCALE,
        y: s.yCm * PERSPECTIVE_FLATTEN_SCALE,
        z: zContact,
      };
    }
    const u = (p - 0.70) / 0.30;
    const baseSample = profile[0];
    const spanCm = Math.max(baseSample.radiusCm, 2.2) * 0.95;
    const x = sunCfg.castShadowOffsetXCm + Math.sin((u - 0.5) * Math.PI) * spanCm;
    const y = baseSample.yCm + sunCfg.castShadowOffsetYCm - 0.12 * Math.cos(u * Math.PI * 2);
    return {
      x: x * PERSPECTIVE_FLATTEN_SCALE,
      y: y * PERSPECTIVE_FLATTEN_SCALE,
      z: zContact,
    };
  }

  // Pass 3 (Light):
  // 0.00..0.65: Rounded impasto strokes across the sunny cheek
  // 0.65..1.00: Crisp upper-shoulder sunny rim stroke
  const centerT = form === "vase" ? 0.44 : sunCfg.highlightHeightRatio;
  if (p < 0.65) {
    const u = p / 0.65;
    const tHeight = clamp(centerT - 0.13 + 0.26 * u, 0.16, 0.88);
    const s = sampleAt(tHeight);
    const radialRatio = 0.56 + 0.11 * Math.sin(u * Math.PI * 3.0);
    return {
      x: sunnySide * s.radiusCm * radialRatio * PERSPECTIVE_FLATTEN_SCALE,
      y: s.yCm * PERSPECTIVE_FLATTEN_SCALE,
      z: zContact,
    };
  }
  const u = (p - 0.65) / 0.35;
  const rimStartT = form === "vase" ? 0.78 : 0.74;
  const rimEndT = form === "vase" ? 0.94 : 0.90;
  const s = sampleAt(rimStartT + (rimEndT - rimStartT) * u);
  return {
    x: sunnySide * s.radiusCm * 0.80 * PERSPECTIVE_FLATTEN_SCALE,
    y: s.yCm * PERSPECTIVE_FLATTEN_SCALE,
    z: zContact,
  };
}

/**
 * Computes the complete 3D local transforms for PaletteProp and PaintbrushProp on EaselRoot,
 * plus the synchronized visual crossfade alpha (`0 -> 1`) for the active painting step.
 */
export function evaluatePainterPose(
  state: StillLifeState,
  painter: PainterStepState
): PainterPoseSample {
  const step = getPhaseStep(state.phase);
  const tipHex = getActiveStepPigmentHex(state.form, step);
  const blend = smoothstep01(painter.engagementBlend01);

  const palettePos = lerpVec3(PALETTE_REST_POS_CM, PALETTE_ACTIVE_POS_CM, blend);
  const paletteRot = lerpVec3(PALETTE_REST_ROT_DEG, PALETTE_ACTIVE_ROT_DEG, blend);

  if (step === 0 || blend <= 0.001) {
    return {
      paletteLocalPosCm: palettePos,
      paletteLocalRotDeg: paletteRot,
      brushTipLocalPosCm: { ...BRUSH_REST_TIP_POS_CM },
      brushLocalRotDeg: { ...BRUSH_REST_ROT_DEG },
      activeTipColorHex: tipHex,
      isActivelyStrokingCanvas: false,
      visualCrossfadeAlpha: smoothstep01(painter.stepProgress01),
    };
  }

  const dabTarget = getPaletteDabWorldInEaselSpace(PALETTE_ACTIVE_POS_CM, step);
  const strokeTarget = evaluateCanvasBrushStrokeTargetCm(
    state.form,
    state.sun,
    step,
    painter.stepProgress01
  );

  // Brush orientation when painting from a natural seated right-handed hold (+X right, -Y down, +Z toward painter)
  const strokeRot: Vec3 = {
    x: 22 + 3.5 * Math.sin(painter.stepProgress01 * Math.PI * 4),
    y: 28,
    z: 0,
  };
  const dipRot: Vec3 = { x: 16, y: 34, z: 0 };

  let activeTipPos: Vec3;
  let activeRot: Vec3;
  let isStroking = false;

  if (painter.dipPhase01 < 1.0) {
    // Smoothly arc from palette dab (0..0.55) onto the canvas resumption point (0.55..1.0)
    const d = clamp01(painter.dipPhase01);
    if (d < 0.55) {
      const u = smoothstep01(d / 0.55);
      const hoverDab: Vec3 = { x: dabTarget.x + 1.4, y: dabTarget.y + 1.8, z: dabTarget.z + 2.4 };
      activeTipPos = lerpVec3(hoverDab, dabTarget, u);
      // Small swirl on the gouache dab
      activeTipPos.x += 0.25 * Math.sin(u * Math.PI * 2);
      activeRot = dipRot;
    } else {
      const u = smoothstep01((d - 0.55) / 0.45);
      activeTipPos = lerpVec3(dabTarget, strokeTarget, u);
      // Lift slightly in +Z over the wooden frame edge between palette and canvas
      activeTipPos.z += 2.6 * Math.sin(u * Math.PI);
      activeRot = lerpVec3(dipRot, strokeRot, u);
    }
  } else {
    isStroking = painter.isLeaningIn && painter.stepProgress01 < 1.0 - 1e-6;
    activeTipPos = {
      x: strokeTarget.x,
      y: strokeTarget.y,
      z: strokeTarget.z + (isStroking ? 0.0 : 1.2),
    };
    activeRot = strokeRot;
  }

  return {
    paletteLocalPosCm: palettePos,
    paletteLocalRotDeg: paletteRot,
    brushTipLocalPosCm: lerpVec3(BRUSH_REST_TIP_POS_CM, activeTipPos, blend),
    brushLocalRotDeg: lerpVec3(BRUSH_REST_ROT_DEG, activeRot, blend),
    activeTipColorHex: tipHex,
    isActivelyStrokingCanvas: isStroking,
    visualCrossfadeAlpha: smoothstep01(painter.stepProgress01),
  };
}

// ---------------------------------------------------------------------------
// Shared 3D Lathe Profiles & 2D Projected Canvas SVG Generators
// ---------------------------------------------------------------------------

export interface LatheProfileSample {
  t: number;
  yCm: number;
  radiusCm: number;
}

export function sampleFormBodyProfile(form: FormId, steps: number = 36): LatheProfileSample[] {
  const count = Math.max(8, Math.floor(steps));
  const samples: LatheProfileSample[] = [];

  for (let i = 0; i <= count; i++) {
    const t = i / count;
    let yCm = 0;
    let radiusCm = 0;

    if (form === "mug") {
      // Ceramic mug body: y in [-5.0, +4.6] cm (height 9.6 cm), radius ~3.45 cm
      yCm = -5.0 + 9.6 * t;
      if (t < 0.07) {
        const u = t / 0.07;
        radiusCm = 2.45 + 0.95 * Math.sin((u * Math.PI) / 2);
      } else if (t < 0.92) {
        const u = (t - 0.07) / 0.85;
        radiusCm = 3.40 + 0.22 * Math.sin(u * Math.PI) - 0.05 * u;
      } else {
        const u = (t - 0.92) / 0.08;
        radiusCm = 3.35 + 0.14 * Math.sin(u * Math.PI);
      }
    } else if (form === "apple") {
      // Plump orchard apple body: y in [-4.30, +3.85] cm (plus stem up to +5.25 cm)
      // Smooth unimodal spherical-shoulder curve with rounded base and crown — zero collar jumps.
      yCm = -4.30 + 8.15 * t;
      const u = 2 * t - 1; // -1 .. +1
      const sphereR = Math.sqrt(Math.max(0, 1 - u * u));
      const appleEnvelope = Math.pow(sphereR, 0.76);
      const upperCheekSwell = 0.90 + 0.18 * t + 0.06 * Math.sin(t * Math.PI);
      radiusCm = 0.24 + 3.92 * appleEnvelope * upperCheekSwell;
    } else {
      // Classical studio vase: y in [-5.3, +5.3] cm (height 10.6 cm)
      yCm = -5.3 + 10.6 * t;
      if (t < 0.10) {
        const u = t / 0.10;
        radiusCm = 2.25 + 0.22 * Math.sin(u * Math.PI);
      } else if (t < 0.58) {
        const u = (t - 0.10) / 0.48;
        radiusCm = 2.25 + 1.75 * Math.sin(u * Math.PI * 0.88);
      } else if (t < 0.82) {
        const u = (t - 0.58) / 0.24;
        const startR = 2.25 + 1.75 * Math.sin(0.88 * Math.PI);
        radiusCm = startR - (startR - 1.78) * smoothstep01(u);
      } else {
        const u = (t - 0.82) / 0.18;
        radiusCm = 1.78 + 0.82 * Math.pow(u, 1.35);
      }
    }

    samples.push({ t, yCm, radiusCm });
  }

  return samples;
}

export function sampleMugHandleCenterline(steps: number = 22): Vec2[] {
  const count = Math.max(8, Math.floor(steps));
  const pts: Vec2[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const angle = (0.5 - t) * Math.PI * 1.06;
    const x = 3.22 + 1.75 * Math.cos(angle);
    const y = -0.15 + 2.65 * Math.sin(angle);
    pts.push({ x, y });
  }
  return pts;
}

export function sampleAppleStemCenterline(steps: number = 10): Vec2[] {
  const count = Math.max(4, Math.floor(steps));
  const pts: Vec2[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = 0.05 + 0.56 * Math.pow(t, 1.6);
    const y = 3.58 + 1.62 * t;
    pts.push({ x, y });
  }
  return pts;
}

export function cmToSvg(xCm: number, yCm: number, applyFlattenScale: boolean = true): Vec2 {
  const s = applyFlattenScale ? PERSPECTIVE_FLATTEN_SCALE : 1.0;
  return {
    x: Number((SVG_WIDTH_PX * 0.5 + xCm * s * PX_PER_CM).toFixed(2)),
    y: Number((SVG_HEIGHT_PX * 0.5 - yCm * s * PX_PER_CM).toFixed(2)),
  };
}

function pointsToSvgPath(points: readonly Vec2[], closed: boolean): string {
  if (points.length === 0) return "";
  const parts: string[] = [`M ${points[0].x} ${points[0].y}`];
  for (let i = 1; i < points.length; i++) {
    parts.push(`L ${points[i].x} ${points[i].y}`);
  }
  if (closed) {
    parts.push("Z");
  }
  return parts.join(" ");
}

function buildBodyClosedPathSvg(
  profile: readonly LatheProfileSample[],
  radialScale: number = 1.0
): string {
  const pts: Vec2[] = [];
  for (let i = 0; i < profile.length; i++) {
    pts.push(cmToSvg(profile[i].radiusCm * radialScale, profile[i].yCm));
  }
  for (let i = profile.length - 1; i >= 0; i--) {
    pts.push(cmToSvg(-profile[i].radiusCm * radialScale, profile[i].yCm));
  }
  return pointsToSvgPath(pts, true);
}

function buildOffsetRibbonClosedPathSvg(centerlineCm: readonly Vec2[], halfWidthCm: number): string {
  const outer: Vec2[] = [];
  const inner: Vec2[] = [];

  for (let i = 0; i < centerlineCm.length; i++) {
    const prev = centerlineCm[Math.max(0, i - 1)];
    const next = centerlineCm[Math.min(centerlineCm.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    const nx = ty / len;
    const ny = -tx / len;

    outer.push(cmToSvg(centerlineCm[i].x + nx * halfWidthCm, centerlineCm[i].y + ny * halfWidthCm));
    inner.push(cmToSvg(centerlineCm[i].x - nx * halfWidthCm, centerlineCm[i].y - ny * halfWidthCm));
  }

  const all = [...outer, ...inner.reverse()];
  return pointsToSvgPath(all, true);
}

function buildInnerLandmarkSvg(
  form: FormId,
  strokeColor: string,
  strokeWidth: number,
  opacity: number
): string {
  if (form === "mug") {
    const c = cmToSvg(0, 4.52);
    const rx = Number((3.35 * PERSPECTIVE_FLATTEN_SCALE * PX_PER_CM).toFixed(2));
    const ry = Number((0.46 * PERSPECTIVE_FLATTEN_SCALE * PX_PER_CM).toFixed(2));
    return `<ellipse cx="${c.x}" cy="${c.y}" rx="${rx}" ry="${ry}" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-opacity="${opacity}" />`;
  }
  if (form === "apple") {
    const left = cmToSvg(-1.35, 3.62);
    const mid = cmToSvg(0.05, 3.22);
    const right = cmToSvg(1.35, 3.62);
    return `<path d="M ${left.x} ${left.y} Q ${mid.x} ${mid.y} ${right.x} ${right.y}" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-opacity="${opacity}" />`;
  }
  const neckC = cmToSvg(0, 5.22);
  const rx = Number((2.52 * PERSPECTIVE_FLATTEN_SCALE * PX_PER_CM).toFixed(2));
  const ry = Number((0.38 * PERSPECTIVE_FLATTEN_SCALE * PX_PER_CM).toFixed(2));
  return `<ellipse cx="${neckC.x}" cy="${neckC.y}" rx="${rx}" ry="${ry}" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-opacity="${opacity}" />`;
}

function computeTerminatorXCm(
  sample: LatheProfileSample,
  sunCfg: SunStopConfig
): number {
  const centeredT = (sample.t - 0.5) * 2; // -1 .. +1
  const curveShift = sunCfg.terminatorBiasX + sunCfg.terminatorTiltY * centeredT * 0.55;
  const crescentBow =
    (sunCfg.highlightSide === -1 ? -0.22 : 0.22) * Math.sin(sample.t * Math.PI);
  const ratio = clamp(curveShift + crescentBow, -0.78, 0.78);
  return sample.radiusCm * ratio;
}

function buildFormShadowRegionPathSvg(
  profile: readonly LatheProfileSample[],
  sun: SunStopId,
  flushToContour: boolean = false
): { closedPath: string; brushTicksPaths: string[] } {
  const sunCfg = SUN_STOP_CONFIGS[sun];
  const shadowSide: -1 | 1 = sunCfg.highlightSide === -1 ? 1 : -1;

  const startIdx = flushToContour ? 0 : 1;
  const endIdx = flushToContour ? profile.length - 1 : profile.length - 2;
  const outerScale = flushToContour ? 1.0 : 0.96;
  const outerPts: Vec2[] = [];
  const terminatorPts: Vec2[] = [];

  for (let i = startIdx; i <= endIdx; i++) {
    const s = profile[i];
    const outerX = shadowSide * s.radiusCm * outerScale;
    const termX = computeTerminatorXCm(s, sunCfg);
    outerPts.push(cmToSvg(outerX, s.yCm));
    terminatorPts.push(cmToSvg(termX, s.yCm));
  }

  const regionPts = [...outerPts, ...terminatorPts.slice().reverse()];
  const closedPath = pointsToSvgPath(regionPts, true);

  // Build 5 curved cross-contour brushstroke-direction ticks inside the shadow crescent
  const tickFractions = [0.20, 0.34, 0.48, 0.62, 0.76];
  const brushTicksPaths: string[] = [];
  for (const frac of tickFractions) {
    const idx = clamp(Math.round(frac * (profile.length - 1)), 2, profile.length - 3);
    const s = profile[idx];
    const outerX = shadowSide * s.radiusCm * 0.90;
    const termX = computeTerminatorXCm(s, sunCfg);
    const span = outerX - termX;
    const xA = termX + span * 0.18;
    const xMid = termX + span * 0.52;
    const xB = termX + span * 0.84;
    const dipY = -0.36 * (s.radiusCm / 3.5);

    const pA = cmToSvg(xA, s.yCm + dipY * 0.35);
    const pMid = cmToSvg(xMid, s.yCm + dipY);
    const pB = cmToSvg(xB, s.yCm - dipY * 0.15);
    brushTicksPaths.push(`M ${pA.x} ${pA.y} Q ${pMid.x} ${pMid.y} ${pB.x} ${pB.y}`);
  }

  return { closedPath, brushTicksPaths };
}

function buildBaseCastShadowEllipse(
  profile: readonly LatheProfileSample[],
  sun: SunStopId
): { cx: number; cy: number; rx: number; ry: number } {
  const sunCfg = SUN_STOP_CONFIGS[sun];
  const baseSample = profile[0];
  let maxRadiusCm = baseSample.radiusCm;
  for (const sample of profile) {
    if (sample.radiusCm > maxRadiusCm) maxRadiusCm = sample.radiusCm;
  }
  const effectiveBaseRadiusCm = Math.max(baseSample.radiusCm, maxRadiusCm * 0.44);
  const center = cmToSvg(
    sunCfg.castShadowOffsetXCm,
    baseSample.yCm + sunCfg.castShadowOffsetYCm
  );
  const rx = Number(
    ((effectiveBaseRadiusCm * 1.12 + 1.05) * PERSPECTIVE_FLATTEN_SCALE * PX_PER_CM).toFixed(2)
  );
  const ry = Number((0.78 * PERSPECTIVE_FLATTEN_SCALE * PX_PER_CM).toFixed(2));
  return { cx: center.x, cy: center.y, rx, ry };
}

function buildHighlightPathsSvg(
  form: FormId,
  profile: readonly LatheProfileSample[],
  sun: SunStopId
): { primaryClosedPath: string; coreStrokePath: string; secondaryArcPath: string } {
  const sunCfg = SUN_STOP_CONFIGS[sun];
  const side = sunCfg.highlightSide; // -1 left, +1 right

  const centerT = form === "vase" ? 0.44 : sunCfg.highlightHeightRatio;
  const halfSpanT = form === "vase" ? 0.13 : 0.15;
  const t0 = clamp(centerT - halfSpanT, 0.14, 0.84);
  const t1 = clamp(centerT + halfSpanT, 0.20, 0.90);

  const outerArc: Vec2[] = [];
  const innerArc: Vec2[] = [];
  const corePts: Vec2[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const t = t0 + (t1 - t0) * u;
    const idx = clamp(Math.round(t * (profile.length - 1)), 0, profile.length - 1);
    const s = profile[idx];
    const pinch = Math.sin(u * Math.PI);
    const centerRatio = 0.56;
    const halfWidthRatio = 0.14 * pinch + 0.02;
    outerArc.push(cmToSvg(side * s.radiusCm * (centerRatio + halfWidthRatio), s.yCm));
    innerArc.push(cmToSvg(side * s.radiusCm * (centerRatio - halfWidthRatio), s.yCm));
    if (i >= 2 && i <= steps - 2) {
      corePts.push(cmToSvg(side * s.radiusCm * centerRatio, s.yCm));
    }
  }
  const primaryClosedPath = pointsToSvgPath([...outerArc, ...innerArc.reverse()], true);
  const coreStrokePath = pointsToSvgPath(corePts, false);

  // Secondary sunny rim accent
  const rimStartT = form === "vase" ? 0.78 : 0.74;
  const rimEndT = form === "vase" ? 0.95 : 0.91;
  const rimPts: Vec2[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = rimStartT + (rimEndT - rimStartT) * (i / 8);
    const idx = clamp(Math.round(t * (profile.length - 1)), 0, profile.length - 1);
    const s = profile[idx];
    rimPts.push(cmToSvg(side * s.radiusCm * 0.82, s.yCm));
  }
  const secondaryArcPath = pointsToSvgPath(rimPts, false);

  return { primaryClosedPath, coreStrokePath, secondaryArcPath };
}

export function buildCornerTicksElements(strokeColor: string, opacity: number): string {
  const insetCm = 0.9;
  const legCm = 1.4;
  const maxX = CANVAS_WIDTH_CM * 0.5 - insetCm;
  const maxY = CANVAS_HEIGHT_CM * 0.5 - insetCm;

  const corners: Array<{ sx: -1 | 1; sy: -1 | 1 }> = [
    { sx: -1, sy: 1 },
    { sx: 1, sy: 1 },
    { sx: -1, sy: -1 },
    { sx: 1, sy: -1 },
  ];

  const paths: string[] = [];
  for (const c of corners) {
    const pCorner = cmToSvg(c.sx * maxX, c.sy * maxY, false);
    const pHoriz = cmToSvg(c.sx * (maxX - legCm), c.sy * maxY, false);
    const pVert = cmToSvg(c.sx * maxX, c.sy * (maxY - legCm), false);
    paths.push(
      `<path d="M ${pHoriz.x} ${pHoriz.y} L ${pCorner.x} ${pCorner.y} L ${pVert.x} ${pVert.y}" fill="none" stroke="#0B3D32" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${Number((opacity * 0.75).toFixed(2))}" />`
    );
    paths.push(
      `<path d="M ${pHoriz.x} ${pHoriz.y} L ${pCorner.x} ${pCorner.y} L ${pVert.x} ${pVert.y}" fill="none" stroke="${strokeColor}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="${opacity}" />`
    );
  }
  return paths.join("\n  ");
}

function wrapSvgDocument(innerMarkup: string): string {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_WIDTH_PX} ${SVG_HEIGHT_PX}" width="${SVG_WIDTH_PX}" height="${SVG_HEIGHT_PX}">`,
    `  ${innerMarkup}`,
    `</svg>`,
  ].join("\n");
}

/**
 * Dedicated 4-corner registration ticks SVG (rgba(0,0,0,0) empty transparent interior).
 * Rendered on its own coplanar layer so the 20% ticks stay anchored even when
 * the inner AR guide lines fade to 0% inside 62 cm / 48 cm.
 */
export function buildCornerTicksSvg(): string {
  const elements = buildCornerTicksElements(AR_GUIDE_COLORS.outlineEmerald, 1.0);
  return wrapSvgDocument(elements);
}

/**
 * Builds the 2D projected AR guide SVG for Steps 1, 2, or 3 across all 3 forms and 4 sun stops.
 * All backgrounds and shadow interiors remain empty and transparent (fill="none", rgba(0,0,0,0))
 * so the waveguide shines zero light inside dark shadow regions while strokes stay vivid.
 */
export function buildArGuideSvg(
  form: FormId,
  sun: SunStopId,
  step: 1 | 2 | 3,
  includeEmbeddedCornerTicks: boolean = false
): string {
  const profile = sampleFormBodyProfile(form, 40);
  const bodyPath = buildBodyClosedPathSvg(profile);
  const sunCfg = SUN_STOP_CONFIGS[sun];

  const extraSilhouettePaths: string[] = [];
  if (form === "mug") {
    extraSilhouettePaths.push(buildOffsetRibbonClosedPathSvg(sampleMugHandleCenterline(24), 0.48));
  } else if (form === "apple") {
    extraSilhouettePaths.push(buildOffsetRibbonClosedPathSvg(sampleAppleStemCenterline(10), 0.22));
  }

  const lines: string[] = [];

  if (includeEmbeddedCornerTicks) {
    lines.push(buildCornerTicksElements(AR_GUIDE_COLORS.outlineEmerald, CORNER_TICKS_OPACITY));
  }

  const emeraldCasingHex = "#0B3D32";
  const cyanCasingHex = "#093648";
  const goldCasingHex = "#4D2804";

  if (step === 1) {
    // Step 1: Bold luminous Emerald-Mint (#38F5B8 + #DCFFF4 core over #0B3D32 contrast casing)
    for (const extra of extraSilhouettePaths) {
      lines.push(
        `<path d="${extra}" fill="none" stroke="${emeraldCasingHex}" stroke-width="20.0" stroke-opacity="0.92" stroke-linejoin="round" />`
      );
      lines.push(
        `<path d="${extra}" fill="none" stroke="${AR_GUIDE_COLORS.outlineEmerald}" stroke-width="10.4" stroke-linejoin="round" />`
      );
      lines.push(
        `<path d="${extra}" fill="none" stroke="${AR_GUIDE_COLORS.outlineEmeraldCore}" stroke-width="3.2" stroke-opacity="0.90" stroke-linejoin="round" />`
      );
    }
    lines.push(
      `<path d="${bodyPath}" fill="none" stroke="${emeraldCasingHex}" stroke-width="21.5" stroke-opacity="0.92" stroke-linejoin="round" />`
    );
    lines.push(
      `<path d="${bodyPath}" fill="none" stroke="${AR_GUIDE_COLORS.outlineEmerald}" stroke-width="11.2" stroke-linejoin="round" />`
    );
    lines.push(
      `<path d="${bodyPath}" fill="none" stroke="${AR_GUIDE_COLORS.outlineEmeraldCore}" stroke-width="3.6" stroke-opacity="0.92" stroke-linejoin="round" />`
    );
    lines.push(buildInnerLandmarkSvg(form, emeraldCasingHex, 16.0, 0.88));
    lines.push(buildInnerLandmarkSvg(form, AR_GUIDE_COLORS.outlineEmerald, 8.4, 1.0));
    lines.push(buildInnerLandmarkSvg(form, AR_GUIDE_COLORS.outlineEmeraldCore, 2.6, 0.88));
  } else if (step === 2) {
    // Step 2: Visible emerald registration contour + bold hollow Electric-Cyan shadow guide
    for (const extra of extraSilhouettePaths) {
      lines.push(
        `<path d="${extra}" fill="none" stroke="${emeraldCasingHex}" stroke-width="10.5" stroke-opacity="0.56" stroke-linejoin="round" />`
      );
      lines.push(
        `<path d="${extra}" fill="none" stroke="${AR_GUIDE_COLORS.outlineEmerald}" stroke-width="5.2" stroke-opacity="0.64" stroke-linejoin="round" />`
      );
    }
    lines.push(
      `<path d="${bodyPath}" fill="none" stroke="${emeraldCasingHex}" stroke-width="11.2" stroke-opacity="0.56" stroke-linejoin="round" />`
    );
    lines.push(
      `<path d="${bodyPath}" fill="none" stroke="${AR_GUIDE_COLORS.outlineEmerald}" stroke-width="5.6" stroke-opacity="0.64" stroke-linejoin="round" />`
    );

    const cast = buildBaseCastShadowEllipse(profile, sun);
    lines.push(
      `<ellipse cx="${cast.cx}" cy="${cast.cy}" rx="${cast.rx}" ry="${cast.ry}" fill="none" stroke="${cyanCasingHex}" stroke-width="19.5" stroke-opacity="0.92" />`
    );
    lines.push(
      `<ellipse cx="${cast.cx}" cy="${cast.cy}" rx="${cast.rx}" ry="${cast.ry}" fill="none" stroke="${AR_GUIDE_COLORS.shadowCyan}" stroke-width="10.0" />`
    );
    lines.push(
      `<ellipse cx="${cast.cx}" cy="${cast.cy}" rx="${cast.rx}" ry="${cast.ry}" fill="none" stroke="${AR_GUIDE_COLORS.shadowCyanCore}" stroke-width="3.0" stroke-opacity="0.88" />`
    );

    const shadow = buildFormShadowRegionPathSvg(profile, sun, false);
    lines.push(
      `<path d="${shadow.closedPath}" fill="none" stroke="${cyanCasingHex}" stroke-width="20.5" stroke-opacity="0.92" stroke-linejoin="round" />`
    );
    lines.push(
      `<path d="${shadow.closedPath}" fill="none" stroke="${AR_GUIDE_COLORS.shadowCyan}" stroke-width="10.6" stroke-linejoin="round" />`
    );
    lines.push(
      `<path d="${shadow.closedPath}" fill="none" stroke="${AR_GUIDE_COLORS.shadowCyanCore}" stroke-width="3.2" stroke-opacity="0.90" stroke-linejoin="round" />`
    );
    for (const tickD of shadow.brushTicksPaths) {
      lines.push(
        `<path d="${tickD}" fill="none" stroke="${cyanCasingHex}" stroke-width="15.0" stroke-opacity="0.88" stroke-linecap="round" />`
      );
      lines.push(
        `<path d="${tickD}" fill="none" stroke="${AR_GUIDE_COLORS.shadowCyan}" stroke-width="7.6" stroke-linecap="round" />`
      );
    }

    // Mug handle sits on +X: shaded whenever light is on the left (highlightSide === -1)
    if (form === "mug" && sunCfg.highlightSide === -1) {
      const handlePts = sampleMugHandleCenterline(18).map((p) => cmToSvg(p.x + 0.16, p.y));
      const handlePath = pointsToSvgPath(handlePts, false);
      lines.push(
        `<path d="${handlePath}" fill="none" stroke="${cyanCasingHex}" stroke-width="16.0" stroke-opacity="0.88" stroke-linecap="round" />`
      );
      lines.push(
        `<path d="${handlePath}" fill="none" stroke="${AR_GUIDE_COLORS.shadowCyan}" stroke-width="8.2" stroke-linecap="round" />`
      );
    }
  } else {
    // Step 3: Visible emerald registration contour + bold Solar-Gold (#FFD166) highlight marks
    for (const extra of extraSilhouettePaths) {
      lines.push(
        `<path d="${extra}" fill="none" stroke="${emeraldCasingHex}" stroke-width="10.5" stroke-opacity="0.56" stroke-linejoin="round" />`
      );
      lines.push(
        `<path d="${extra}" fill="none" stroke="${AR_GUIDE_COLORS.outlineEmerald}" stroke-width="5.2" stroke-opacity="0.64" stroke-linejoin="round" />`
      );
    }
    lines.push(
      `<path d="${bodyPath}" fill="none" stroke="${emeraldCasingHex}" stroke-width="11.2" stroke-opacity="0.56" stroke-linejoin="round" />`
    );
    lines.push(
      `<path d="${bodyPath}" fill="none" stroke="${AR_GUIDE_COLORS.outlineEmerald}" stroke-width="5.6" stroke-opacity="0.64" stroke-linejoin="round" />`
    );

    const hl = buildHighlightPathsSvg(form, profile, sun);
    lines.push(
      `<path d="${hl.primaryClosedPath}" fill="none" stroke="${goldCasingHex}" stroke-width="21.5" stroke-opacity="0.92" stroke-linejoin="round" />`
    );
    lines.push(
      `<path d="${hl.primaryClosedPath}" fill="none" stroke="${AR_GUIDE_COLORS.highlightGold}" stroke-width="10.8" stroke-linejoin="round" />`
    );
    lines.push(
      `<path d="${hl.primaryClosedPath}" fill="none" stroke="${AR_GUIDE_COLORS.highlightGoldCore}" stroke-width="3.4" stroke-opacity="0.92" stroke-linejoin="round" />`
    );
    lines.push(
      `<path d="${hl.secondaryArcPath}" fill="none" stroke="${goldCasingHex}" stroke-width="18.0" stroke-opacity="0.90" stroke-linecap="round" />`
    );
    lines.push(
      `<path d="${hl.secondaryArcPath}" fill="none" stroke="${AR_GUIDE_COLORS.highlightGold}" stroke-width="8.8" stroke-linecap="round" />`
    );

    // Mug handle catches highlight whenever light is on the right (highlightSide === 1)
    if (form === "mug" && sunCfg.highlightSide === 1) {
      const handlePts = sampleMugHandleCenterline(16)
        .slice(2, 12)
        .map((p) => cmToSvg(p.x + 0.22, p.y + 0.1));
      const handlePath = pointsToSvgPath(handlePts, false);
      lines.push(
        `<path d="${handlePath}" fill="none" stroke="${goldCasingHex}" stroke-width="18.0" stroke-opacity="0.90" stroke-linecap="round" />`
      );
      lines.push(
        `<path d="${handlePath}" fill="none" stroke="${AR_GUIDE_COLORS.highlightGold}" stroke-width="8.8" stroke-linecap="round" />`
      );
    }
  }

  return wrapSvgDocument(lines.join("\n  "));
}

/**
 * Builds the opaque Stand-In Canvas SVG texture for Stages 0..3 with organic
 * layered gouache / dry-brush strokes (zero <filter> primitives) so physical paint
 * reads unmistakably distinct from hollow luminous AR projection guides.
 * Every hex color obeys linearLuminance >= 0.18.
 */
export function buildStandInCanvasSvg(
  form: FormId,
  sun: SunStopId,
  stage: LatchedStage
): string {
  const palette = FORM_PALETTES[form];
  const sunCfg = SUN_STOP_CONFIGS[sun];
  const lines: string[] = [
    `<rect x="0" y="0" width="${SVG_WIDTH_PX}" height="${SVG_HEIGHT_PX}" fill="${STAND_IN_COMMON_COLORS.linenBaseHex}" />`,
    `<rect x="10" y="10" width="${SVG_WIDTH_PX - 20}" height="${SVG_HEIGHT_PX - 20}" fill="none" stroke="${STAND_IN_COMMON_COLORS.linenBorderHex}" stroke-width="7" />`,
    `<rect x="20" y="20" width="${SVG_WIDTH_PX - 40}" height="${SVG_HEIGHT_PX - 40}" fill="none" stroke="${STAND_IN_COMMON_COLORS.linenWarmGrainHex}" stroke-width="2.5" />`,
  ];

  // Warm woven cotton-linen canvas grain
  for (let y = 44; y < SVG_HEIGHT_PX - 20; y += 36) {
    const hex = y % 72 === 44 ? STAND_IN_COMMON_COLORS.linenWeaveHex : STAND_IN_COMMON_COLORS.linenWarmGrainHex;
    lines.push(
      `<line x1="18" y1="${y}" x2="${SVG_WIDTH_PX - 18}" y2="${y}" stroke="${hex}" stroke-width="1.4" />`
    );
  }
  for (let x = 52; x < SVG_WIDTH_PX - 20; x += 48) {
    const hex = x % 96 === 52 ? STAND_IN_COMMON_COLORS.linenWeaveHex : STAND_IN_COMMON_COLORS.linenWarmGrainHex;
    lines.push(
      `<line x1="${x}" y1="18" x2="${x}" y2="${SVG_HEIGHT_PX - 18}" stroke="${hex}" stroke-width="1.15" />`
    );
  }

  if (stage === 0) {
    return wrapSvgDocument(lines.join("\n  "));
  }

  const profile = sampleFormBodyProfile(form, 40);
  const bodyPath = buildBodyClosedPathSvg(profile, 1.0);
  const innerDryBrushBodyPath = buildBodyClosedPathSvg(profile, 0.94);

  // Stage 2+: Layered painterly gouache cast shadow under the base before the body wash
  if (stage >= 2) {
    const cast = buildBaseCastShadowEllipse(profile, sun);
    lines.push(
      `<ellipse cx="${cast.cx}" cy="${cast.cy}" rx="${Number((cast.rx * 1.06).toFixed(2))}" ry="${Number((cast.ry * 1.12).toFixed(2))}" fill="${STAND_IN_COMMON_COLORS.castShadowSoftHex}" fill-opacity="0.78" />`
    );
    lines.push(
      `<ellipse cx="${cast.cx}" cy="${cast.cy}" rx="${cast.rx}" ry="${cast.ry}" fill="${STAND_IN_COMMON_COLORS.castShadowHex}" />`
    );
    lines.push(
      `<line x1="${Number((cast.cx - cast.rx * 0.72).toFixed(2))}" y1="${cast.cy}" x2="${Number((cast.cx + cast.rx * 0.72).toFixed(2))}" y2="${cast.cy}" stroke="${STAND_IN_COMMON_COLORS.castShadowSoftHex}" stroke-width="5.5" stroke-linecap="round" stroke-opacity="0.55" />`
    );
  }

  // Stage 1+: Gouache base wash + cross-contour bristle ribbons + graphite sketch contour
  if (form === "mug") {
    const handleRibbon = buildOffsetRibbonClosedPathSvg(sampleMugHandleCenterline(24), 0.48);
    lines.push(
      `<path d="${handleRibbon}" fill="${palette.accentHex}" stroke="${STAND_IN_COMMON_COLORS.pencilSketchHex}" stroke-width="3.4" stroke-linejoin="round" />`
    );
  } else if (form === "apple") {
    const stemRibbon = buildOffsetRibbonClosedPathSvg(sampleAppleStemCenterline(10), 0.22);
    lines.push(
      `<path d="${stemRibbon}" fill="${palette.accentHex}" stroke="${STAND_IN_COMMON_COLORS.pencilSketchHex}" stroke-width="3.0" stroke-linejoin="round" />`
    );
  }

  lines.push(`<path d="${bodyPath}" fill="${palette.baseHex}" />`);
  lines.push(
    `<path d="${innerDryBrushBodyPath}" fill="none" stroke="${palette.baseBrushHex}" stroke-width="11.5" stroke-opacity="0.62" stroke-linejoin="round" stroke-dasharray="34 12 22 9" />`
  );

  // Contour-following curved vertical gouache brushwork washes hugging the 3D volume (zero horizontal stripes)
  const contourRadialBands = [-0.66, -0.22, 0.24, 0.66];
  for (const radialFactor of contourRadialBands) {
    const bandPts: Vec2[] = [];
    for (let i = 4; i <= profile.length - 5; i += 2) {
      const s = profile[i];
      bandPts.push(cmToSvg(s.radiusCm * radialFactor, s.yCm));
    }
    if (bandPts.length >= 3) {
      lines.push(
        `<path d="${pointsToSvgPath(bandPts, false)}" fill="none" stroke="${palette.baseBrushHex}" stroke-width="15.0" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.34" />`
      );
    }
  }

  // Stage 2+: Shaded form crescent + directional gouache shadow brushwork
  if (stage >= 2) {
    const shadow = buildFormShadowRegionPathSvg(profile, sun, true);
    lines.push(`<path d="${shadow.closedPath}" fill="${palette.shadowHex}" />`);
    for (const tickD of shadow.brushTicksPaths) {
      lines.push(
        `<path d="${tickD}" fill="none" stroke="${palette.shadowDeepHex}" stroke-width="14.5" stroke-linecap="round" stroke-opacity="0.68" />`
      );
    }
    if (form === "mug" && sunCfg.highlightSide === -1) {
      const handleShadowPts = sampleMugHandleCenterline(18).map((p) => cmToSvg(p.x + 0.14, p.y));
      lines.push(
        `<path d="${pointsToSvgPath(handleShadowPts, false)}" fill="none" stroke="${palette.shadowHex}" stroke-width="9.2" stroke-linecap="round" />`
      );
    }
  }

  // Stage 3: Layered sunny gouache impasto highlight strokes
  if (stage >= 3) {
    const hl = buildHighlightPathsSvg(form, profile, sun);
    lines.push(`<path d="${hl.primaryClosedPath}" fill="${palette.highlightHex}" />`);
    if (hl.coreStrokePath.length > 0) {
      lines.push(
        `<path d="${hl.coreStrokePath}" fill="none" stroke="${palette.highlightWarmHex}" stroke-width="11.0" stroke-linecap="round" stroke-opacity="0.86" />`
      );
    }
    lines.push(
      `<path d="${hl.secondaryArcPath}" fill="none" stroke="${palette.highlightHex}" stroke-width="8.2" stroke-linecap="round" stroke-dasharray="28 8 18 6" />`
    );
    if (form === "mug" && sunCfg.highlightSide === 1) {
      const handleHlPts = sampleMugHandleCenterline(16)
        .slice(2, 12)
        .map((p) => cmToSvg(p.x + 0.18, p.y + 0.08));
      lines.push(
        `<path d="${pointsToSvgPath(handleHlPts, false)}" fill="none" stroke="${palette.highlightHex}" stroke-width="6.8" stroke-linecap="round" />`
      );
    }
  }

  // Hand-drawn graphite pencil underdrawing contour & landmark remain subtly visible
  lines.push(
    `<path d="${bodyPath}" fill="none" stroke="${STAND_IN_COMMON_COLORS.pencilSketchHex}" stroke-width="3.6" stroke-linejoin="round" stroke-dasharray="46 5 28 4" />`
  );
  lines.push(
    buildInnerLandmarkSvg(form, STAND_IN_COMMON_COLORS.pencilSketchHex, 2.8, 0.88)
  );

  return wrapSvgDocument(lines.join("\n  "));
}

/**
 * Extracts all 6-digit hex color literals from an SVG string for automated luminance auditing.
 */
export function extractSvgHexColors(svg: string): string[] {
  const matches = svg.match(/#[0-9a-fA-F]{6}\b/g);
  if (!matches) return [];
  return Array.from(new Set(matches.map((m) => m.toUpperCase())));
}
