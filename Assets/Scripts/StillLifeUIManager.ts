import { Button } from "UIKit.lspkg/Scripts/Components/Button/Button";
import { ElementContent } from "UIKit.lspkg/Scripts/Components/Content/ElementContent";
import { FlexLayout } from "UIKit.lspkg/Scripts/Components/Layout2D/Flex/FlexLayout";
import {
  RoundedRectangle,
  RoundedRectBlendMode,
} from "UIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangle";
import { StillLifeState, UiViewSpec, clamp01, getUiViewSpec } from "./Core/StillLifeLogic";

const TEXT_SRGB_OFFWHITE = new vec4(245 / 255, 247 / 255, 250 / 255, 1.0); // #F5F7FA

/**
 * Manages the scene-authored UIKit 4.0 ("System3") controls resting on the 27 cm
 * bottom easel ledge:
 *  - Setup: centered 16 x 5 cm Primary button ("Start Painting")
 *  - Steps 1-3 & Finished: 26 x 3.4 cm step header strip (with 1.4 cm base-color dot
 *    on Step 1) above 11 x 5 cm Secondary "Back" + 14 x 5 cm Primary next-action button.
 */
@component
export class StillLifeUIManager extends BaseScriptComponent {
  @input
  @allowUndefined
  setupControlsHost: SceneObject;

  @input
  @allowUndefined
  startPaintingButtonObj: SceneObject;

  @input
  @allowUndefined
  wizardControlsHost: SceneObject;

  @input
  @allowUndefined
  stepHeaderStripObj: SceneObject;

  @input
  @allowUndefined
  baseColorDotObj: SceneObject;

  @input
  @allowUndefined
  stepHeaderLabelObj: SceneObject;

  @input
  @allowUndefined
  backButtonObj: SceneObject;

  @input
  @allowUndefined
  nextActionButtonObj: SceneObject;

  private startButton: Button | null = null;
  private startContent: ElementContent | null = null;

  private wizardLayout: FlexLayout | null = null;
  private headerPlate: RoundedRectangle | null = null;
  private headerRowLayout: FlexLayout | null = null;
  private baseColorDot: RoundedRectangle | null = null;
  private headerLabelContent: ElementContent | null = null;

  private backButton: Button | null = null;
  private backContent: ElementContent | null = null;

  private nextButton: Button | null = null;
  private nextContent: ElementContent | null = null;

  private onStartClickedHandlers: Array<() => void> = [];
  private onBackClickedHandlers: Array<() => void> = [];
  private onNextClickedHandlers: Array<() => void> = [];

  private pendingState: StillLifeState | null = null;
  private started = false;
  private firstFrameSettled = false;
  private loggedMetrics = false;

  public onAwake(): void {
    this.resolveComponents();

    this.createEvent("OnStartEvent").bind(() => {
      this.configureStylesAndSubscribe();
      this.started = true;
    });

    const startupSettle = this.createEvent("LateUpdateEvent");
    let settleFrames = 0;
    startupSettle.bind(() => {
      settleFrames++;
      if (settleFrames === 1) {
        this.logTypographyMetrics();
        this.firstFrameSettled = true;
        if (this.pendingState) {
          this.applyState(this.pendingState);
        }
        startupSettle.enabled = false;
      }
    });
  }

  private resolveComponents(): void {
    if (this.startPaintingButtonObj) {
      this.startButton = this.startPaintingButtonObj.getComponent(Button.getTypeName()) as Button | null;
      this.startContent = this.startPaintingButtonObj.getComponent(
        ElementContent.getTypeName()
      ) as ElementContent | null;
    }

    if (this.wizardControlsHost) {
      this.wizardLayout = this.wizardControlsHost.getComponent(
        FlexLayout.getTypeName()
      ) as FlexLayout | null;
    }

    if (this.stepHeaderStripObj) {
      this.headerPlate = this.stepHeaderStripObj.getComponent(
        RoundedRectangle.getTypeName()
      ) as RoundedRectangle | null;
      if (this.stepHeaderStripObj.getChildrenCount() > 0) {
        const rowChild = this.stepHeaderStripObj.getChild(0);
        this.headerRowLayout = rowChild.getComponent(FlexLayout.getTypeName()) as FlexLayout | null;
      }
    }

    if (this.baseColorDotObj) {
      this.baseColorDot = this.baseColorDotObj.getComponent(
        RoundedRectangle.getTypeName()
      ) as RoundedRectangle | null;
    }

    if (this.stepHeaderLabelObj) {
      this.headerLabelContent = this.stepHeaderLabelObj.getComponent(
        ElementContent.getTypeName()
      ) as ElementContent | null;
    }

    if (this.backButtonObj) {
      this.backButton = this.backButtonObj.getComponent(Button.getTypeName()) as Button | null;
      this.backContent = this.backButtonObj.getComponent(
        ElementContent.getTypeName()
      ) as ElementContent | null;
    }

    if (this.nextActionButtonObj) {
      this.nextButton = this.nextActionButtonObj.getComponent(Button.getTypeName()) as Button | null;
      this.nextContent = this.nextActionButtonObj.getComponent(
        ElementContent.getTypeName()
      ) as ElementContent | null;
    }

    if (!this.startButton || !this.backButton || !this.nextButton || !this.headerLabelContent) {
      console.warn("[StillLifeUIManager] One or more UIKit controls are missing on BottomLedgeUIRoot.");
    }
  }

