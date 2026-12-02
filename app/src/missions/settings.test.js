import { describe, expect, test } from "bun:test";
import {
  buildMissionSettings,
  canSaveRoutine,
  createMissionConfig,
  createRoutineStep,
  getDiscreteSliderIndex,
  isMissionAvailableForRoutine,
  removeRoutineStep,
  reorderRoutineSteps,
} from "./settings";
import { normalizeConfigurableMissionId } from "./mission.types";

describe("new mission settings", () => {
  test("normalizes all backend mission ids without falling back", () => {
    expect(normalizeConfigurableMissionId("routine")).toBe("routine");
    expect(normalizeConfigurableMissionId("drink-water")).toBe("drink-water");
    expect(normalizeConfigurableMissionId("stretch")).toBe("stretch");
    expect(normalizeConfigurableMissionId("wash-face")).toBe("wash-face");
    expect(normalizeConfigurableMissionId("prepare-breakfast")).toBe(
      "prepare-breakfast"
    );
  });

  test.each(["drink-water", "wash-face", "prepare-breakfast"])(
    "%s has no mission-specific settings",
    (missionId) => {
      const settings = buildMissionSettings(createMissionConfig(), [missionId]);

      expect(settings.objectHunt).toBeNull();
      expect(settings.wakeTheSun).toBeNull();
      expect(settings.pushUps).toBeNull();
      expect(settings.math).toBeNull();
      expect(settings.stretch).toBeNull();
      expect(settings.routine).toBeNull();
    }
  );

  test("stretch defaults to five minutes and clamps to its API range", () => {
    const config = createMissionConfig();

    expect(config.stretchDurationMn).toBe(5);

    config.stretchDurationMn = 0;
    expect(
      buildMissionSettings(config, ["stretch"]).stretch?.stretchDurationMn
    ).toBe(1);

    config.stretchDurationMn = 99;
    expect(
      buildMissionSettings(config, ["stretch"]).stretch?.stretchDurationMn
    ).toBe(10);
  });

  test("stretch duration survives a build and restore cycle", () => {
    const config = createMissionConfig();
    config.stretchDurationMn = 8;

    const restored = createMissionConfig(
      buildMissionSettings(config, ["stretch"])
    );

    expect(restored.stretchDurationMn).toBe(8);
  });
});

describe("difficulty slider", () => {
  test("maps taps to the nearest discrete level", () => {
    expect(getDiscreteSliderIndex(0, 320, 5)).toBe(0);
    expect(getDiscreteSliderIndex(80, 320, 5)).toBe(1);
    expect(getDiscreteSliderIndex(160, 320, 5)).toBe(2);
    expect(getDiscreteSliderIndex(320, 320, 5)).toBe(4);
  });

  test("clamps touches outside the track", () => {
    expect(getDiscreteSliderIndex(-40, 320, 4)).toBe(0);
    expect(getDiscreteSliderIndex(500, 320, 4)).toBe(3);
  });

  test("falls back safely for invalid geometry", () => {
    expect(getDiscreteSliderIndex(100, 0, 5)).toBe(0);
    expect(getDiscreteSliderIndex(Number.NaN, 320, 5)).toBe(0);
    expect(getDiscreteSliderIndex(100, 320, 1)).toBe(0);
  });
});

