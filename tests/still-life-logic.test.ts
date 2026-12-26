import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  AR_GUIDE_COLORS,
  BRUSH_REST_TIP_POS_CM,
  CORNER_TICKS_OPACITY,
  EASEL_WORLD_POS_CM,
  FLATTEN_DURATION_MS,
  FORM_ORDER,
  FORM_PALETTES,
  GUIDE_PAINTING_OPACITY,
  MINIATURE_DIM_OPACITY,
  MIN_OPAQUE_LINEAR_LUMINANCE,
  PALETTE_REST_POS_CM,
  PERSPECTIVE_FLATTEN_SCALE,
  STAND_IN_COMMON_COLORS,
  STEP_DIP_LEAD_IN_SEC,
  STEP_PAINT_DURATION_SEC,
  SUN_ARC_Z_CM,
  SUN_STOP_CONFIGS,
  SUN_STOP_ORDER,
  advanceFlatten,
  advancePainterStepState,
  buildArGuideSvg,
  buildCornerTicksSvg,
  buildStandInCanvasSvg,
  completeFlatten,
  computeFlattenKinematics,
  computeStep1InnerOpacity,
  computeStep2Or3InnerOpacity,
  createInitialState,
  cycleForm,
  cycleSun,
  enforceLinearLuminanceFloor,
  enterPainterPhase,
  euclideanDistance3D,
  evaluateDistanceAndLatch,
  evaluatePainterPose,
  evaluateSculptureVertexColor,
  evaluateSunArcY,
  extractSvgHexColors,
  getUiViewSpec,
  hexLinearLuminance,
  linearLuminance,
  pressBack,
  pressNext,
  sampleFormBodyProfile,
  selectSun,
  startPainting,
} from "../Assets/Scripts/Core/StillLifeLogic.ts";

