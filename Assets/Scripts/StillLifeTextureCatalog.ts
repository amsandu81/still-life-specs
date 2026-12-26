import { FORM_ORDER, FormId, LatchedStage, SUN_STOP_ORDER, SunStopId } from "./Core/StillLifeLogic";

/**
 * Typed registry holding all 56 vector-projected PNG textures generated via ConvertSvgToTexture
 * across 3 forms (Mug, Apple, Vase) and 4 symmetric sun stops (Far-Left, Upper-Left, Upper-Right, Far-Right).
 * Wired explicitly in Scene.scene via VirtualScene so every texture is statically bundled.
 */
@component
export class StillLifeTextureCatalog extends BaseScriptComponent {
  @input
  @allowUndefined
  guideCornerTicks: Texture;

  @input
  @allowUndefined
  guideS1Mug: Texture;
  @input
  @allowUndefined
  guideS1Apple: Texture;
  @input
  @allowUndefined
  guideS1Vase: Texture;

  // Step 2 Shadow AR Guides (3 forms x 4 symmetric sun stops = 12)
  @input
  @allowUndefined
  guideS2MugFarLeft: Texture;
  @input
  @allowUndefined
  guideS2MugUpperLeft: Texture;
  @input
  @allowUndefined
  guideS2MugUpperRight: Texture;
  @input
  @allowUndefined
  guideS2MugFarRight: Texture;

  @input
  @allowUndefined
  guideS2AppleFarLeft: Texture;
  @input
  @allowUndefined
  guideS2AppleUpperLeft: Texture;
  @input
  @allowUndefined
  guideS2AppleUpperRight: Texture;
  @input
  @allowUndefined
  guideS2AppleFarRight: Texture;

  @input
  @allowUndefined
  guideS2VaseFarLeft: Texture;
  @input
  @allowUndefined
  guideS2VaseUpperLeft: Texture;
  @input
  @allowUndefined
  guideS2VaseUpperRight: Texture;
  @input
  @allowUndefined
  guideS2VaseFarRight: Texture;

  // Step 3 Light AR Guides (3 forms x 4 symmetric sun stops = 12)
  @input
  @allowUndefined
  guideS3MugFarLeft: Texture;
  @input
  @allowUndefined
  guideS3MugUpperLeft: Texture;
  @input
  @allowUndefined
  guideS3MugUpperRight: Texture;
  @input
  @allowUndefined
  guideS3MugFarRight: Texture;

  @input
  @allowUndefined
  guideS3AppleFarLeft: Texture;
  @input
  @allowUndefined
  guideS3AppleUpperLeft: Texture;
  @input
  @allowUndefined
  guideS3AppleUpperRight: Texture;
  @input
  @allowUndefined
  guideS3AppleFarRight: Texture;

  @input
  @allowUndefined
  guideS3VaseFarLeft: Texture;
  @input
  @allowUndefined
  guideS3VaseUpperLeft: Texture;
  @input
  @allowUndefined
  guideS3VaseUpperRight: Texture;
  @input
  @allowUndefined
  guideS3VaseFarRight: Texture;

  // Stand-In Canvas Opaque Gouache Stages (1 bare linen + 3 Stage 1 + 12 Stage 2 + 12 Stage 3 = 28)
  @input
  @allowUndefined
  standinS0Linen: Texture;

  @input
  @allowUndefined
  standinS1Mug: Texture;
  @input
  @allowUndefined
  standinS1Apple: Texture;
  @input
  @allowUndefined
  standinS1Vase: Texture;

  @input
  @allowUndefined
  standinS2MugFarLeft: Texture;
  @input
  @allowUndefined
  standinS2MugUpperLeft: Texture;
  @input
  @allowUndefined
  standinS2MugUpperRight: Texture;
  @input
  @allowUndefined
  standinS2MugFarRight: Texture;

  @input
  @allowUndefined
  standinS2AppleFarLeft: Texture;
  @input
  @allowUndefined
  standinS2AppleUpperLeft: Texture;
  @input
  @allowUndefined
  standinS2AppleUpperRight: Texture;
  @input
  @allowUndefined
  standinS2AppleFarRight: Texture;

