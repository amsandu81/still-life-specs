import { scenariosIndex } from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator";
import { ScenarioMetadata } from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata";
import { C1SetupFormsAndSunScenario } from "./C1SetupFormsAndSunScenario";
import { C2StartPaintingFlattenScenario } from "./C2StartPaintingFlattenScenario";
import { C3ShadowAndLightGuidesScenario } from "./C3ShadowAndLightGuidesScenario";
import { C4DistanceAutoFadeAndLatchScenario } from "./C4DistanceAutoFadeAndLatchScenario";
import { C5FinishAndPaintAnotherScenario } from "./C5FinishAndPaintAnotherScenario";

/**
 * Registers C1..C5 LEAF integration scenarios mapped 1:1 to the 5 Done Criteria
 * in devpost/design-brief.md. Attached to the root "LeafIndex" SceneObject.
 */
@component
export class StillLifeScenarioIndex extends BaseScriptComponent {
  @scenariosIndex
  static readonly scenarios: ScenarioMetadata[] = [
    {
      id: "c1_setup_forms_and_sun",
      typename: C1SetupFormsAndSunScenario.getTypeName() as ScenarioMetadata["typename"],
    },
    {
      id: "c2_start_painting_flatten_step1",
      typename: C2StartPaintingFlattenScenario.getTypeName() as ScenarioMetadata["typename"],
      parameters: { pause_at_flatten_progress: "" },
    },
    {
      id: "c3_shadow_and_light_guides",
      typename: C3ShadowAndLightGuidesScenario.getTypeName() as ScenarioMetadata["typename"],
    },
    {
      id: "c4_hands_free_distance_fade_and_latch",
      typename: C4DistanceAutoFadeAndLatchScenario.getTypeName() as ScenarioMetadata["typename"],
      parameters: { pause_at_paint_progress: "" },
    },
    {
      id: "c5_finish_and_paint_another_reset",
      typename: C5FinishAndPaintAnotherScenario.getTypeName() as ScenarioMetadata["typename"],
    },
  ];
}
