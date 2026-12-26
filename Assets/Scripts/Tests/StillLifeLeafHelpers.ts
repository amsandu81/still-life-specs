import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable";
import WorldCameraFinderProvider from "InteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider";
import { findInteractableByName, isEnabled } from "Leaf.lspkg/Interactors/InteractableUtils";
import { findSceneObjectByName, waitUntil } from "Leaf.lspkg/Utils/common/Utils";
import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button";
import { FORM_ORDER as CORE_FORM_ORDER, FormId, SUN_STOP_ORDER, SunStopId } from "../Core/StillLifeLogic";
import { StillLifeMain } from "../StillLifeMain";
import { StillLifeTextureCatalog } from "../StillLifeTextureCatalog";
import { StillLifeUIManager } from "../StillLifeUIManager";

export const STEP_TIMEOUT_MS = 5000;
export const FORM_ORDER: readonly FormId[] = CORE_FORM_ORDER;
export const SUN_ORDER: readonly SunStopId[] = SUN_STOP_ORDER;

export interface StillLifeSceneRefs {
  easelRoot: SceneObject;
  main: StillLifeMain;
  ui: StillLifeUIManager;
  catalog: StillLifeTextureCatalog;
  tabletopBoard: SceneObject;
  paletteProp: SceneObject;
  paintbrushProp: SceneObject;
  canvasStandIn: SceneObject;
  canvasCornerTicks: SceneObject;
  canvasArGuideOverlay: SceneObject;
  sculpture3DRoot: SceneObject;
  sunArcRoot: SceneObject;
  sunOrbTarget: SceneObject;
  sunMarkerFarLeft: SceneObject;
  sunMarkerUpperLeft: SceneObject;
  sunMarkerUpperRight: SceneObject;
  sunMarkerFarRight: SceneObject;
  lightBuddy3D: SceneObject;
  setupControlsHost: SceneObject;
  wizardControlsHost: SceneObject;
  stepHeaderStrip: SceneObject;
  baseColorDot: SceneObject;
}

export function requireObject(name: string): SceneObject {
  const found = findSceneObjectByName(name);
  if (!found) {
    throw new Error(`Required SceneObject "${name}" was not found in scene.`);
  }
  return found;
}

export async function waitForSetupReady(): Promise<StillLifeSceneRefs> {
  let refs: StillLifeSceneRefs | undefined;
  await waitUntil(
    () => {
      const easelRoot = findSceneObjectByName("EaselRoot");
      if (!easelRoot || !easelRoot.isEnabledInHierarchy) return false;
      const main = easelRoot.getComponent(StillLifeMain.getTypeName()) as StillLifeMain | null;
      const ui = easelRoot.getComponent(StillLifeUIManager.getTypeName()) as StillLifeUIManager | null;
      const catalog = easelRoot.getComponent(
        StillLifeTextureCatalog.getTypeName()
      ) as StillLifeTextureCatalog | null;
      const setupHost = findSceneObjectByName("SetupControlsHost");
      const wizardHost = findSceneObjectByName("WizardControlsHost");
      const startBtnObj = findSceneObjectByName("StartPaintingButton");
      const startBtn = startBtnObj
        ? (startBtnObj.getComponent(Button.getTypeName()) as Button | null)
        : null;
      if (
        !main ||
        !ui ||
        !catalog ||
        !setupHost ||
        !wizardHost ||
        !startBtn ||
        !startBtn.initialized ||
        !setupHost.isEnabledInHierarchy ||
        wizardHost.enabled
      ) {
        return false;
      }
      refs = {
        easelRoot,
        main,
        ui,
        catalog,
        tabletopBoard: requireObject("TabletopBoard"),
        paletteProp: requireObject("PaletteProp"),
        paintbrushProp: requireObject("PaintbrushProp"),
        canvasStandIn: requireObject("CanvasStandIn"),
        canvasCornerTicks: requireObject("CanvasCornerTicks"),
        canvasArGuideOverlay: requireObject("CanvasARGuideOverlay"),
        sculpture3DRoot: requireObject("Sculpture3DRoot"),
        sunArcRoot: requireObject("SunArcRoot"),
        sunOrbTarget: requireObject("SunOrbTarget"),
        sunMarkerFarLeft: requireObject("SunMarkerFarLeft"),
        sunMarkerUpperLeft: requireObject("SunMarkerUpperLeft"),
        sunMarkerUpperRight: requireObject("SunMarkerUpperRight"),
        sunMarkerFarRight: requireObject("SunMarkerFarRight"),
        lightBuddy3D: requireObject("LightBuddy3D"),
        setupControlsHost: setupHost,
        wizardControlsHost: wizardHost,
        stepHeaderStrip: requireObject("StepHeaderStrip"),
        baseColorDot: requireObject("BaseColorDot"),
      };
      return main.getState().phase === "setup";
    },
    STEP_TIMEOUT_MS,
    () => "EaselRoot and UIKit Setup controls settled on Frame 1"
  );
  return refs!;
}

export async function waitForNamedInteractable(name: string): Promise<Interactable> {
  let target: Interactable | undefined;
  await waitUntil(
    () => {
      const candidate = findInteractableByName(name, undefined, true);
      if (!candidate || candidate.colliders.length === 0) return false;
      target = candidate;
      return true;
    },
    STEP_TIMEOUT_MS,
    () => `Enabled Interactable "${name}" with collider`
  );
  return target!;
}

export async function waitForButtonInteractable(buttonObjectName: string): Promise<Interactable> {
  let target: Interactable | undefined;
  await waitUntil(
    () => {
      const obj = findSceneObjectByName(buttonObjectName);
      if (!obj || !obj.isEnabledInHierarchy) return false;
      const button = obj.getComponent(Button.getTypeName()) as Button | null;
      if (!button || !button.initialized || !button.interactable) return false;
      if (button.interactable.colliders.length === 0 || !isEnabled(button.interactable)) {
        return false;
      }
      target = button.interactable;
      return true;
    },
    STEP_TIMEOUT_MS,
    () => `UIKit Button "${buttonObjectName}" interactable ready`
  );
  return target!;
}

export function getMainPassBaseTexName(obj: SceneObject): string {
  const rmv = obj.getComponent("Component.RenderMeshVisual") as RenderMeshVisual | null;
  const tex = rmv?.mainMaterial?.mainPass?.baseTex;
  return tex ? tex.name : "";
}

export async function assertSingleLineControlText(
  ui: StillLifeUIManager,
  slot: "start" | "header" | "back" | "next",
  expectedText: string,
  maxAllowedWidthCm: number
): Promise<void> {
  let lastReason = "unverified";
  await waitUntil(
    () => {
      const check = ui.verifyControlVisualText(slot, expectedText, maxAllowedWidthCm);
      lastReason = check.reason;
      return check.ok;
    },
    1500,
    () => `Single-line visual text check for ${slot} ("${expectedText}"): ${lastReason}`
  );
}

export function setEaselAtCameraDistance(
  easelRoot: SceneObject,
  baselinePos: vec3,
  targetDistanceCm: number
): void {
  const cameraPos = WorldCameraFinderProvider.getInstance()
    .getComponent()
    .getTransform()
    .getWorldPosition();
  const rayFromCamera = baselinePos.sub(cameraPos).normalize();
  easelRoot.getTransform().setWorldPosition(cameraPos.add(rayFromCamera.uniformScale(targetDistanceCm)));
}
