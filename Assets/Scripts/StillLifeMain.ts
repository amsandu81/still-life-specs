import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable";
import {
  DistanceFadeOutput,
  LatchedStage,
  PainterStepState,
  SUN_STOP_CONFIGS,
  SUN_STOP_ORDER,
  StillLifeState,
  SunStopId,
  Vec3,
  advanceFlatten,
  advancePainterStepState,
  clamp01,
  computeFlattenKinematics,
  createInitialPainterStepState,
  createInitialState,
  cycleForm,
  cycleSun,
  enterPainterPhase,
  evaluateDistanceAndLatch,
  evaluatePainterPose,
  getPhaseStep,
  pressBack,
  pressNext,
  selectSun,
  startPainting,
} from "./Core/StillLifeLogic";
import { ProceduralFormsBuilder } from "./ProceduralFormsBuilder";
import { ProximityFadeController } from "./ProximityFadeController";
import { StillLifeTextureCatalog } from "./StillLifeTextureCatalog";
import { StillLifeUIManager } from "./StillLifeUIManager";

const SUN_GLIDE_DURATION_SEC = 0.24;
const DEG_TO_RAD = Math.PI / 180;

/**
 * Main scene orchestrator for Still Life on EaselRoot.
 * Coordinates 3D form & 4-stop symmetric sun selection (direct marker pinch + SunOrb cycling),
 * the 350 ms flatten transition, 3-step projected AR canvas guides, hands-free Euclidean
 * distance auto-fade, continuous pause/resume painter stand-in choreography, and studio foley.
 */
@component
export class StillLifeMain extends BaseScriptComponent {
  @input
  @allowUndefined
  formsBuilder: ProceduralFormsBuilder;

  @input
  @allowUndefined
  proximityController: ProximityFadeController;

  @input
  @allowUndefined
  uiManager: StillLifeUIManager;

  @input
  @allowUndefined
  textureCatalog: StillLifeTextureCatalog;

  @input
  @allowUndefined
  sculpture3DRoot: SceneObject;

  @input
  @allowUndefined
  sunArcRoot: SceneObject;

  @input
  @allowUndefined
  sunOrbTarget: SceneObject;

  @input
  @allowUndefined
  sunMarkerFarLeftTarget: SceneObject;

  @input
  @allowUndefined
  sunMarkerUpperLeftTarget: SceneObject;

  @input
  @allowUndefined
  sunMarkerUpperRightTarget: SceneObject;

  @input
  @allowUndefined
  sunMarkerFarRightTarget: SceneObject;

  @input
  @allowUndefined
  palettePropObj: SceneObject;

  @input
  @allowUndefined
  paintbrushPropObj: SceneObject;

  @input
  @allowUndefined
  lightBuddy3D: SceneObject;

  @input
  @allowUndefined
  canvasStandInObj: SceneObject;

  @input
  @allowUndefined
  canvasStandInCrossfadeObj: SceneObject;

  @input
  @allowUndefined
  canvasCornerTicksObj: SceneObject;

  @input
  @allowUndefined
  canvasArGuideOverlayObj: SceneObject;

  @input
  @allowUndefined
  woodTickAudio: AudioComponent;

  @input
  @allowUndefined
  linenSettleAudio: AudioComponent;

  private state: StillLifeState = createInitialState();
  private painterState: PainterStepState = createInitialPainterStepState();
  private lastFadeOutput: DistanceFadeOutput = {
    distanceCm: 88.24,
    innerGuideOpacity: 0,
    cornerTicksOpacity: 0,
    miniatureAndHeaderOpacity: 0,
    latchedStage: 0,
    didAdvanceLatch: false,
  };

  private standInRmv: RenderMeshVisual | null = null;
  private standInMat: Material | null = null;
  private standInCrossfadeRmv: RenderMeshVisual | null = null;
  private standInCrossfadeMat: Material | null = null;
  private cornerTicksRmv: RenderMeshVisual | null = null;
  private cornerTicksMat: Material | null = null;
  private arGuideRmv: RenderMeshVisual | null = null;
  private arGuideMat: Material | null = null;

