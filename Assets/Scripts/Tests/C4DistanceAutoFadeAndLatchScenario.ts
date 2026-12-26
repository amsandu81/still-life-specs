import { DefaultLeafInteractor } from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor";
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { DEFAULT_EVENT_TIMEOUT_MS, nextFrame, waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import {
  setEaselAtCameraDistance,
  waitForButtonInteractable,
  waitForSetupReady,
} from "./StillLifeLeafHelpers";

/**
 * Done Criterion 4:
 * Leaning closer than 62 cm animates the stand-in palette and brush to progressively lay down
 * each step's painted pass (pausing on step-back, resuming from where it stopped on 2nd lean-in,
 * and staying quietly parked aside on a 3rd close-up inspection after reaching 100%), while
 * fading AR guides hands-free according to the Step 1 (70% hold -> 0% < 48 cm) and Steps 2–3
 * (0% <= 62 cm) distance curves.
 */
@component
export class C4DistanceAutoFadeAndLatchScenario extends Scenario {
  async run(config?: ScenarioConfig): Promise<void> {
    const refs = await waitForSetupReady();
    const interactor = new DefaultLeafInteractor("C4Interactor");
    interactor.eventTimeoutMs = DEFAULT_EVENT_TIMEOUT_MS;
    const baselineEaselWorldPos = refs.easelRoot.getTransform().getWorldPosition();
    const rawPause = config?.get("pause_at_paint_progress")?.trim() ?? "";
    const pauseProgress = rawPause.length > 0 ? Number(rawPause) : Number.NaN;

    if (Number.isFinite(pauseProgress)) {
      const sculptureTarget = await waitForButtonInteractable("StartPaintingButton");
      // Select Apple first so mid-stroke inspection shows Apple choreography
      refs.main.handleCycleForm();
      await interactor.trigger(sculptureTarget);
      await waitUntil(() => refs.main.getState().phase === "step1", 2000);
      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 56.0);
      await waitUntil(
        () => refs.main.getPainterState().stepProgress01 >= pauseProgress,
        5000,
        () => `Reached mid-stroke progress ${pauseProgress}`
      );
      refs.main.enabled = false;
      return;
    }

    try {
      const startTarget = await waitForButtonInteractable("StartPaintingButton");
      await interactor.trigger(startTarget);
      await waitUntil(
        () => refs.main.getState().phase === "step1",
        2000,
        () => "Step 1 ready at far distance"
      );

      expect(refs.main.getState().latchedStage, "Starts unlatched (stage 0)").toBe(0);
      expect(refs.main.getLastFadeOutput().innerGuideOpacity, "Step 1 100% at >= 75 cm").toBeCloseTo(
        1.0,
        2
      );

      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 60.0);
      await waitUntil(
        () => Math.abs(refs.main.getLastFadeOutput().distanceCm - 60.0) < 1.0,
        1500,
        () => "Proximity sample at 60 cm"
      );
      expect(refs.main.getState().latchedStage, "Stage 1 latched at 60 cm").toBe(1);
      expect(
        refs.main.getLastFadeOutput().innerGuideOpacity,
        "Step 1 holds 45% visible guide opacity at 60 cm"
      ).toBeCloseTo(0.45, 2);
      expect(refs.canvasArGuideOverlay.isEnabledInHierarchy, "Step 1 guide stays visible at 60 cm").toBe(
        true
      );
      expect(
        refs.main.getLastFadeOutput().miniatureAndHeaderOpacity,
        "Corner miniature dims to 45% inside 62 cm"
      ).toBeCloseTo(0.45, 2);
      expect(
        refs.main.getAppliedLightBuddyOpacity(),
        "LightBuddy3D vertex RGBA alpha dimmed to 45%"
      ).toBeWithinRange(0.42, 0.48);

      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 46.0);
      await waitUntil(
        () => Math.abs(refs.main.getLastFadeOutput().distanceCm - 46.0) < 1.0,
        1500,
        () => "Proximity sample at 46 cm"
      );
      expect(
        refs.main.getLastFadeOutput().innerGuideOpacity,
        "Step 1 stays clearly visible at 45% even at 46 cm"
      ).toBeCloseTo(0.45, 2);
      expect(
        refs.canvasArGuideOverlay.isEnabledInHierarchy,
        "Inner guide remains visible while painting close"
      ).toBe(true);
      expect(
        refs.main.getLastFadeOutput().cornerTicksOpacity,
        "Corner ticks remain at 25%"
      ).toBeCloseTo(0.25, 2);
      expect(refs.canvasCornerTicks.isEnabledInHierarchy, "Corner ticks still visible").toBe(true);

      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 82.0);
      await waitUntil(
        () => Math.abs(refs.main.getLastFadeOutput().distanceCm - 82.0) < 1.0,
        1500,
        () => "Proximity sample back at 82 cm"
      );
      expect(refs.main.getLastFadeOutput().innerGuideOpacity, "Step 1 restored to 100%").toBeCloseTo(
        1.0,
        2
      );
      expect(
        refs.main.getAppliedLightBuddyOpacity(),
        "LightBuddy3D vertex RGBA alpha restored to 100% past 75 cm"
      ).toBeCloseTo(1.0, 1);
      expect(refs.main.getState().latchedStage, "Stage 1 monotonically preserved").toBe(1);

      // Advance to Step 2 and verify continuous pause -> resume -> 3rd-lean-in brush choreography
      const nextToStep2 = await waitForButtonInteractable("NextActionButton");
      await interactor.trigger(nextToStep2);
      await nextFrame();
      expect(refs.main.getState().phase, "Now on step2").toBe("step2");

      // 1st lean-in on Step 2: paint roughly ~30% then step back early
      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 58.0);
      await waitUntil(
        () => refs.main.getPainterState().stepProgress01 >= 0.25,
        3000,
        () => "Brush advanced Step 2 paint progress past 25%"
      );
      expect(refs.main.getState().latchedStage, "Stage 2 latched at 58 cm").toBe(2);
      expect(
        refs.main.getLastFadeOutput().innerGuideOpacity,
        "Step 2 holds 45% visible cyan guide at <= 62 cm"
      ).toBeCloseTo(0.45, 2);
      expect(
        refs.canvasArGuideOverlay.isEnabledInHierarchy,
        "Step 2 inner cyan guide remains visible while painting"
      ).toBe(true);
      expect(refs.canvasCornerTicks.isEnabledInHierarchy, "Step 2 25% corner ticks remain").toBe(
        true
      );

      // Step back to 82 cm: progress freezes mid-pass without resetting!
      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 82.0);
      await waitUntil(
        () => Math.abs(refs.main.getLastFadeOutput().distanceCm - 82.0) < 1.0,
        1500,
        () => "Step 2 check-back at 82 cm"
      );
      const frozenProgress = refs.main.getPainterState().stepProgress01;
      expect(frozenProgress, "Mid-pass progress froze between 0.25 and 0.95").toBeWithinRange(
        0.25,
        0.95
      );
      expect(refs.main.getLastFadeOutput().innerGuideOpacity, "Step 2 restored to 100%").toBeCloseTo(
        1.0,
        2
      );

      // 2nd lean-in: resumes from frozenProgress all the way to 1.0 (100%)
      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 58.0);
      await waitUntil(
        () =>
          refs.main.getPainterState().stepProgress01 >= 1.0 &&
          refs.main.getPainterState().engagementBlend01 <= 0.05,
        7500,
        () => "2nd lean-in completed Step 2 to 100% and lowered tools aside"
      );
      expect(refs.main.getDisplayedBaseStage(), "Stage 2 texture committed at 100%").toBe(2);

      // Step back and perform a 3rd lean-in: paint remains 100% and brush stays parked aside
      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 82.0);
      await waitUntil(
        () => Math.abs(refs.main.getLastFadeOutput().distanceCm - 82.0) < 1.0,
        1500
      );
      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 54.0);
      await waitUntil(
        () => Math.abs(refs.main.getLastFadeOutput().distanceCm - 54.0) < 1.0,
        1500
      );
      expect(refs.main.getPainterState().leanInCountForStep, "Recorded 3rd lean-in").toBe(3);
      expect(refs.main.getPainterState().stepProgress01, "3rd lean-in kept 100% paint").toBe(1.0);
      expect(
        refs.main.getPainterState().engagementBlend01,
        "Brush & palette stayed parked aside on 3rd inspection lean-in"
      ).toBeCloseTo(0.0, 2);
    } finally {
      refs.easelRoot.getTransform().setWorldPosition(baselineEaselWorldPos);
    }
  }
}