describe("StillLifeLogic — State Machine, 4 Symmetric Sun Stops & ASCII UI Contract", () => {
  it("starts on setup with Mug, Upper-Left sun, bare linen (stage 0), and launch distance >= 75 cm", () => {
    const state = createInitialState();
    assert.equal(state.phase, "setup");
    assert.equal(state.form, "mug");
    assert.equal(state.sun, "upper-left");
    assert.equal(state.latchedStage, 0);
    assert.equal(state.flattenProgress, 0);

    const launchDist = euclideanDistance3D({ x: 0, y: 0, z: 0 }, EASEL_WORLD_POS_CM);
    assert.ok(launchDist >= 75.0, `Expected launch distance >= 75 cm, got ${launchDist}`);
    assert.ok(Math.abs(launchDist - 88.24) < 0.05);
  });

  it("cycles forms Mug -> Apple -> Vase -> Mug and sun sequentially across all 4 symmetric stops, plus supports direct marker jump", () => {
    let s = createInitialState();
    s = cycleForm(s);
    assert.equal(s.form, "apple");
    s = cycleForm(s);
    assert.equal(s.form, "vase");
    s = cycleForm(s);
    assert.equal(s.form, "mug");

    // Sequential SunOrb cycling from default upper-left
    s = cycleSun(s);
    assert.equal(s.sun, "upper-right");
    s = cycleSun(s);
    assert.equal(s.sun, "far-right");
    s = cycleSun(s);
    assert.equal(s.sun, "far-left");
    s = cycleSun(s);
    assert.equal(s.sun, "upper-left");

    // Direct jump to any unoccupied sun marker
    s = selectSun(s, "far-right");
    assert.equal(s.sun, "far-right");
    s = selectSun(s, "far-left");
    assert.equal(s.sun, "far-left");

    // Lock cycling & direct marker selection once painting starts
    const inStep1 = completeFlatten(startPainting(s));
    assert.equal(cycleForm(inStep1).form, "mug");
    assert.equal(cycleSun(inStep1).sun, "far-left");
    assert.equal(selectSun(inStep1, "upper-right").sun, "far-left");
  });

  it("places the 4 sun markers symmetrically along evaluateSunArcY(x) skipping dead-center x = 0 with >= 4.9 cm separation", () => {
    assert.equal(SUN_STOP_ORDER.length, 4);
    const fl = SUN_STOP_CONFIGS["far-left"].orbLocalPosCm;
    const ul = SUN_STOP_CONFIGS["upper-left"].orbLocalPosCm;
    const ur = SUN_STOP_CONFIGS["upper-right"].orbLocalPosCm;
    const fr = SUN_STOP_CONFIGS["far-right"].orbLocalPosCm;

    assert.equal(fl.x, -fr.x);
    assert.equal(fl.y, fr.y);
    assert.equal(ul.x, -ur.x);
    assert.equal(ul.y, ur.y);
    assert.equal(fl.y, evaluateSunArcY(fl.x));
    assert.equal(ul.y, evaluateSunArcY(ul.x));
    assert.equal(fl.z, SUN_ARC_Z_CM);
    assert.ok(ul.x - fl.x >= 4.89, "Neighboring markers must keep >= 4.9 cm spacing");
    assert.ok(ur.x - ul.x >= 6.19, "Center gap across 0 deg must be >= 6.2 cm");
  });

  it("transitions cleanly across Setup -> 350 ms Flatten -> Step 1 -> Step 2 -> Step 3 -> Finish -> Paint Another", () => {
    let s = createInitialState();
    assert.equal(getUiViewSpec(s).startButtonText, "Start Painting");

    s = startPainting(s);
    assert.equal(s.phase, "flattening");
    s = advanceFlatten(s, 175);
    assert.equal(s.phase, "flattening");
    assert.ok(Math.abs(s.flattenProgress - 0.5) < 1e-6);

    s = advanceFlatten(s, 175);
    assert.equal(s.phase, "step1");
    assert.equal(s.flattenProgress, 1.0);
    assert.equal(getUiViewSpec(s).headerText, "1/3 - Outline & Base");
    assert.equal(getUiViewSpec(s).showBaseColorDot, true);
    assert.equal(getUiViewSpec(s).leftButtonText, "Back");
    assert.equal(getUiViewSpec(s).rightButtonText, "Next: Shadow");

    s = evaluateDistanceAndLatch(s, 60).nextState;
    assert.equal(s.latchedStage, 1);

    s = pressNext(s);
    assert.equal(s.phase, "step2");
    assert.equal(getUiViewSpec(s).headerText, "2/3 - Shadow");
    assert.equal(getUiViewSpec(s).rightButtonText, "Next: Light");
    s = evaluateDistanceAndLatch(s, 58).nextState;
    assert.equal(s.latchedStage, 2);

    s = pressNext(s);
    assert.equal(s.phase, "step3");
    assert.equal(getUiViewSpec(s).headerText, "3/3 - Light");
    assert.equal(getUiViewSpec(s).rightButtonText, "Finish");
    s = evaluateDistanceAndLatch(s, 55).nextState;
    assert.equal(s.latchedStage, 3);

    s = pressNext(s);
    assert.equal(s.phase, "finished");
    assert.equal(getUiViewSpec(s).showStepHeader, false);
    assert.equal(getUiViewSpec(s).rightButtonText, "Paint Another");
    assert.equal(s.latchedStage, 3);

    const backTo3 = pressBack(s);
    assert.equal(backTo3.phase, "step3");
    assert.equal(backTo3.latchedStage, 3);

    const reset = pressNext(s);
    assert.equal(reset.phase, "setup");
    assert.equal(reset.latchedStage, 0);
    assert.equal(reset.flattenProgress, 0);
  });

  it("emits strictly pure-ASCII UI strings across every phase", () => {
    const phases = [
      createInitialState(),
      startPainting(createInitialState()),
      completeFlatten(startPainting(createInitialState())),
      pressNext(completeFlatten(startPainting(createInitialState()))),
      pressNext(pressNext(completeFlatten(startPainting(createInitialState())))),
      pressNext(pressNext(pressNext(completeFlatten(startPainting(createInitialState()))))),
    ];

    for (const st of phases) {
      const ui = getUiViewSpec(st);
      for (const text of [ui.startButtonText, ui.headerText, ui.leftButtonText, ui.rightButtonText]) {
        assert.ok(/^[\x20-\x7E]*$/.test(text), `Non-ASCII character detected in UI label: "${text}"`);
      }
    }
  });
});

