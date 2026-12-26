import { DefaultLeafInteractor } from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor";
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { DEFAULT_EVENT_TIMEOUT_MS, nextFrame, waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import {
  assertSingleLineControlText,
  getMainPassBaseTexName,
  setEaselAtCameraDistance,
  waitForButtonInteractable,
  waitForSetupReady,
} from "./StillLifeLeafHelpers";

/**
 * Done Criterion 5:
 * Clicking "Finish" on Step 3 clears all AR guides and the 5 cm corner miniature to reveal the
 * completed three-tone study on the stand-in canvas, and clicking "Paint Another" resets the
 * canvas to bare linen and returns to the 3D setup screen.
 */
@component
export class C5FinishAndPaintAnotherScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const refs = await waitForSetupReady();
    const interactor = new DefaultLeafInteractor("C5Interactor");
    interactor.eventTimeoutMs = DEFAULT_EVENT_TIMEOUT_MS;
    const baselineEaselWorldPos = refs.easelRoot.getTransform().getWorldPosition();

    try {
      const startTarget = await waitForButtonInteractable("StartPaintingButton");
      await interactor.trigger(startTarget);
      await waitUntil(() => refs.main.getState().phase === "step1", 2000);

      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 58.0);
      await waitUntil(() => refs.main.getState().latchedStage === 1, 1500);
      refs.easelRoot.getTransform().setWorldPosition(baselineEaselWorldPos);
      await waitUntil(() => refs.main.getLastFadeOutput().distanceCm > 75.0, 1500);

      await interactor.trigger(await waitForButtonInteractable("NextActionButton"));
      await waitUntil(() => refs.main.getState().phase === "step2", 1000);
      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 58.0);
      await waitUntil(() => refs.main.getState().latchedStage === 2, 1500);
      refs.easelRoot.getTransform().setWorldPosition(baselineEaselWorldPos);
      await waitUntil(() => refs.main.getLastFadeOutput().distanceCm > 75.0, 1500);

      await interactor.trigger(await waitForButtonInteractable("NextActionButton"));
      await waitUntil(() => refs.main.getState().phase === "step3", 1000);
      setEaselAtCameraDistance(refs.easelRoot, baselineEaselWorldPos, 58.0);
      await waitUntil(
        () => refs.main.getState().latchedStage === 3 && refs.main.getDisplayedBaseStage() === 3,
        7500,
        () => "Stage 3 progressive brush pass completed to 100%"
      );
      refs.easelRoot.getTransform().setWorldPosition(baselineEaselWorldPos);
      await waitUntil(
        () => getMainPassBaseTexName(refs.canvasStandIn).includes("standin_s3_mug_upper-left"),
        2000,
        () => "Stage 3 three-tone stand-in texture committed"
      );

      expect(refs.ui.getDisplayedNextButtonText(), "Step 3 finish button text").toBe("Finish");
      await interactor.trigger(await waitForButtonInteractable("NextActionButton"));
      await nextFrame();

      expect(refs.main.getState().phase, "Entered finished phase").toBe("finished");
      expect(refs.main.getState().latchedStage, "Completed stage 3 preserved").toBe(3);
      expect(refs.canvasArGuideOverlay.enabled, "AR guide overlay cleared").toBe(false);
      expect(refs.canvasCornerTicks.enabled, "Corner ticks cleared").toBe(false);
      expect(refs.lightBuddy3D.enabled, "5 cm corner miniature cleared").toBe(false);
      expect(refs.stepHeaderStrip.enabled, "Step header strip hidden on Finish").toBe(false);
      expect(refs.canvasStandIn.isEnabledInHierarchy, "Completed stand-in canvas visible").toBe(
        true
      );
      await assertSingleLineControlText(refs.ui, "back", "Back", 10.2);
      await assertSingleLineControlText(refs.ui, "next", "Paint Another", 13.5);

      await interactor.trigger(await waitForButtonInteractable("NextActionButton"));
      await nextFrame();

      expect(refs.main.getState().phase, "Returned to setup phase").toBe("setup");
      expect(refs.main.getState().latchedStage, "Stand-in stage reset to 0").toBe(0);
      expect(
        getMainPassBaseTexName(refs.canvasStandIn).includes("standin_s0_linen"),
        "Canvas reset to bare linen"
      ).toBe(true);
      expect(refs.sculpture3DRoot.isEnabledInHierarchy, "3D sculpture restored").toBe(true);
      expect(refs.sunArcRoot.isEnabledInHierarchy, "Sun Orb restored").toBe(true);
      expect(refs.setupControlsHost.isEnabledInHierarchy, "Start Painting button restored").toBe(
        true
      );
    } finally {
      refs.easelRoot.getTransform().setWorldPosition(baselineEaselWorldPos);
    }
  }
}