describe("routine settings", () => {
  test("requires two unique steps before saving", () => {
    expect(canSaveRoutine([])).toBe(false);
    expect(canSaveRoutine([createRoutineStep("drink-water")])).toBe(false);
    expect(
      canSaveRoutine([
        createRoutineStep("drink-water"),
        createRoutineStep("stretch"),
      ])
    ).toBe(true);
  });

  test("excludes routine itself and already selected missions", () => {
    const steps = [createRoutineStep("drink-water")];

    expect(isMissionAvailableForRoutine("routine", steps)).toBe(false);
    expect(isMissionAvailableForRoutine("drink-water", steps)).toBe(false);
    expect(isMissionAvailableForRoutine("stretch", steps)).toBe(true);
  });

  test("serializes and restores order plus nested stretch settings", () => {
    const config = createMissionConfig();
    const drinkWater = createRoutineStep("drink-water");
    const stretch = createRoutineStep("stretch");
    const washFace = createRoutineStep("wash-face");
    stretch.settings.stretchDurationMn = 7;
    config.routineSteps = [drinkWater, stretch, washFace];

    const settings = buildMissionSettings(config, ["routine"]);

    expect(settings.routine?.selectedMissionIds).toEqual([
      "drink-water",
      "stretch",
      "wash-face",
    ]);
    expect(
      settings.routine?.missionSettings?.stretch?.stretchDurationMn
    ).toBe(7);

    const restored = createMissionConfig(settings);
    expect(restored.routineSteps.map((step) => step.missionId)).toEqual([
      "drink-water",
      "stretch",
      "wash-face",
    ]);
    expect(restored.routineSteps[1].settings.stretchDurationMn).toBe(7);
  });

  test("maps every backend-supported nested mission setting", () => {
    const config = createMissionConfig();
    const objectHunt = createRoutineStep("object-hunt");
    const pushUps = createRoutineStep("push-ups");
    const math = createRoutineStep("math");
    const wakeTheSun = createRoutineStep("wake-the-sun");
    const stretch = createRoutineStep("stretch");
    objectHunt.settings.objectItemIds = ["keys", "book"];
    pushUps.settings.pushUpCount = 21;
    math.settings.mathDifficulty = 1;
    math.settings.mathProblemCount = 3;
    wakeTheSun.settings.wakeTheSunDifficulty = 2;
    wakeTheSun.settings.wakeTheSunObstacleCount = 9;
    stretch.settings.stretchDurationMn = 6;
    config.routineSteps = [objectHunt, pushUps, math, wakeTheSun, stretch];

    const nested = buildMissionSettings(config, ["routine"]).routine
      ?.missionSettings;

    expect(nested?.objectHunt?.selectedObjectIds).toEqual(["keys", "book"]);
    expect(nested?.pushUps?.pushUpCount).toBe(21);
    expect(nested?.math).toEqual({ difficulty: "EASY", problemCount: 3 });
    expect(nested?.wakeTheSun).toEqual({
      difficulty: "HARD",
      obstacleCount: 9,
    });
    expect(nested?.stretch?.stretchDurationMn).toBe(6);
  });

  test("filters nested routines and duplicate missions", () => {
    const config = createMissionConfig();
    config.routineSteps = [
      createRoutineStep("routine"),
      createRoutineStep("drink-water"),
      createRoutineStep("drink-water"),
      createRoutineStep("stretch"),
    ];

    expect(
      buildMissionSettings(config, ["routine"]).routine?.selectedMissionIds
    ).toEqual(["drink-water", "stretch"]);
  });

  test("reordering preserves stable ids and nested settings", () => {
    const steps = [
      createRoutineStep("drink-water"),
      createRoutineStep("stretch"),
      createRoutineStep("wash-face"),
    ];
    steps[1].settings.stretchDurationMn = 9;

    const reordered = reorderRoutineSteps(steps, 1, 0);

    expect(reordered.map((step) => step.missionId)).toEqual([
      "stretch",
      "drink-water",
      "wash-face",
    ]);
    expect(reordered[0].id).toBe("routine-step:stretch");
    expect(reordered[0].settings.stretchDurationMn).toBe(9);
    expect(steps.map((step) => step.missionId)).toEqual([
      "drink-water",
      "stretch",
      "wash-face",
    ]);
  });

  test("deleting one step leaves the other settings untouched", () => {
    const drinkWater = createRoutineStep("drink-water");
    const stretch = createRoutineStep("stretch");
    const washFace = createRoutineStep("wash-face");
    stretch.settings.stretchDurationMn = 6;

    const remaining = removeRoutineStep(
      [drinkWater, stretch, washFace],
      drinkWater.id
    );

    expect(remaining.map((step) => step.missionId)).toEqual([
      "stretch",
      "wash-face",
    ]);
    expect(remaining[0].settings.stretchDurationMn).toBe(6);
  });
});