  private sunMarkerHovered: Record<SunStopId, boolean> = {
    "far-left": false,
    "upper-left": false,
    "upper-right": false,
    "far-right": false,
  };

  private sculptureHovered = false;

  // 240 ms SunOrb smooth glide state
  private orbGlideFrom: Vec3 = { ...SUN_STOP_CONFIGS["upper-left"].orbLocalPosCm };
  private orbGlideTo: Vec3 = { ...SUN_STOP_CONFIGS["upper-left"].orbLocalPosCm };
  private orbGlideElapsedSec = SUN_GLIDE_DURATION_SEC;

  // Committed base stage on CanvasStandIn (0..3); active step progressively overlays via Crossfade
  private displayedBaseStage: LatchedStage = 0;

  public onAwake(): void {
    this.validateInputs();
    this.configureInteractiveColliders();
    this.cacheVisualMaterials();

    this.createEvent("OnStartEvent").bind(() => {
      this.bindInteractionsAndStart();
    });

    this.createEvent("UpdateEvent").bind((ev) => {
      this.onFrameUpdate(ev.getDeltaTime());
    });
  }

  private getSunMarkerTargetsMap(): Record<SunStopId, SceneObject | undefined> {
    return {
      "far-left": this.sunMarkerFarLeftTarget,
      "upper-left": this.sunMarkerUpperLeftTarget,
      "upper-right": this.sunMarkerUpperRightTarget,
      "far-right": this.sunMarkerFarRightTarget,
    };
  }

  private validateInputs(): void {
    if (!this.formsBuilder) console.warn("[StillLifeMain] formsBuilder input is missing.");
    if (!this.proximityController) console.warn("[StillLifeMain] proximityController input is missing.");
    if (!this.uiManager) console.warn("[StillLifeMain] uiManager input is missing.");
    if (!this.textureCatalog) console.warn("[StillLifeMain] textureCatalog input is missing.");
    if (!this.sculpture3DRoot) console.warn("[StillLifeMain] sculpture3DRoot input is missing.");
    if (!this.sunOrbTarget) console.warn("[StillLifeMain] sunOrbTarget input is missing.");
  }

  private configureInteractiveColliders(): void {
    if (this.sculpture3DRoot) {
      let colliderHost: SceneObject | null = null;
      const count = this.sculpture3DRoot.getChildrenCount();
      for (let i = 0; i < count; i++) {
        const child = this.sculpture3DRoot.getChild(i);
        if (child.name === "SculptureCollider" || child.name === "SculptureMeshHost") {
          if (child.getComponent("Physics.ColliderComponent")) {
            colliderHost = child;
            break;
          }
        }
      }
      const col =
        (colliderHost?.getComponent("Physics.ColliderComponent") as ColliderComponent | null) ??
        (this.sculpture3DRoot.getComponent("Physics.ColliderComponent") as ColliderComponent | null);
      if (col) {
        col.fitVisual = false;
        const box = Shape.createBoxShape();
        box.size = new vec3(11.4, 11.2, 8.2);
        col.shape = box;
      }
    }

    // 4.4 x 4.4 x 3.2 cm SunOrb + marker boxes => >= 0.5 cm air gap across 4.9 cm spacing
    if (this.sunOrbTarget) {
      const sunCol = this.sunOrbTarget.getComponent(
        "Physics.ColliderComponent"
      ) as ColliderComponent | null;
      if (sunCol) {
        sunCol.fitVisual = false;
        const box = Shape.createBoxShape();
        box.size = new vec3(4.4, 4.4, 3.2);
        sunCol.shape = box;
      }
    }

    const markerTargets = this.getSunMarkerTargetsMap();
    for (const stop of SUN_STOP_ORDER) {
      const target = markerTargets[stop];
      if (!target) continue;
      const pos = SUN_STOP_CONFIGS[stop].orbLocalPosCm;
      target.getTransform().setLocalPosition(new vec3(pos.x, pos.y, pos.z));
      const col = target.getComponent("Physics.ColliderComponent") as ColliderComponent | null;
      if (col) {
        col.fitVisual = false;
        const box = Shape.createBoxShape();
        box.size = new vec3(4.4, 4.4, 3.2);
        col.shape = box;
      }
    }
  }