  @input
  @allowUndefined
  standinS2VaseFarLeft: Texture;
  @input
  @allowUndefined
  standinS2VaseUpperLeft: Texture;
  @input
  @allowUndefined
  standinS2VaseUpperRight: Texture;
  @input
  @allowUndefined
  standinS2VaseFarRight: Texture;

  @input
  @allowUndefined
  standinS3MugFarLeft: Texture;
  @input
  @allowUndefined
  standinS3MugUpperLeft: Texture;
  @input
  @allowUndefined
  standinS3MugUpperRight: Texture;
  @input
  @allowUndefined
  standinS3MugFarRight: Texture;

  @input
  @allowUndefined
  standinS3AppleFarLeft: Texture;
  @input
  @allowUndefined
  standinS3AppleUpperLeft: Texture;
  @input
  @allowUndefined
  standinS3AppleUpperRight: Texture;
  @input
  @allowUndefined
  standinS3AppleFarRight: Texture;

  @input
  @allowUndefined
  standinS3VaseFarLeft: Texture;
  @input
  @allowUndefined
  standinS3VaseUpperLeft: Texture;
  @input
  @allowUndefined
  standinS3VaseUpperRight: Texture;
  @input
  @allowUndefined
  standinS3VaseFarRight: Texture;

  public onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => {
      this.verifyCatalogIntegrity();
    });
  }

  public getCornerTicksTexture(): Texture | null {
    return this.guideCornerTicks ?? null;
  }

  public getGuideTexture(form: FormId, sun: SunStopId, step: 1 | 2 | 3): Texture | null {
    if (step === 1) {
      if (form === "mug") return this.guideS1Mug ?? null;
      if (form === "apple") return this.guideS1Apple ?? null;
      return this.guideS1Vase ?? null;
    }

    if (step === 2) {
      if (form === "mug") {
        if (sun === "far-left") return this.guideS2MugFarLeft ?? null;
        if (sun === "upper-left") return this.guideS2MugUpperLeft ?? null;
        if (sun === "upper-right") return this.guideS2MugUpperRight ?? null;
        return this.guideS2MugFarRight ?? null;
      }
      if (form === "apple") {
        if (sun === "far-left") return this.guideS2AppleFarLeft ?? null;
        if (sun === "upper-left") return this.guideS2AppleUpperLeft ?? null;
        if (sun === "upper-right") return this.guideS2AppleUpperRight ?? null;
        return this.guideS2AppleFarRight ?? null;
      }
      if (sun === "far-left") return this.guideS2VaseFarLeft ?? null;
      if (sun === "upper-left") return this.guideS2VaseUpperLeft ?? null;
      if (sun === "upper-right") return this.guideS2VaseUpperRight ?? null;
      return this.guideS2VaseFarRight ?? null;
    }

    if (form === "mug") {
      if (sun === "far-left") return this.guideS3MugFarLeft ?? null;
      if (sun === "upper-left") return this.guideS3MugUpperLeft ?? null;
      if (sun === "upper-right") return this.guideS3MugUpperRight ?? null;
      return this.guideS3MugFarRight ?? null;
    }
    if (form === "apple") {
      if (sun === "far-left") return this.guideS3AppleFarLeft ?? null;
      if (sun === "upper-left") return this.guideS3AppleUpperLeft ?? null;
      if (sun === "upper-right") return this.guideS3AppleUpperRight ?? null;
      return this.guideS3AppleFarRight ?? null;
    }
    if (sun === "far-left") return this.guideS3VaseFarLeft ?? null;
    if (sun === "upper-left") return this.guideS3VaseUpperLeft ?? null;
    if (sun === "upper-right") return this.guideS3VaseUpperRight ?? null;
    return this.guideS3VaseFarRight ?? null;
  }

  public getStandInTexture(form: FormId, sun: SunStopId, stage: LatchedStage): Texture | null {
    if (stage === 0) {
      return this.standinS0Linen ?? null;
    }

    if (stage === 1) {
      if (form === "mug") return this.standinS1Mug ?? null;
      if (form === "apple") return this.standinS1Apple ?? null;
      return this.standinS1Vase ?? null;
    }

    if (stage === 2) {
      if (form === "mug") {
        if (sun === "far-left") return this.standinS2MugFarLeft ?? null;
        if (sun === "upper-left") return this.standinS2MugUpperLeft ?? null;
        if (sun === "upper-right") return this.standinS2MugUpperRight ?? null;
        return this.standinS2MugFarRight ?? null;
      }
      if (form === "apple") {
        if (sun === "far-left") return this.standinS2AppleFarLeft ?? null;
        if (sun === "upper-left") return this.standinS2AppleUpperLeft ?? null;
        if (sun === "upper-right") return this.standinS2AppleUpperRight ?? null;
        return this.standinS2AppleFarRight ?? null;
      }
      if (sun === "far-left") return this.standinS2VaseFarLeft ?? null;
      if (sun === "upper-left") return this.standinS2VaseUpperLeft ?? null;
      if (sun === "upper-right") return this.standinS2VaseUpperRight ?? null;
      return this.standinS2VaseFarRight ?? null;
    }

    if (form === "mug") {
      if (sun === "far-left") return this.standinS3MugFarLeft ?? null;
      if (sun === "upper-left") return this.standinS3MugUpperLeft ?? null;
      if (sun === "upper-right") return this.standinS3MugUpperRight ?? null;
      return this.standinS3MugFarRight ?? null;
    }
    if (form === "apple") {
      if (sun === "far-left") return this.standinS3AppleFarLeft ?? null;
      if (sun === "upper-left") return this.standinS3AppleUpperLeft ?? null;
      if (sun === "upper-right") return this.standinS3AppleUpperRight ?? null;
      return this.standinS3AppleFarRight ?? null;
    }
    if (sun === "far-left") return this.standinS3VaseFarLeft ?? null;
    if (sun === "upper-left") return this.standinS3VaseUpperLeft ?? null;
    if (sun === "upper-right") return this.standinS3VaseUpperRight ?? null;
    return this.standinS3VaseFarRight ?? null;
  }

  public verifyCatalogIntegrity(): { ok: boolean; errors: string[] } {
    const errors: string[] = [];

    const check = (tex: Texture | null, expectedToken: string, label: string): void => {
      if (!tex) {
        errors.push(`Missing texture for ${label} (expected "${expectedToken}")`);
        return;
      }
      if (!tex.name.includes(expectedToken)) {
        errors.push(`Mismatched texture on ${label}: got "${tex.name}", expected "${expectedToken}"`);
      }
    };

    check(this.getCornerTicksTexture(), "guide_corner_ticks", "guideCornerTicks");
    check(this.getStandInTexture("mug", "upper-left", 0), "standin_s0_linen", "standinS0Linen");

    for (const form of FORM_ORDER) {
      check(this.getGuideTexture(form, "upper-left", 1), `guide_s1_${form}`, `guideS1(${form})`);
      check(
        this.getStandInTexture(form, "upper-left", 1),
        `standin_s1_${form}`,
        `standinS1(${form})`
      );
      for (const sun of SUN_STOP_ORDER) {
        check(
          this.getGuideTexture(form, sun, 2),
          `guide_s2_${form}_${sun}`,
          `guideS2(${form},${sun})`
        );
        check(
          this.getGuideTexture(form, sun, 3),
          `guide_s3_${form}_${sun}`,
          `guideS3(${form},${sun})`
        );
        check(
          this.getStandInTexture(form, sun, 2),
          `standin_s2_${form}_${sun}`,
          `standinS2(${form},${sun})`
        );
        check(
          this.getStandInTexture(form, sun, 3),
          `standin_s3_${form}_${sun}`,
          `standinS3(${form},${sun})`
        );
      }
    }

    if (errors.length > 0) {
      console.error(
        `[StillLifeTextureCatalog] Integrity check found ${errors.length} issue(s): ${errors.slice(0, 4).join("; ")}`
      );
    }
    return { ok: errors.length === 0, errors };
  }
}