describe("StillLifeLogic — 350 ms Flatten Kinematics & Zero White Flash", () => {
  it("compensates XY perspective (+4.5%), flattens Z (1.0 -> 0.01), and cross-dissolves over 200..350 ms without additive > 1.0 spike", () => {
    assert.equal(FLATTEN_DURATION_MS, 350);

    const k0 = computeFlattenKinematics(0);
    assert.equal(k0.scaleXY, 1.0);
    assert.equal(k0.scaleZ, 1.0);
    assert.equal(k0.sculptureAlpha, 1.0);
    assert.equal(k0.step1ContourAlpha, 0.0);

    for (let ms = 0; ms <= 350; ms += 10) {
      const k = computeFlattenKinematics(ms / 350);
      assert.ok(k.sculptureAlpha + k.step1ContourAlpha <= 1.000001);
      if (ms <= 200) {
        assert.equal(k.sculptureAlpha, 1.0);
        assert.equal(k.step1ContourAlpha, 0.0);
      }
    }

    const k1 = computeFlattenKinematics(1);
    assert.ok(Math.abs(k1.scaleXY - PERSPECTIVE_FLATTEN_SCALE) < 1e-6);
    assert.ok(Math.abs(k1.scaleZ - 0.01) < 1e-6);
    assert.equal(k1.sculptureAlpha, 0.0);
    assert.equal(k1.step1ContourAlpha, 1.0);
  });

  it("keeps rest-normal 3D vertex colors bounded in [0, 1] and >= 0.18 linear luminance across all normals and 4 sun stops", () => {
    const sampleNormals = [
      { x: 0, y: 0, z: 1 },
      { x: 1, y: 0, z: 0 },
      { x: -1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: -1, z: 0 },
      { x: -0.6, y: 0.7, z: 0.4 },
      { x: 0.6, y: -0.7, z: -0.4 },
    ];
    for (const sun of SUN_STOP_ORDER) {
      for (const n of sampleNormals) {
        const c = evaluateSculptureVertexColor(n, sun);
        assert.ok(c.r >= 0 && c.r <= 1);
        assert.ok(c.g >= 0 && c.g <= 1);
        assert.ok(c.b >= 0 && c.b <= 1);
        assert.ok(linearLuminance(c) >= MIN_OPAQUE_LINEAR_LUMINANCE - 1e-6);
      }
    }
  });
});