  private cacheVisualMaterials(): void {
    if (this.canvasStandInObj) {
      this.standInRmv = this.canvasStandInObj.getComponent(
        "Component.RenderMeshVisual"
      ) as RenderMeshVisual | null;
      if (this.standInRmv && this.standInRmv.mainMaterial) {
        this.standInMat = this.standInRmv.mainMaterial.clone();
        this.standInMat.mainPass.blendMode = BlendMode.Disabled;
        this.standInMat.mainPass.depthTest = true;
        this.standInMat.mainPass.depthWrite = true;
        this.standInRmv.mainMaterial = this.standInMat;
      }
    }

    if (this.canvasStandInCrossfadeObj) {
      this.standInCrossfadeRmv = this.canvasStandInCrossfadeObj.getComponent(
        "Component.RenderMeshVisual"
      ) as RenderMeshVisual | null;
      if (this.standInCrossfadeRmv && this.standInCrossfadeRmv.mainMaterial) {
        this.standInCrossfadeMat = this.standInCrossfadeRmv.mainMaterial.clone();
        this.standInCrossfadeMat.mainPass.blendMode = BlendMode.Normal;
        this.standInCrossfadeMat.mainPass.depthTest = true;
        this.standInCrossfadeMat.mainPass.depthWrite = false;
        this.standInCrossfadeRmv.mainMaterial = this.standInCrossfadeMat;
      }
      this.canvasStandInCrossfadeObj.enabled = false;
    }

    if (this.canvasCornerTicksObj) {
      this.cornerTicksRmv = this.canvasCornerTicksObj.getComponent(
        "Component.RenderMeshVisual"
      ) as RenderMeshVisual | null;
      if (this.cornerTicksRmv && this.cornerTicksRmv.mainMaterial) {
        this.cornerTicksMat = this.cornerTicksRmv.mainMaterial.clone();
        this.cornerTicksMat.mainPass.blendMode = BlendMode.Normal;
        this.cornerTicksMat.mainPass.depthTest = true;
        this.cornerTicksMat.mainPass.depthWrite = false;
        this.cornerTicksRmv.mainMaterial = this.cornerTicksMat;
      }
    }

    if (this.canvasArGuideOverlayObj) {
      this.arGuideRmv = this.canvasArGuideOverlayObj.getComponent(
        "Component.RenderMeshVisual"
      ) as RenderMeshVisual | null;
      if (this.arGuideRmv && this.arGuideRmv.mainMaterial) {
        this.arGuideMat = this.arGuideRmv.mainMaterial.clone();
        this.arGuideMat.mainPass.blendMode = BlendMode.Normal;
        this.arGuideMat.mainPass.depthTest = true;
        this.arGuideMat.mainPass.depthWrite = false;
        this.arGuideRmv.mainMaterial = this.arGuideMat;
      }
    }
  }