  private configureStylesAndSubscribe(): void {
    // Enforce crisp single-line #F5F7FA sRGB text across all UIKit controls
    const contents = [
      this.startContent,
      this.headerLabelContent,
      this.backContent,
      this.nextContent,
    ];
    for (const content of contents) {
      if (!content) continue;
      content.wrapText = false;
      content.useTextColorOverride = true;
      content.textColorOverride = TEXT_SRGB_OFFWHITE;
    }

    if (this.startContent) {
      this.startContent.textSize = 98;
      this.startContent.padding = { top: 0.25, right: 0.35, bottom: 0.25, left: 0.35 };
    }

    if (this.backContent) {
      this.backContent.textSize = 96;
      this.backContent.padding = { top: 0.25, right: 0.35, bottom: 0.25, left: 0.35 };
    }

    if (this.nextContent) {
      this.nextContent.textSize = 86;
      this.nextContent.padding = { top: 0.25, right: 0.25, bottom: 0.25, left: 0.25 };
    }

    if (this.headerPlate) {
      this.headerPlate.gradient = false;
      this.headerPlate.blendMode = RoundedRectBlendMode.Normal;
      this.headerPlate.cornerRadius = 0.6;
      this.headerPlate.size = new vec2(26.0, 3.4);
      this.headerPlate.backgroundColor = new vec4(0.06, 0.07, 0.09, 0.78);
      if (this.headerPlate.renderMeshVisual) {
        this.headerPlate.renderMeshVisual.renderOrder = 1;
      }
    }

    if (this.baseColorDot) {
      this.baseColorDot.gradient = false;
      this.baseColorDot.blendMode = RoundedRectBlendMode.Normal;
      this.baseColorDot.size = new vec2(1.4, 1.4);
      this.baseColorDot.cornerRadius = 0.7;
      if (this.baseColorDot.renderMeshVisual) {
        this.baseColorDot.renderMeshVisual.renderOrder = 3;
      }
    }

    if (this.headerLabelContent) {
      this.headerLabelContent.useThemeColors = false;
      this.headerLabelContent.textSize = 82;
      this.headerLabelContent.sizeOverride = new vec2(22.2, 3.2);
      this.headerLabelContent.padding = { top: 0.15, right: 0.25, bottom: 0.15, left: 0.25 };
      this.headerLabelContent.zOffset = 0.12;
      this.headerLabelContent.renderOrder = 4;
    }

    if (this.startButton) {
      this.startButton.playAudio = false;
      this.startButton.size = new vec3(16.0, 5.0, 1.0);
      this.startButton.onTriggerUp.add(() => {
        for (const cb of this.onStartClickedHandlers) cb();
      });
    }

    if (this.backButton) {
      this.backButton.playAudio = false;
      this.backButton.size = new vec3(11.0, 5.0, 1.0);
      this.backButton.onTriggerUp.add(() => {
        for (const cb of this.onBackClickedHandlers) cb();
      });
    }

    if (this.nextButton) {
      this.nextButton.playAudio = false;
      this.nextButton.size = new vec3(14.0, 5.0, 1.0);
      this.nextButton.onTriggerUp.add(() => {
        for (const cb of this.onNextClickedHandlers) cb();
      });
    }
  }

  public onStartPaintingPressed(cb: () => void): void {
    this.onStartClickedHandlers.push(cb);
  }

  public onBackPressed(cb: () => void): void {
    this.onBackClickedHandlers.push(cb);
  }

  public onNextPressed(cb: () => void): void {
    this.onNextClickedHandlers.push(cb);
  }

  public applyState(state: StillLifeState): void {
    this.pendingState = state;
    if (!this.firstFrameSettled) {
      // Allow all child UIKit components under SetupControlsHost and WizardControlsHost
      // to complete their OnStartEvent initialization on Frame 0 before hiding inactive hosts.
      return;
    }
    const spec: UiViewSpec = getUiViewSpec(state);

    if (this.setupControlsHost) {
      this.setupControlsHost.enabled = spec.showStartButton;
    }
    if (this.startContent && spec.startButtonText) {
      this.startContent.text = spec.startButtonText;
    }

    if (this.wizardControlsHost) {
      this.wizardControlsHost.enabled = spec.showNavRow;
    }

    if (this.stepHeaderStripObj) {
      this.stepHeaderStripObj.enabled = spec.showStepHeader;
    }

    if (this.baseColorDotObj) {
      this.baseColorDotObj.enabled = spec.showBaseColorDot;
    }
    if (this.baseColorDot && spec.showBaseColorDot) {
      this.baseColorDot.backgroundColor = new vec4(
        spec.baseColorLinear.r,
        spec.baseColorLinear.g,
        spec.baseColorLinear.b,
        1.0
      );
    }

    if (this.headerLabelContent && spec.showStepHeader) {
      this.headerLabelContent.text = spec.headerText;
      this.headerLabelContent.wrapText = false;
      this.headerLabelContent.renderOrder = 4;
    }

    if (this.backContent && spec.showNavRow) {
      this.backContent.text = spec.leftButtonText;
      this.backContent.wrapText = false;
    }

    if (this.nextContent && spec.showNavRow) {
      this.nextContent.text = spec.rightButtonText;
      this.nextContent.wrapText = false;
    }

    if (this.headerPlate?.renderMeshVisual) {
      this.headerPlate.renderMeshVisual.renderOrder = 1;
    }
    if (this.baseColorDot?.renderMeshVisual) {
      this.baseColorDot.renderMeshVisual.renderOrder = 3;
    }

    if (this.started) {
      this.headerRowLayout?.markDirty();
      this.wizardLayout?.markDirty();
    }
  }