describe("StillLifeLogic — Piecewise Euclidean Distance Curves & Monotonic Latch", () => {
  it("dims Step 1, Step 2, and Step 3 guides smoothly from 100% (>= 75 cm) to a clearly visible 45% (<= 62 cm) without vanishing to 0%", () => {
    assert.equal(computeStep1InnerOpacity(88.24), 1.0);
    assert.equal(computeStep1InnerOpacity(75.0), 1.0);
    assert.ok(Math.abs(computeStep1InnerOpacity(68.5) - 0.725) < 1e-6);
    assert.ok(Math.abs(computeStep1InnerOpacity(62.0) - GUIDE_PAINTING_OPACITY) < 1e-6);
    assert.ok(Math.abs(computeStep1InnerOpacity(52.0) - GUIDE_PAINTING_OPACITY) < 1e-6);
    assert.ok(Math.abs(computeStep1InnerOpacity(46.0) - GUIDE_PAINTING_OPACITY) < 1e-6);

    const step1State = completeFlatten(startPainting(createInitialState()));
    const closeEval = evaluateDistanceAndLatch(step1State, 46.0);
    assert.equal(closeEval.output.innerGuideOpacity, GUIDE_PAINTING_OPACITY);
    assert.equal(closeEval.output.cornerTicksOpacity, CORNER_TICKS_OPACITY);
    assert.equal(closeEval.output.miniatureAndHeaderOpacity, MINIATURE_DIM_OPACITY);
    assert.equal(closeEval.nextState.latchedStage, 1);
  });

  it("matches Steps 2 & 3 fade curve (100% >= 75 cm -> 45% <= 62 cm) and dims miniature to 45%", () => {
    assert.equal(computeStep2Or3InnerOpacity(80.0), 1.0);
    assert.equal(computeStep2Or3InnerOpacity(75.0), 1.0);
    assert.ok(Math.abs(computeStep2Or3InnerOpacity(68.5) - 0.725) < 1e-6);
    assert.equal(computeStep2Or3InnerOpacity(62.0), GUIDE_PAINTING_OPACITY);
    assert.equal(computeStep2Or3InnerOpacity(50.0), GUIDE_PAINTING_OPACITY);

    const st = pressNext(completeFlatten(startPainting(createInitialState()))); // step2
    const leanIn = evaluateDistanceAndLatch(st, 60.0);
    assert.equal(leanIn.output.innerGuideOpacity, GUIDE_PAINTING_OPACITY);
    assert.equal(leanIn.output.cornerTicksOpacity, CORNER_TICKS_OPACITY);
    assert.equal(leanIn.output.miniatureAndHeaderOpacity, MINIATURE_DIM_OPACITY);
    assert.equal(leanIn.nextState.latchedStage, 2);

    const stepBack = evaluateDistanceAndLatch(leanIn.nextState, 82.0);
    assert.equal(stepBack.output.innerGuideOpacity, 1.0);
    assert.equal(stepBack.output.miniatureAndHeaderOpacity, 1.0);
    assert.equal(stepBack.nextState.latchedStage, 2);
  });

  it("resets latchedStage when changing form or sun (cycle or direct select) on Setup after returning via Back", () => {
    let st = completeFlatten(startPainting(createInitialState()));
    st = evaluateDistanceAndLatch(st, 59.0).nextState;
    assert.equal(st.latchedStage, 1);

    st = pressBack(st);
    assert.equal(st.phase, "setup");
    assert.equal(st.latchedStage, 1);

    assert.equal(cycleForm(st).latchedStage, 0);
    assert.equal(cycleSun(st).latchedStage, 0);
    assert.equal(selectSun(st, "far-right").latchedStage, 0);
  });

  it("clears all AR guides and corner miniature on Finish", () => {
    let st = completeFlatten(startPainting(createInitialState()));
    st = pressNext(pressNext(pressNext(st))); // finished
    assert.equal(st.phase, "finished");
    const out = evaluateDistanceAndLatch(st, 80.0).output;
    assert.equal(out.innerGuideOpacity, 0.0);
    assert.equal(out.cornerTicksOpacity, 0.0);
    assert.equal(out.miniatureAndHeaderOpacity, 0.0);
  });
});