  private bindInteractionsAndStart(): void {
    this.formsBuilder?.ensureBuilt();

    if (this.sculpture3DRoot) {
      const sculptureInteractable = this.sculpture3DRoot.getComponent(
        Interactable.getTypeName()
      ) as Interactable | null;
      if (sculptureInteractable) {
        sculptureInteractable.onHoverEnter.add(() => {
          if (this.state.phase !== "setup") return;
          this.sculptureHovered = true;
          this.formsBuilder?.rebuildSculptureAndBuddy(this.state.form, this.state.sun, 1.0, 1.0, 0.07);
        });
        sculptureInteractable.onHoverExit.add(() => {
          this.sculptureHovered = false;
          if (this.state.phase !== "setup") return;
          this.formsBuilder?.rebuildSculptureAndBuddy(this.state.form, this.state.sun, 1.0, 1.0, 0.0);
        });
        sculptureInteractable.onTriggerEnd.add(() => {
          this.handleCycleForm();
        });
      }
    }

    if (this.sunOrbTarget) {
      const sunInteractable = this.sunOrbTarget.getComponent(
        Interactable.getTypeName()
      ) as Interactable | null;
      if (sunInteractable) {
        sunInteractable.onHoverEnter.add(() => {
          this.formsBuilder?.setSunOrbHovered(true);
        });
        sunInteractable.onHoverExit.add(() => {
          this.formsBuilder?.setSunOrbHovered(false);
        });
        sunInteractable.onTriggerEnd.add(() => {
          this.handleCycleSun();
        });
      }
    }

    const markerTargets = this.getSunMarkerTargetsMap();
    for (const stop of SUN_STOP_ORDER) {
      const markerObj = markerTargets[stop];
      if (!markerObj) continue;
      const markerInteractable = markerObj.getComponent(
        Interactable.getTypeName()
      ) as Interactable | null;
      if (markerInteractable) {
        markerInteractable.onHoverEnter.add(() => {
          this.sunMarkerHovered[stop] = true;
          this.syncSunMarkerCollidersAndVisuals();
        });
        markerInteractable.onHoverExit.add(() => {
          this.sunMarkerHovered[stop] = false;
          this.syncSunMarkerCollidersAndVisuals();
        });
        markerInteractable.onTriggerEnd.add(() => {
          this.handleSelectSun(stop);
        });
      }
    }

    if (this.uiManager) {
      this.uiManager.onStartPaintingPressed(() => this.handleStartPainting());
      this.uiManager.onBackPressed(() => this.handleBackPressed());
      this.uiManager.onNextPressed(() => this.handleNextPressed());
    }

    if (this.proximityController) {
      this.proximityController.onDistanceSample((distanceCm) => {
        this.applyDistanceSample(distanceCm);
      });
    }

    const initialOrbPos = SUN_STOP_CONFIGS[this.state.sun].orbLocalPosCm;
    this.orbGlideFrom = { ...initialOrbPos };
    this.orbGlideTo = { ...initialOrbPos };
    this.orbGlideElapsedSec = SUN_GLIDE_DURATION_SEC;
    if (this.sunOrbTarget) {
      this.sunOrbTarget
        .getTransform()
        .setLocalPosition(new vec3(initialOrbPos.x, initialOrbPos.y, initialOrbPos.z));
    }

    this.painterState = enterPainterPhase(this.state.phase, false);
    this.syncAllVisuals(true);
    this.applyPainterPoseAndCanvasProgress();
    console.log(
      `[StillLifeMain] Ready on Setup (form=${this.state.form}, sun=${this.state.sun}, d=${this.getCurrentDistanceCm().toFixed(1)}cm)`
    );
  }

  private syncSunMarkerCollidersAndVisuals(): void {
    const isSetup = this.state.phase === "setup";
    const markerTargets = this.getSunMarkerTargetsMap();

    for (const stop of SUN_STOP_ORDER) {
      const isOccupiedByOrb = this.state.sun === stop;
      const activeTarget = isSetup && !isOccupiedByOrb;
      if (!activeTarget) {
        this.sunMarkerHovered[stop] = false;
      }

      const markerObj = markerTargets[stop];
      if (markerObj) {
        markerObj.enabled = activeTarget;
      }
      this.formsBuilder?.setSunMarkerState(stop, activeTarget, this.sunMarkerHovered[stop]);
    }
  }

