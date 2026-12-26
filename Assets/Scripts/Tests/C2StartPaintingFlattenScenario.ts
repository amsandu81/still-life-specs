import { IKBodyInteractor } from "Leaf.lspkg/Interactors/interactor/ik/IKBodyInteractor";
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import {
  assertSingleLineControlText,
  waitForButtonInteractable,
  waitForSetupReady,
} from "./StillLifeLeafHelpers";

/**
 * Done Criterion 2:
 * Pinching "Start Painting" (via IKBodyInteractor) hides the Sun Orb, presses the 3D shape flat
 * onto the canvas in 350 ms without overshoot into "1/3 - Outline & Base" (with 1.4 cm base-color dot),
 * places the 5 cm 3D miniature on the top-left corner, and reveals "Back" and "Next: Shadow".
 */
@component
export class C2StartPaintingFlattenScenario extends Scenario {
  async run(config?: ScenarioConfig): Promise<void> {
    const refs = await waitForSetupReady();
    const ikBody = new IKBodyInteractor();
    await ikBody.ready;

    const rawPause = config?.get("pause_at_flatten_progress")?.trim() ?? "";
    const pauseTarget = rawPause.length > 0 ? Number(rawPause) : Number.NaN;

    let observedFlattening = false;
    let sunHiddenImmediately = false;
    let minObservedScaleZ = 1.0;
    let maxObservedScaleXY = 1.0;
    let minMidDissolveSculptureAlpha = 1.0;

    const flattenMonitor = this.createEvent("UpdateEvent");
    flattenMonitor.bind(() => {
      const st = refs.main.getState();
      if (st.phase === "flattening") {
        observedFlattening = true;
        sunHiddenImmediately = !refs.sunArcRoot.enabled;
        const sc = refs.sculpture3DRoot.getTransform().getLocalScale();
        if (sc.z < minObservedScaleZ) minObservedScaleZ = sc.z;
        if (sc.x > maxObservedScaleXY) maxObservedScaleXY = sc.x;
        if (st.flattenProgress >= 0.62) {
          const appliedAlpha = refs.main.getAppliedSculptureOpacity();
          if (appliedAlpha < minMidDissolveSculptureAlpha) {
            minMidDissolveSculptureAlpha = appliedAlpha;
          }
        }
        if (Number.isFinite(pauseTarget) && st.flattenProgress >= pauseTarget) {
          refs.easelRoot.enabled = false;
        }
      }
    });

    try {
      const startTarget = await waitForButtonInteractable("StartPaintingButton");
      await ikBody.trigger(startTarget, "right");

      if (Number.isFinite(pauseTarget)) {
        await waitUntil(
          () => refs.main.getState().flattenProgress >= pauseTarget || refs.main.getState().phase === "step1",
          2500
        );
        flattenMonitor.enabled = false;
        refs.easelRoot.enabled = true;
        // Disable StillLifeMain update loop so Preview holds the exact mid-flatten frame for screenshot inspection
        refs.main.enabled = false;
        return;
      }

      await waitUntil(
        () => refs.main.getState().phase === "step1",
        2500,
        () => "350 ms flatten transition completes into step1"
      );
    } finally {
      flattenMonitor.enabled = false;
    }

    expect(observedFlattening, "Entered 350 ms flattening phase").toBe(true);
    expect(sunHiddenImmediately, "SunArcRoot hidden as flatten began").toBe(true);
    expect(minObservedScaleZ, "Sculpture Z scale compressed flat").toBeLessThan(0.5);
    expect(maxObservedScaleXY, "Perspective XY compensation stayed bounded").toBeWithinRange(
      1.0,
      1.05
    );
    expect(
      minMidDissolveSculptureAlpha,
      "Vertex RGBA alpha dissolved smoothly during 200..350 ms window"
    ).toBeLessThan(0.85);

    expect(refs.sunArcRoot.enabled, "SunArcRoot remains hidden on Step 1").toBe(false);
    expect(refs.sculpture3DRoot.enabled, "Main 3D sculpture hidden after flatten").toBe(false);
    expect(refs.lightBuddy3D.isEnabledInHierarchy, "5 cm LightBuddy3D visible on Step 1").toBe(true);

    const buddyPos = refs.lightBuddy3D.getTransform().getLocalPosition();
    expect(buddyPos.x, "LightBuddy3D local X (-13.5 cm)").toBeCloseTo(-13.5, 1);
    expect(buddyPos.y, "LightBuddy3D local Y (+10.5 cm)").toBeCloseTo(10.5, 1);

    expect(refs.stepHeaderStrip.isEnabledInHierarchy, "StepHeaderStrip active").toBe(true);
    expect(refs.baseColorDot.isEnabledInHierarchy, "1.4 cm BaseColorDot active on Step 1").toBe(
      true
    );
    await assertSingleLineControlText(refs.ui, "header", "1/3 - Outline & Base", 21.6);
    await assertSingleLineControlText(refs.ui, "back", "Back", 10.2);
    await assertSingleLineControlText(refs.ui, "next", "Next: Shadow", 13.5);
    expect(refs.canvasArGuideOverlay.isEnabledInHierarchy, "Step 1 AR outline visible").toBe(true);
  }
}