describe("StillLifeLogic — Continuous Painter Choreography (Pause, Resume & 3rd Lean-In Inspection)", () => {
  it("pauses exact brush & paint progress on step-back, resumes from where it stopped on 2nd lean-in, and parks tools aside on a 3rd lean-in once 100%", () => {
    const appleStep1: ReturnType<typeof createInitialState> = {
      ...completeFlatten(startPainting(createInitialState())),
      form: "apple",
    };

    let p = enterPainterPhase("step1", false);
    assert.equal(p.stepProgress01, 0);
    assert.deepEqual(evaluatePainterPose(appleStep1, p).paletteLocalPosCm, PALETTE_REST_POS_CM);
    assert.deepEqual(evaluatePainterPose(appleStep1, p).brushTipLocalPosCm, BRUSH_REST_TIP_POS_CM);

    // 1st lean-in (d = 56 cm): palette dip (0.42 s) + half of painting duration (1.60 s -> ~50%)
    for (let i = 0; i < 20; i++) {
      p = advancePainterStepState(p, "step1", 56.0, (STEP_DIP_LEAD_IN_SEC + STEP_PAINT_DURATION_SEC * 0.5) / 20);
    }
    assert.equal(p.leanInCountForStep, 1);
    assert.ok(Math.abs(p.stepProgress01 - 0.5) < 0.02, `Expected ~0.50 progress, got ${p.stepProgress01}`);
    const pausedProgress = p.stepProgress01;
    const midPose = evaluatePainterPose(appleStep1, p);
    assert.equal(midPose.isActivelyStrokingCanvas, true);

    // Step back to 80 cm -> progress freezes at ~50%, tools settle back to rest
    for (let i = 0; i < 15; i++) {
      p = advancePainterStepState(p, "step1", 80.0, 0.05);
    }
    assert.equal(p.isLeaningIn, false);
    assert.equal(p.stepProgress01, pausedProgress, "Stepping back must freeze exact painting progress");
    assert.equal(p.engagementBlend01, 0.0);

    // 2nd lean-in (d = 55 cm) -> reloads dab briefly and resumes directly from pausedProgress to 1.0!
    p = advancePainterStepState(p, "step1", 55.0, 0.05);
    assert.equal(p.leanInCountForStep, 2);
    assert.equal(p.stepProgress01, pausedProgress, "During quick reload dip, progress starts from frozen value");

    for (let i = 0; i < 45; i++) {
      p = advancePainterStepState(p, "step1", 55.0, 0.1);
    }
    assert.equal(p.stepProgress01, 1.0, "2nd lean-in completes remaining 50% -> 100%");
    assert.equal(p.engagementBlend01, 0.0, "Tools lower smoothly aside once step reaches 100%");

    // Step back, then lean in a 3RD time (e.g. 46 cm close-up inspection):
    p = advancePainterStepState(p, "step1", 82.0, 0.2);
    p = advancePainterStepState(p, "step1", 46.0, 0.5);
    assert.equal(p.leanInCountForStep, 3);
    assert.equal(p.stepProgress01, 1.0, "3rd lean-in preserves 100% completed paint");
    assert.equal(p.engagementBlend01, 0.0, "Brush & palette stay parked aside during 3rd close-up inspection");
    const thirdPose = evaluatePainterPose(appleStep1, p);
    assert.equal(thirdPose.isActivelyStrokingCanvas, false);
    assert.equal(thirdPose.visualCrossfadeAlpha, 1.0);
  });
});