  public handleCycleForm(): void {
    if (this.state.phase !== "setup") return;
    this.state = cycleForm(this.state);
    this.painterState = createInitialPainterStepState();
    this.resetStandInImmediate(0);
    this.playWoodTick();
    this.syncAllVisuals(true);
    this.applyPainterPoseAndCanvasProgress();
    console.log(`[StillLifeMain] Form selected: ${this.state.form}`);
  }

  public handleCycleSun(): void {
    if (this.state.phase !== "setup") return;
    this.beginSunTransition(cycleSun(this.state));
  }

  public handleSelectSun(targetSun: SunStopId): void {
    if (this.state.phase !== "setup" || this.state.sun === targetSun) return;
    this.beginSunTransition(selectSun(this.state, targetSun));
  }

  private beginSunTransition(nextState: StillLifeState): void {
    if (this.sunOrbTarget) {
      const cur = this.sunOrbTarget.getTransform().getLocalPosition();
      this.orbGlideFrom = { x: cur.x, y: cur.y, z: cur.z };
    }
    this.state = nextState;
    this.orbGlideTo = { ...SUN_STOP_CONFIGS[this.state.sun].orbLocalPosCm };
    this.orbGlideElapsedSec = 0;
    this.painterState = createInitialPainterStepState();
    this.resetStandInImmediate(0);
    this.playWoodTick();
    this.syncAllVisuals(true);
    this.applyPainterPoseAndCanvasProgress();
    console.log(`[StillLifeMain] Sun stop selected: ${this.state.sun}`);
  }

  public handleStartPainting(): void {
    if (this.state.phase !== "setup") return;
    this.sculptureHovered = false;
    this.state = startPainting(this.state);
    this.painterState = createInitialPainterStepState();
    this.playLinenSettle();
    this.syncAllVisuals(false);
    this.applyPainterPoseAndCanvasProgress();
    console.log("[StillLifeMain] Flatten transition started (350 ms)");
  }

  private commitAnyLatchedBaseStage(): void {
    if (this.state.latchedStage > this.displayedBaseStage) {
      this.displayedBaseStage = this.state.latchedStage;
      this.applyStandInBaseTexture(this.displayedBaseStage);
    }
    if (this.canvasStandInCrossfadeObj) {
      this.canvasStandInCrossfadeObj.enabled = false;
    }
  }

  public handleNextPressed(): void {
    const prevPhase = this.state.phase;
    if (
      prevPhase !== "step1" &&
      prevPhase !== "step2" &&
      prevPhase !== "step3" &&
      prevPhase !== "finished"
    ) {
      return;
    }
    this.commitAnyLatchedBaseStage();
    this.state = pressNext(this.state);
    if (this.state.phase === "setup") {
      this.resetStandInImmediate(0);
    }
    const nextStep = getPhaseStep(this.state.phase);
    this.painterState = enterPainterPhase(
      this.state.phase,
      nextStep > 0 && this.displayedBaseStage >= nextStep
    );
    this.playWoodTick();
    this.syncAllVisuals(this.state.phase === "setup");
    this.applyPainterPoseAndCanvasProgress();
    console.log(`[StillLifeMain] Phase advanced: ${prevPhase} -> ${this.state.phase}`);
  }

  public handleBackPressed(): void {
    const prevPhase = this.state.phase;
    if (
      prevPhase !== "step1" &&
      prevPhase !== "step2" &&
      prevPhase !== "step3" &&
      prevPhase !== "finished"
    ) {
      return;
    }
    this.commitAnyLatchedBaseStage();
    this.state = pressBack(this.state);
    const nextStep = getPhaseStep(this.state.phase);
    this.painterState = enterPainterPhase(
      this.state.phase,
      nextStep > 0 && this.displayedBaseStage >= nextStep
    );
    this.playWoodTick();
    this.syncAllVisuals(this.state.phase === "setup");
    this.applyPainterPoseAndCanvasProgress();
    console.log(`[StillLifeMain] Phase stepped back: ${prevPhase} -> ${this.state.phase}`);
  }

