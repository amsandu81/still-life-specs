import { DefaultLeafInteractor } from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor";
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { DEFAULT_EVENT_TIMEOUT_MS, nextFrame, waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import {
  assertSingleLineControlText,
  getMainPassBaseTexName,
  waitForButtonInteractable,
  waitForNamedInteractable,
  waitForSetupReady,
} from "./StillLifeLeafHelpers";

/**
 * Done Criterion 3:
 * Clicking "Next: Shadow" displays "2/3 - Shadow" matched to the chosen shape and sun position,
 * and clicking "Next: Light" displays "3/3 - Light" warm-gold highlight marks.
 */
@component
export class C3ShadowAndLightGuidesScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const refs = await waitForSetupReady();
    const interactor = new DefaultLeafInteractor("C3Interactor");
    interactor.eventTimeoutMs = DEFAULT_EVENT_TIMEOUT_MS;

    const sculptureTarget = await waitForNamedInteractable("Sculpture3DRoot");
    await interactor.trigger(sculptureTarget);
    await interactor.trigger(sculptureTarget);
    expect(refs.main.getState().form, "Selected Vase").toBe("vase");

    const farLeftMarker = await waitForNamedInteractable("SunMarkerFarLeft");
    await interactor.trigger(farLeftMarker);
    expect(refs.main.getState().sun, "Selected Far-Left sun via marker").toBe("far-left");

    const startTarget = await waitForButtonInteractable("StartPaintingButton");
    await interactor.trigger(startTarget);
    await waitUntil(
      () => refs.main.getState().phase === "step1",
      2000,
      () => "Flatten into step1 for Vase + Far-Left"
    );
    expect(
      getMainPassBaseTexName(refs.canvasArGuideOverlay).includes("guide_s1_vase"),
      "Step 1 guide texture matches Vase"
    ).toBe(true);

    const nextTargetStep1 = await waitForButtonInteractable("NextActionButton");
    await interactor.trigger(nextTargetStep1);
    await nextFrame();

    expect(refs.main.getState().phase, "Advanced to step2").toBe("step2");
    await assertSingleLineControlText(refs.ui, "header", "2/3 - Shadow", 21.6);
    expect(refs.baseColorDot.enabled, "BaseColorDot hidden on Step 2").toBe(false);
    await assertSingleLineControlText(refs.ui, "next", "Next: Light", 13.5);
    expect(refs.canvasArGuideOverlay.isEnabledInHierarchy, "Step 2 shadow guide enabled").toBe(
      true
    );
    expect(
      getMainPassBaseTexName(refs.canvasArGuideOverlay).includes("guide_s2_vase_far-left"),
      "Step 2 cyan shadow guide matches Vase + Far-Left sun"
    ).toBe(true);

    const nextTargetStep2 = await waitForButtonInteractable("NextActionButton");
    await interactor.trigger(nextTargetStep2);
    await nextFrame();

    expect(refs.main.getState().phase, "Advanced to step3").toBe("step3");
    await assertSingleLineControlText(refs.ui, "header", "3/3 - Light", 21.6);
    await assertSingleLineControlText(refs.ui, "next", "Finish", 13.5);
    expect(refs.canvasArGuideOverlay.isEnabledInHierarchy, "Step 3 light guide enabled").toBe(true);
    expect(
      getMainPassBaseTexName(refs.canvasArGuideOverlay).includes("guide_s3_vase_far-left"),
      "Step 3 gold highlight guide matches Vase + Far-Left sun"
    ).toBe(true);
  }
}
