import WorldCameraFinderProvider from "InteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider";
import { IKBodyInteractor } from "Leaf.lspkg/Interactors/interactor/ik/IKBodyInteractor";
import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario";
import { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig";
import { expect } from "Leaf.lspkg/Utils/common/Expect";
import { waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import { SUN_STOP_CONFIGS } from "../Core/StillLifeLogic";
import {
  FORM_ORDER,
  SUN_ORDER,
  assertSingleLineControlText,
  requireObject,
  waitForNamedInteractable,
  waitForSetupReady,
} from "./StillLifeLeafHelpers";

/**
 * Done Criterion 1:
 * Setup visibility inside SPECS FOV without clipping (including wooden tabletop board, resting
 * palette, paintbrush, 3D Mug, 4-marker Sun Arc, and "Start Painting"), 3D form cycling
 * (Mug -> Apple -> Vase -> Mug), direct unoccupied Sun Marker pinch jump, and sequential
 * 4-stop Sun Orb cycling driven through the inverse-kinematics body/hand solver.
 */
@component
export class C1SetupFormsAndSunScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const refs = await waitForSetupReady();
    const cameraProvider = WorldCameraFinderProvider.getInstance();

    expect(refs.easelRoot.isEnabledInHierarchy, "EaselRoot enabled").toBe(true);
    expect(refs.tabletopBoard.isEnabledInHierarchy, "TabletopBoard enabled").toBe(true);
    expect(refs.paletteProp.isEnabledInHierarchy, "PaletteProp enabled").toBe(true);
    expect(refs.paintbrushProp.isEnabledInHierarchy, "PaintbrushProp enabled").toBe(true);
    expect(refs.canvasStandIn.isEnabledInHierarchy, "CanvasStandIn enabled").toBe(true);
    expect(refs.sculpture3DRoot.isEnabledInHierarchy, "Sculpture3DRoot enabled").toBe(true);
    expect(refs.sunArcRoot.isEnabledInHierarchy, "SunArcRoot enabled").toBe(true);
    expect(refs.lightBuddy3D.enabled, "LightBuddy3D hidden on Setup").toBe(false);

    const catalogCheck = refs.catalog.verifyCatalogIntegrity();
    expect(catalogCheck.ok, `All 56 catalog textures wired (${catalogCheck.errors.join("; ")})`).toBe(
      true
    );
    await assertSingleLineControlText(refs.ui, "start", "Start Painting", 15.2);

    const startButtonObj = requireObject("StartPaintingButton");
    expect(
      cameraProvider.inFoV(refs.canvasStandIn.getTransform().getWorldPosition()),
      "Canvas center in FOV"
    ).toBe(true);
    expect(
      cameraProvider.inFoV(refs.sunOrbTarget.getTransform().getWorldPosition()),
      "SunOrbTarget in FOV"
    ).toBe(true);
    expect(
      cameraProvider.inFoV(refs.paletteProp.getTransform().getWorldPosition()),
      "Resting PaletteProp in FOV"
    ).toBe(true);
    expect(
      cameraProvider.inFoV(refs.paintbrushProp.getTransform().getWorldPosition()),
      "Resting PaintbrushProp in FOV"
    ).toBe(true);
    expect(
      cameraProvider.inFoV(startButtonObj.getTransform().getWorldPosition()),
      "StartPaintingButton in FOV"
    ).toBe(true);

    const ikBody = new IKBodyInteractor();
    await ikBody.ready;

    // 1. Cycle all 3 forms via IK pinch
    const sculptureTarget = await waitForNamedInteractable("Sculpture3DRoot");
    for (let step = 0; step < FORM_ORDER.length; step++) {
      const beforeForm = refs.main.getState().form;
      const expectedForm = FORM_ORDER[(FORM_ORDER.indexOf(beforeForm) + 1) % FORM_ORDER.length];
      await ikBody.trigger(sculptureTarget, "right");
      expect(refs.main.getState().form, `Form step ${step + 1}`).toBe(expectedForm);
    }

    // 2. Direct jump by pinching an unoccupied Sun Marker (SunMarkerFarRight from default upper-left)
    expect(refs.main.getState().sun, "Default launch sun stop").toBe("upper-left");
    const farRightMarker = await waitForNamedInteractable("SunMarkerFarRight");
    await ikBody.trigger(farRightMarker, "right");
    expect(refs.main.getState().sun, "Direct marker pinch jumped to far-right").toBe("far-right");

    const farRightPos = SUN_STOP_CONFIGS["far-right"].orbLocalPosCm;
    await waitUntil(
      () => {
        const p = refs.sunOrbTarget.getTransform().getLocalPosition();
        return Math.abs(p.x - farRightPos.x) < 0.15 && Math.abs(p.y - farRightPos.y) < 0.15;
      },
      1200,
      () => "SunOrbTarget glide to far-right marker"
    );

    // 3. Sequential 4-stop cycling by pinching SunOrbTarget itself (zero TargetOverlap!)
    const sunTarget = await waitForNamedInteractable("SunOrbTarget");
    for (let step = 0; step < SUN_ORDER.length; step++) {
      const beforeSun = refs.main.getState().sun;
      const expectedSun = SUN_ORDER[(SUN_ORDER.indexOf(beforeSun) + 1) % SUN_ORDER.length];
      const expectedOrbPos = SUN_STOP_CONFIGS[expectedSun].orbLocalPosCm;
      await ikBody.trigger(sunTarget, "right");
      expect(refs.main.getState().sun, `Sun cycle step ${step + 1}`).toBe(expectedSun);

      await waitUntil(
        () => {
          const p = refs.sunOrbTarget.getTransform().getLocalPosition();
          return (
            Math.abs(p.x - expectedOrbPos.x) < 0.15 &&
            Math.abs(p.y - expectedOrbPos.y) < 0.15
          );
        },
        1200,
        () => `SunOrbTarget glide to ${expectedSun}`
      );
    }
  }
}