  private onFrameUpdate(dtSec: number): void {
    // 1. SunOrb 240 ms ease-out glide along static arc
    if (this.orbGlideElapsedSec < SUN_GLIDE_DURATION_SEC && this.sunOrbTarget) {
      this.orbGlideElapsedSec = Math.min(SUN_GLIDE_DURATION_SEC, this.orbGlideElapsedSec + dtSec);
      const t = clamp01(this.orbGlideElapsedSec / SUN_GLIDE_DURATION_SEC);
      const e = 1 - Math.pow(1 - t, 3);
      const x = this.orbGlideFrom.x + (this.orbGlideTo.x - this.orbGlideFrom.x) * e;
      const y = this.orbGlideFrom.y + (this.orbGlideTo.y - this.orbGlideFrom.y) * e;
      const z = this.orbGlideFrom.z + (this.orbGlideTo.z - this.orbGlideFrom.z) * e;
      this.sunOrbTarget.getTransform().setLocalPosition(new vec3(x, y, z));
    }

    // 2. 350 ms 3D-to-canvas press-flatten tween (zero white flash)
    if (this.state.phase === "flattening") {
      this.state = advanceFlatten(this.state, dtSec * 1000);
      if (this.state.phase === "step1") {
        this.painterState = enterPainterPhase("step1", this.displayedBaseStage >= 1);
        this.syncAllVisuals(false);
        console.log("[StillLifeMain] Flatten complete -> 1/3 - Outline & Base");
      } else {
        this.applyFlattenFrame();
      }
    }

    // 3. Continuous proximity-driven painter choreography & synchronized paint reveal
    const activeStep = getPhaseStep(this.state.phase);
    if (activeStep > 0) {
      this.painterState = advancePainterStepState(
        this.painterState,
        this.state.phase,
        this.getCurrentDistanceCm(),
        dtSec
      );
    }
    this.applyPainterPoseAndCanvasProgress();
  }

  private applyPainterPoseAndCanvasProgress(): void {
    const pose = evaluatePainterPose(this.state, this.painterState);

    if (this.palettePropObj) {
      const pt = this.palettePropObj.getTransform();
      pt.setLocalPosition(
        new vec3(pose.paletteLocalPosCm.x, pose.paletteLocalPosCm.y, pose.paletteLocalPosCm.z)
      );
      pt.setLocalRotation(
        quat.fromEulerAngles(
          pose.paletteLocalRotDeg.x * DEG_TO_RAD,
          pose.paletteLocalRotDeg.y * DEG_TO_RAD,
          pose.paletteLocalRotDeg.z * DEG_TO_RAD
        )
      );
    }

    if (this.paintbrushPropObj) {
      this.formsBuilder?.updatePaintbrushTipColor(pose.activeTipColorHex);
      const bt = this.paintbrushPropObj.getTransform();
      bt.setLocalPosition(
        new vec3(pose.brushTipLocalPosCm.x, pose.brushTipLocalPosCm.y, pose.brushTipLocalPosCm.z)
      );
      bt.setLocalRotation(
        quat.fromEulerAngles(
          pose.brushLocalRotDeg.x * DEG_TO_RAD,
          pose.brushLocalRotDeg.y * DEG_TO_RAD,
          pose.brushLocalRotDeg.z * DEG_TO_RAD
        )
      );
    }

    const activeStep = getPhaseStep(this.state.phase);
    if (activeStep > 0 && activeStep > this.displayedBaseStage) {
      const prog = this.painterState.stepProgress01;
      if (prog >= 1.0 - 1e-6) {
        this.displayedBaseStage = activeStep as LatchedStage;
        this.applyStandInBaseTexture(this.displayedBaseStage);
        if (this.canvasStandInCrossfadeObj) {
          this.canvasStandInCrossfadeObj.enabled = false;
        }
      } else if (prog > 0.002 && this.standInCrossfadeMat && this.canvasStandInCrossfadeObj) {
        const targetTex =
          this.textureCatalog?.getStandInTexture(
            this.state.form,
            this.state.sun,
            activeStep as LatchedStage
          ) ?? null;
        if (targetTex) {
          this.standInCrossfadeMat.mainPass.baseTex = targetTex;
          this.standInCrossfadeMat.mainPass.baseColor = new vec4(
            1.0,
            1.0,
            1.0,
            pose.visualCrossfadeAlpha
          );
          this.canvasStandInCrossfadeObj.enabled = true;
        }
      } else if (this.canvasStandInCrossfadeObj) {
        this.canvasStandInCrossfadeObj.enabled = false;
      }
    } else if (this.canvasStandInCrossfadeObj) {
      this.canvasStandInCrossfadeObj.enabled = false;
    }
  }