describe("StillLifeLogic — Additive Luminance Floor (>= 0.18) & 3x4 SVG Projections (56 Textures)", () => {
  it("enforces linear luminance floor >= 0.18 on arbitrary dark inputs and all stand-in palette colors", () => {
    const liftedBlack = enforceLinearLuminanceFloor({ r: 0, g: 0, b: 0 });
    assert.ok(linearLuminance(liftedBlack) >= MIN_OPAQUE_LINEAR_LUMINANCE - 1e-6);

    const liftedDark = enforceLinearLuminanceFloor({ r: 0.04, g: 0.02, b: 0.01 });
    assert.ok(linearLuminance(liftedDark) >= MIN_OPAQUE_LINEAR_LUMINANCE - 1e-6);

    for (const hex of Object.values(STAND_IN_COMMON_COLORS)) {
      const lum = hexLinearLuminance(hex);
      assert.ok(
        lum >= MIN_OPAQUE_LINEAR_LUMINANCE,
        `Common stand-in color ${hex} fell below luminance floor: ${lum}`
      );
    }

    for (const form of FORM_ORDER) {
      const pal = FORM_PALETTES[form];
      for (const hex of [
        pal.baseHex,
        pal.baseBrushHex,
        pal.shadowHex,
        pal.shadowDeepHex,
        pal.highlightHex,
        pal.highlightWarmHex,
        pal.accentHex,
      ]) {
        const lum = hexLinearLuminance(hex);
        assert.ok(
          lum >= MIN_OPAQUE_LINEAR_LUMINANCE,
          `${form} stand-in color ${hex} fell below luminance floor: ${lum}`
        );
      }
    }
  });

  it("verifies every pixel color in every Stand-In Canvas SVG (Stages 0..3 x 3 forms x 4 sun stops) has linear luminance >= 0.18 and zero <filter> tags", () => {
    const stages = [0, 1, 2, 3] as const;
    for (const form of FORM_ORDER) {
      for (const sun of SUN_STOP_ORDER) {
        for (const stage of stages) {
          const svg = buildStandInCanvasSvg(form, sun, stage);
          assert.ok(svg.startsWith("<svg ") && svg.endsWith("</svg>"));
          assert.ok(!svg.includes("<filter"), "Stand-In SVGs must not use fragile <filter> primitives");
          const colors = extractSvgHexColors(svg);
          assert.ok(colors.length > 0);
          for (const hex of colors) {
            const lum = hexLinearLuminance(hex);
            assert.ok(
              lum >= MIN_OPAQUE_LINEAR_LUMINANCE,
              `Stand-in SVG (${form}, ${sun}, stage ${stage}) used dark color ${hex} (L=${lum.toFixed(3)})`
            );
          }
        }
      }
    }
  });

  it("generates distinct, empty-transparent-interior AR Guide SVGs across all 3 forms x 4 sun stops x 3 steps", () => {
    const ticksSvg = buildCornerTicksSvg();
    assert.ok(!ticksSvg.includes("<rect "), "Corner ticks SVG must keep background alpha-transparent");
    assert.equal((ticksSvg.match(/<path /g) ?? []).length, 8);

    const step2BySun = new Set<string>();
    const step3BySun = new Set<string>();
    const step1ByForm = new Set<string>();

    for (const form of FORM_ORDER) {
      step1ByForm.add(buildArGuideSvg(form, "upper-left", 1));

      for (const sun of SUN_STOP_ORDER) {
        const s1 = buildArGuideSvg(form, sun, 1);
        const s2 = buildArGuideSvg(form, sun, 2);
        const s3 = buildArGuideSvg(form, sun, 3);

        for (const guideSvg of [s1, s2, s3]) {
          assert.ok(!guideSvg.includes("<rect "), "AR guide background must be transparent");
          const nonEmptyFills = guideSvg.match(/fill="(?!none")[^"]+"/g);
          assert.deepEqual(
            nonEmptyFills ?? [],
            [],
            `AR guide must keep interiors hollow/transparent, found: ${nonEmptyFills}`
          );
        }

        assert.ok(s2.includes(AR_GUIDE_COLORS.shadowCyan));
        assert.ok(s2.includes("<ellipse "), "Step 2 must include oval base shadow border");
        assert.ok((s2.match(/ Q /g) ?? []).length >= 5, "Step 2 must include curved brush-direction ticks");
        assert.ok(s3.includes(AR_GUIDE_COLORS.highlightGold));

        if (form === "mug") {
          step2BySun.add(s2);
          step3BySun.add(s3);
        }
      }
    }

    assert.equal(step1ByForm.size, 3, "All 3 forms must produce distinct Step 1 silhouettes");
    assert.equal(step2BySun.size, 4, "All 4 sun stops must produce distinct Step 2 shadow projections");
    assert.equal(step3BySun.size, 4, "All 4 sun stops must produce distinct Step 3 highlight projections");
  });

  it("keeps the Apple radial profile plump, smooth, and strictly unimodal without collar jumps", () => {
    const apple = sampleFormBodyProfile("apple", 40);
    let peakIdx = 0;
    for (let i = 1; i < apple.length; i++) {
      if (apple[i].radiusCm > apple[peakIdx].radiusCm) {
        peakIdx = i;
      }
    }
    assert.ok(apple[peakIdx].radiusCm >= 4.0, "Apple cheek radius must be plump (>= 4.0 cm)");
    assert.ok(peakIdx >= 18 && peakIdx <= 28, "Apple widest cheek should sit just above equator");

    for (let i = 1; i <= peakIdx; i++) {
      assert.ok(
        apple[i].radiusCm >= apple[i - 1].radiusCm - 1e-6,
        `Apple lower profile must expand monotonically (idx ${i - 1} -> ${i})`
      );
    }
    for (let i = peakIdx + 1; i < apple.length; i++) {
      assert.ok(
        apple[i].radiusCm <= apple[i - 1].radiusCm + 1e-6,
        `Apple upper crown must round inward smoothly without stopper collar (idx ${i - 1} -> ${i})`
      );
    }
  });
});