  public setHeaderOpacity(opacity: number): void {
    const op = clamp01(opacity);
    if (this.headerPlate) {
      this.headerPlate.opacity = op;
    }
    if (this.headerLabelContent) {
      this.headerLabelContent.opacity = op;
    }
    if (this.baseColorDot) {
      this.baseColorDot.opacity = op;
    }
  }

  public getDisplayedStartButtonText(): string {
    return this.startContent ? this.startContent.displayedText : "";
  }

  public getDisplayedHeaderText(): string {
    return this.headerLabelContent ? this.headerLabelContent.displayedText : "";
  }

  public getDisplayedNextButtonText(): string {
    return this.nextContent ? this.nextContent.displayedText : "";
  }

  public getDisplayedBackButtonText(): string {
    return this.backContent ? this.backContent.displayedText : "";
  }

  /**
   * Verifies that the rendered TextComponent for a control is single-line (HorizontalOverflow.Overflow),
   * matches expectedText, fits inside maxAllowedWidthCm, and (for the step header) sorts strictly
   * above StepHeaderStrip's translucent RoundedRectangle backplate.
   */
  public verifyControlVisualText(
    slot: "start" | "header" | "back" | "next",
    expectedText: string,
    maxAllowedWidthCm: number
  ): { ok: boolean; reason: string; measuredWidthCm: number; measuredHeightCm: number } {
    const content =
      slot === "start"
        ? this.startContent
        : slot === "header"
          ? this.headerLabelContent
          : slot === "back"
            ? this.backContent
            : this.nextContent;
    const tc = content?.textComponent;
    if (!content || !tc) {
      return { ok: false, reason: `${slot} textComponent missing`, measuredWidthCm: 0, measuredHeightCm: 0 };
    }
    if (tc.text !== expectedText) {
      return {
        ok: false,
        reason: `${slot} rendered "${tc.text}" !== "${expectedText}"`,
        measuredWidthCm: 0,
        measuredHeightCm: 0,
      };
    }
    if (tc.horizontalOverflow !== HorizontalOverflow.Overflow) {
      return {
        ok: false,
        reason: `${slot} horizontalOverflow is not single-line Overflow`,
        measuredWidthCm: 0,
        measuredHeightCm: 0,
      };
    }
    if (slot === "header" && this.headerPlate?.renderMeshVisual) {
      if (tc.renderOrder <= this.headerPlate.renderMeshVisual.renderOrder) {
        return {
          ok: false,
          reason: `header text renderOrder (${tc.renderOrder}) <= plate (${this.headerPlate.renderMeshVisual.renderOrder})`,
          measuredWidthCm: 0,
          measuredHeightCm: 0,
        };
      }
    }
    const sz = tc.getBoundingBox().getSize();
    if (!(sz.x > 0.2 && sz.x <= maxAllowedWidthCm)) {
      return {
        ok: false,
        reason: `${slot} width ${sz.x.toFixed(2)}cm outside (0.2, ${maxAllowedWidthCm.toFixed(2)}]cm`,
        measuredWidthCm: sz.x,
        measuredHeightCm: sz.y,
      };
    }
    return { ok: true, reason: "ok", measuredWidthCm: sz.x, measuredHeightCm: sz.y };
  }

  private logTypographyMetrics(): void {
    const entries: Array<[string, ElementContent | null]> = [
      ["StartPaintingButton", this.startContent],
      ["StepHeaderLabel", this.headerLabelContent],
      ["BackButton", this.backContent],
      ["NextActionButton", this.nextContent],
    ];
    for (const [label, content] of entries) {
      const tc = content?.textComponent;
      if (!tc) continue;
      try {
        const sz = tc.getBoundingBox().getSize();
        console.log(
          `[StillLifeUIManager] Metrics ${label} ("${tc.text}", size=${tc.size}): ${sz.x.toFixed(2)}x${sz.y.toFixed(2)}cm`
        );
      } catch {
        // Ignore if disabled on initial frame
      }
    }
  }
}