  private applyFlattenFrame(): void {
    const kin = computeFlattenKinematics(this.state.flattenProgress);
    if (this.sculpture3DRoot) {
      this.sculpture3DRoot.enabled = true;
      this.sculpture3DRoot
        .getTransform()
        .setLocalScale(new vec3(kin.scaleXY, kin.scaleXY, kin.scaleZ));
    }
    this.formsBuilder?.setSculptureOpacity(kin.sculptureAlpha);

    const step1Tex = this.textureCatalog?.getGuideTexture(this.state.form, this.state.sun, 1) ?? null;
    if (this.arGuideMat && step1Tex) {
      this.arGuideMat.mainPass.baseTex = step1Tex;
    }
    this.setScreenOverlayOpacity(
      this.canvasArGuideOverlayObj,
      this.arGuideMat,
      kin.step1ContourAlpha
    );

    const ticksTex = this.textureCatalog?.getCornerTicksTexture() ?? null;
    if (this.cornerTicksMat && ticksTex) {
      this.cornerTicksMat.mainPass.baseTex = ticksTex;
    }
    this.setScreenOverlayOpacity(
      this.canvasCornerTicksObj,
      this.cornerTicksMat,
      0.20 * kin.step1ContourAlpha
    );
  }

  private applyDistanceSample(distanceCm: number): void {
    const prevLatched = this.state.latchedStage;
    const res = evaluateDistanceAndLatch(this.state, distanceCm);
    this.state = res.nextState;
    this.lastFadeOutput = res.output;

    if (res.output.didAdvanceLatch && this.state.latchedStage > prevLatched) {
      // Ensure any earlier skipped base stages are committed so the active step crossfades over stage-1
      const priorStage = Math.max(0, this.state.latchedStage - 1) as LatchedStage;
      if (priorStage > this.displayedBaseStage) {
        this.displayedBaseStage = priorStage;
        this.applyStandInBaseTexture(this.displayedBaseStage);
      }
      console.log(
        `[StillLifeMain] Stand-in canvas latched stage ${this.state.latchedStage} at d=${distanceCm.toFixed(1)}cm`
      );
    }

    if (this.state.phase === "flattening") {
      return;
    }

    this.setScreenOverlayOpacity(
      this.canvasArGuideOverlayObj,
      this.arGuideMat,
      res.output.innerGuideOpacity
    );
    this.setScreenOverlayOpacity(
      this.canvasCornerTicksObj,
      this.cornerTicksMat,
      res.output.cornerTicksOpacity
    );

    const step = getPhaseStep(this.state.phase);
    if (this.lightBuddy3D) {
      this.lightBuddy3D.enabled = step > 0;
    }
    this.formsBuilder?.setLightBuddyOpacity(res.output.miniatureAndHeaderOpacity);
    this.uiManager?.setHeaderOpacity(step > 0 ? res.output.miniatureAndHeaderOpacity : 1.0);
  }

