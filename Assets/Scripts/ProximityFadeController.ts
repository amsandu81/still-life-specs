import { euclideanDistance3D } from "./Core/StillLifeLogic";

/**
 * Measures real-time 3D Euclidean distance (cm) from the user's head/camera
 * to the center of the 24 x 18 cm canvas so hands-free lean-in auto-fade
 * and monotonic painting latch respond smoothly during WASD or 6DoF movement.
 */
@component
export class ProximityFadeController extends BaseScriptComponent {
  @input
  @allowUndefined
  cameraObject: SceneObject;

  @input
  @allowUndefined
  canvasCenterObject: SceneObject;

  private distanceOverrideCm: number | null = null;
  private lastMeasuredDistanceCm: number = 88.24;
  private listeners: Array<(distanceCm: number) => void> = [];

  public onAwake(): void {
    if (!this.cameraObject) {
      console.warn("[ProximityFadeController] cameraObject input is missing.");
    }
    if (!this.canvasCenterObject) {
      console.warn("[ProximityFadeController] canvasCenterObject input is missing.");
    }

    this.createEvent("UpdateEvent").bind(() => {
      const d = this.sampleDistanceCm();
      this.lastMeasuredDistanceCm = d;
      for (const listener of this.listeners) {
        listener(d);
      }
    });
  }

  public onDistanceSample(callback: (distanceCm: number) => void): void {
    this.listeners.push(callback);
  }

  public setSimulatedDistanceOverride(distanceCm: number | null): void {
    this.distanceOverrideCm = distanceCm;
  }

  public getCurrentDistanceCm(): number {
    return this.sampleDistanceCm();
  }

  private sampleDistanceCm(): number {
    if (this.distanceOverrideCm !== null && Number.isFinite(this.distanceOverrideCm)) {
      return this.distanceOverrideCm;
    }
    if (!this.cameraObject || !this.canvasCenterObject) {
      return this.lastMeasuredDistanceCm;
    }
    const camPos = this.cameraObject.getTransform().getWorldPosition();
    const canvasPos = this.canvasCenterObject.getTransform().getWorldPosition();
    return euclideanDistance3D(
      { x: camPos.x, y: camPos.y, z: camPos.z },
      { x: canvasPos.x, y: canvasPos.y, z: canvasPos.z }
    );
  }
}