  private syncAllVisuals(rebuild3DMeshes: boolean): void {
    const isSetup = this.state.phase === "setup";
    const isFlattening = this.state.phase === "flattening";
    const step = getPhaseStep(this.state.phase);

    if (rebuild3DMeshes) {
      this.formsBuilder?.rebuildSculptureAndBuddy(
        this.state.form,
        this.state.sun,
        1.0,
        1.0,
        this.sculptureHovered && isSetup ? 0.07 : 0.0
      );
    } else {
      this.formsBuilder?.updatePaletteForm(this.state.form);
    }

    if (this.sculpture3DRoot) {
      this.sculpture3DRoot.enabled = isSetup || isFlattening;
      if (isSetup) {
        this.sculpture3DRoot.getTransform().setLocalScale(new vec3(1.0, 1.0, 1.0));
        this.formsBuilder?.setSculptureOpacity(1.0);
      }
    }

    if (this.sunArcRoot) {
      this.sunArcRoot.enabled = isSetup;
    }
    this.syncSunMarkerCollidersAndVisuals();

    if (this.lightBuddy3D) {
      this.lightBuddy3D.enabled = step > 0;
    }

    const ticksTex = this.textureCatalog?.getCornerTicksTexture() ?? null;
    if (this.cornerTicksMat && ticksTex) {
      this.cornerTicksMat.mainPass.baseTex = ticksTex;
    }

    if (step === 1 || step === 2 || step === 3) {
      const guideTex = this.textureCatalog?.getGuideTexture(this.state.form, this.state.sun, step) ?? null;
      if (this.arGuideMat && guideTex) {
        this.arGuideMat.mainPass.baseTex = guideTex;
      }
    }

    this.applyStandInBaseTexture(this.displayedBaseStage);
    this.uiManager?.applyState(this.state);

    if (isFlattening) {
      this.applyFlattenFrame();
    } else {
      this.applyDistanceSample(this.getCurrentDistanceCm());
    }
  }

  private applyStandInBaseTexture(stage: LatchedStage): void {
    const tex =
      this.textureCatalog?.getStandInTexture(this.state.form, this.state.sun, stage) ?? null;
    if (this.standInMat && tex) {
      this.standInMat.mainPass.baseTex = tex;
      this.standInMat.mainPass.baseColor = new vec4(1.0, 1.0, 1.0, 1.0);
    }
  }

  private resetStandInImmediate(stage: LatchedStage): void {
    this.displayedBaseStage = stage;
    if (this.canvasStandInCrossfadeObj) {
      this.canvasStandInCrossfadeObj.enabled = false;
    }
    this.applyStandInBaseTexture(stage);
  }

  private setScreenOverlayOpacity(
    host: SceneObject | undefined,
    mat: Material | null,
    opacity: number
  ): void {
    const op = clamp01(opacity);
    if (mat) {
      mat.mainPass.baseColor = new vec4(1.0, 1.0, 1.0, op);
    }
    if (host) {
      host.enabled = op > 0.002;
    }
  }

  private playWoodTick(): void {
    if (this.woodTickAudio && this.woodTickAudio.audioTrack) {
      this.woodTickAudio.play(1);
    }
  }

  private playLinenSettle(): void {
    if (this.linenSettleAudio && this.linenSettleAudio.audioTrack) {
      this.linenSettleAudio.play(1);
    }
  }

  // Public getters for deterministic LEAF verification
  public getState(): StillLifeState {
    return { ...this.state };
  }

  public getPainterState(): PainterStepState {
    return { ...this.painterState };
  }

  public getDisplayedBaseStage(): LatchedStage {
    return this.displayedBaseStage;
  }

  public getLastFadeOutput(): DistanceFadeOutput {
    return { ...this.lastFadeOutput };
  }

  public getCurrentDistanceCm(): number {
    return this.proximityController ? this.proximityController.getCurrentDistanceCm() : 88.24;
  }

  public getAppliedSculptureOpacity(): number {
    return this.formsBuilder ? this.formsBuilder.getAppliedSculptureOpacity() : 0;
  }

  public getAppliedLightBuddyOpacity(): number {
    return this.formsBuilder ? this.formsBuilder.getAppliedLightBuddyOpacity() : 0;
  }
}
