import type {
  MathMissionDifficulty,
  MissionSettingsForRoutine,
  MissionSettings,
  RoutineMissionSettings,
  WakeTheSunMissionDifficulty,
} from "@/src/missions/mission.types";

export const WAKE_THE_SUN_DEFAULT_OBSTACLE_COUNT = 7;
export const WAKE_THE_SUN_MIN_OBSTACLE_COUNT = 3;
export const WAKE_THE_SUN_MAX_OBSTACLE_COUNT = 20;
export const WAKE_THE_SUN_DEFAULT_DIFFICULTY: WakeTheSunMissionDifficulty =
  "EASY";
export const STRETCH_DEFAULT_DURATION_MN = 5;
export const STRETCH_MIN_DURATION_MN = 1;
export const STRETCH_MAX_DURATION_MN = 10;
export const ROUTINE_MIN_STEP_COUNT = 2;

export const HOUSEHOLD_ITEMS = [
  { id: "toothbrush", labelKey: "missionItemToothbrush", emoji: "🪥" },
  { id: "shoes", labelKey: "missionItemShoes", emoji: "👟" },
  { id: "fridge", labelKey: "missionItemFridge", emoji: "🧊" },
  { id: "keys", labelKey: "missionItemKeys", emoji: "🔑" },
  { id: "coffee-mug", labelKey: "missionItemCoffeeMug", emoji: "☕" },
  { id: "water-bottle", labelKey: "missionItemWaterBottle", emoji: "💧" },
  { id: "toilet", labelKey: "missionItemToilet", emoji: "🚽" },
  { id: "book", labelKey: "missionItemBook", emoji: "📕" },
  { id: "lamp", labelKey: "missionItemLamp", emoji: "💡" },
  { id: "tv-remote", labelKey: "missionItemTvRemote", emoji: "📺" },
  { id: "stove", labelKey: "missionItemStove", emoji: "🍳" },
  { id: "lotion-bottle", labelKey: "missionItemLotionBottle", emoji: "🧴" },
  { id: "plant", labelKey: "missionItemPlant", emoji: "🪴" },
  { id: "plate", labelKey: "missionItemPlate", emoji: "🍽️" },
  { id: "towel", labelKey: "missionItemTowel", emoji: "🧺" },
  { id: "backpack", labelKey: "missionItemBackpack", emoji: "🎒" },
  { id: "headphones", labelKey: "missionItemHeadphones", emoji: "🎧" },
];

export const SUPPORTED_HOUSEHOLD_ITEM_IDS = new Set(
  HOUSEHOLD_ITEMS.map((item) => item.id)
);

export const DIFFICULTY_LEVELS = [
  {
    value: "VERY_EASY",
    labelKey: "missionMathDifficultyVeryEasy",
    example: "8 + 9 =",
    answer: "17",
  },
  {
    value: "EASY",
    labelKey: "missionMathDifficultyEasy",
    example: "24 - 7 =",
    answer: "17",
  },
  {
    value: "MEDIUM",
    labelKey: "missionMathDifficultyMedium",
    example: "8 x 7 =",
    answer: "56",
  },
  {
    value: "HARD",
    labelKey: "missionMathDifficultyHard",
    example: "144 / 12 =",
    answer: "12",
  },
  {
    value: "HELL",
    labelKey: "missionMathDifficultyHell",
    example: "38 x 7 =",
    answer: "266",
  },
] as const;

export const WAKE_THE_SUN_DIFFICULTY_LEVELS = [
  {
    value: "EASY",
    labelKey: "missionWakeTheSunDifficultyEasy",
  },
  {
    value: "MEDIUM",
    labelKey: "missionWakeTheSunDifficultyMedium",
  },
  {
    value: "HARD",
    labelKey: "missionWakeTheSunDifficultyHard",
  },
  {
    value: "EXTREME",
    labelKey: "missionWakeTheSunDifficultyExtreme",
  },
] as const;

export type SingleMissionConfig = {
  mathDifficulty: number;
  mathProblemCount: number;
  objectItemIds: string[];
  pushUpCount: number;
  stretchDurationMn: number;
  wakeTheSunDifficulty: number;
  wakeTheSunObstacleCount: number;
};

export type RoutineStepConfig = {
  id: string;
  missionId: string;
  settings: SingleMissionConfig;
};

export type MissionConfig = SingleMissionConfig & {
  routineSteps: RoutineStepConfig[];
};

type MissionSettingsLike = Partial<
  Pick<
    MissionSettings,
    "math" | "objectHunt" | "pushUps" | "stretch" | "wakeTheSun"
  >
>;

export function createMissionConfig(
  settings?: MissionSettings | null
): MissionConfig {
  return {
    ...createSingleMissionConfig(settings),
    routineSteps: createRoutineSteps(settings?.routine),
  };
}

export function createRoutineStep(missionId: string): RoutineStepConfig {
  const normalizedMissionId = normalizeMissionValue(missionId);

  return {
    id: `routine-step:${normalizedMissionId}`,
    missionId: normalizedMissionId,
    settings: createSingleMissionConfig(),
  };
}

export function cloneMissionConfig(config: MissionConfig): MissionConfig {
  return {
    ...config,
    objectItemIds: [...config.objectItemIds],
    routineSteps: config.routineSteps.map((step) => ({
      ...step,
      settings: {
        ...step.settings,
        objectItemIds: [...step.settings.objectItemIds],
      },
    })),
  };
}

export function reorderRoutineSteps(
  steps: RoutineStepConfig[],
  fromIndex: number,
  toIndex: number
) {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    fromIndex >= steps.length ||
    toIndex < 0 ||
    toIndex >= steps.length
  ) {
    return steps;
  }

  const nextSteps = [...steps];
  const [movedStep] = nextSteps.splice(fromIndex, 1);
  nextSteps.splice(toIndex, 0, movedStep);
  return nextSteps;
}

export function removeRoutineStep(
  steps: RoutineStepConfig[],
  stepId: string
) {
  return steps.filter((step) => step.id !== stepId);
}

export function canSaveRoutine(steps: RoutineStepConfig[]) {
  return steps.length >= ROUTINE_MIN_STEP_COUNT;
}

export function isMissionAvailableForRoutine(
  missionId: string,
  steps: RoutineStepConfig[]
) {
  const normalizedMissionId = normalizeMissionValue(missionId);

  return (
    normalizedMissionId !== "routine" &&
    !steps.some(
      (step) =>
        normalizeMissionValue(step.missionId) === normalizedMissionId
    )
  );
}

function createSingleMissionConfig(
  settings?: MissionSettingsLike | null
): SingleMissionConfig {
  return {
    mathDifficulty: getDifficultyIndex(settings?.math?.difficulty),
    mathProblemCount: settings?.math?.problemCount ?? 10,
    objectItemIds:
      settings?.objectHunt?.selectedObjectIds?.filter((itemId) =>
        SUPPORTED_HOUSEHOLD_ITEM_IDS.has(itemId)
      ) ?? HOUSEHOLD_ITEMS.map((item) => item.id),
    pushUpCount: settings?.pushUps?.pushUpCount ?? 15,
    stretchDurationMn: normalizeStretchDuration(
      settings?.stretch?.stretchDurationMn
    ),
    wakeTheSunDifficulty: getWakeTheSunDifficultyIndex(
      settings?.wakeTheSun?.difficulty
    ),
    wakeTheSunObstacleCount: normalizeWakeTheSunObstacleCount(
      settings?.wakeTheSun?.obstacleCount
    ),
  };
}

function createRoutineSteps(
  routine?: RoutineMissionSettings | null
): RoutineStepConfig[] {
  if (!routine?.selectedMissionIds?.length) return [];

  const seenMissionIds = new Set<string>();
  const nestedSettings = routine.missionSettings;

  return routine.selectedMissionIds.flatMap((missionId) => {
    const normalizedMissionId = normalizeMissionValue(missionId);

    if (normalizedMissionId === "routine" || seenMissionIds.has(normalizedMissionId)) {
      return [];
    }

    seenMissionIds.add(normalizedMissionId);
    const step = createRoutineStep(normalizedMissionId);

    return [
      {
        ...step,
        settings: createSingleMissionConfig(nestedSettings),
      },
    ];
  });
}

export function buildMissionSettings(
  config: MissionConfig,
  selectedMissionIds: string[]
): MissionSettings {
  const normalizedMissionIds = new Set(
    selectedMissionIds.map(normalizeMissionValue)
  );

  return {
    objectHunt: normalizedMissionIds.has("object-hunt")
      ? {
          selectedObjectIds: config.objectItemIds,
        }
      : null,
    wakeTheSun: normalizedMissionIds.has("wake-the-sun")
      ? {
          difficulty: WAKE_THE_SUN_DIFFICULTY_LEVELS[
            clampIndex(
              config.wakeTheSunDifficulty,
              WAKE_THE_SUN_DIFFICULTY_LEVELS.length - 1
            )
          ].value as WakeTheSunMissionDifficulty,
          obstacleCount: normalizeWakeTheSunObstacleCount(
            config.wakeTheSunObstacleCount
          ),
        }
      : null,
    pushUps: normalizedMissionIds.has("push-ups")
      ? {
          pushUpCount: config.pushUpCount,
        }
      : null,
    math: normalizedMissionIds.has("math")
      ? {
          difficulty: DIFFICULTY_LEVELS[config.mathDifficulty]
            .value as MathMissionDifficulty,
          problemCount: config.mathProblemCount,
        }
      : null,
    stretch: normalizedMissionIds.has("stretch")
      ? {
          stretchDurationMn: normalizeStretchDuration(
            config.stretchDurationMn
          ),
        }
      : null,
    routine: normalizedMissionIds.has("routine")
      ? buildRoutineSettings(config.routineSteps)
      : null,
  };
}

function buildRoutineSettings(
  steps: RoutineStepConfig[]
): RoutineMissionSettings {
  const uniqueSteps = deduplicateRoutineSteps(steps);
  const missionSettings = buildRoutineNestedSettings(uniqueSteps);

  return {
    selectedMissionIds: uniqueSteps.map((step) => step.missionId),
    missionSettings,
  };
}

function deduplicateRoutineSteps(steps: RoutineStepConfig[]) {
  const seenMissionIds = new Set<string>();

  return steps.filter((step) => {
    const normalizedMissionId = normalizeMissionValue(step.missionId);

    if (normalizedMissionId === "routine" || seenMissionIds.has(normalizedMissionId)) {
      return false;
    }

    seenMissionIds.add(normalizedMissionId);
    return true;
  });
}

function buildRoutineNestedSettings(
  steps: RoutineStepConfig[]
): MissionSettingsForRoutine | null {
  const getStep = (missionId: string) =>
    steps.find(
      (step) => normalizeMissionValue(step.missionId) === missionId
    );
  const objectHunt = getStep("object-hunt");
  const wakeTheSun = getStep("wake-the-sun");
  const pushUps = getStep("push-ups");
  const math = getStep("math");
  const stretch = getStep("stretch");

  if (!objectHunt && !wakeTheSun && !pushUps && !math && !stretch) {
    return null;
  }

  return {
    objectHunt: objectHunt
      ? { selectedObjectIds: objectHunt.settings.objectItemIds }
      : null,
    wakeTheSun: wakeTheSun
      ? {
          difficulty: WAKE_THE_SUN_DIFFICULTY_LEVELS[
            clampIndex(
              wakeTheSun.settings.wakeTheSunDifficulty,
              WAKE_THE_SUN_DIFFICULTY_LEVELS.length - 1
            )
          ].value as WakeTheSunMissionDifficulty,
          obstacleCount: normalizeWakeTheSunObstacleCount(
            wakeTheSun.settings.wakeTheSunObstacleCount
          ),
        }
      : null,
    pushUps: pushUps
      ? { pushUpCount: pushUps.settings.pushUpCount }
      : null,
    math: math
      ? {
          difficulty: DIFFICULTY_LEVELS[
            clampIndex(
              math.settings.mathDifficulty,
              DIFFICULTY_LEVELS.length - 1
            )
          ].value as MathMissionDifficulty,
          problemCount: math.settings.mathProblemCount,
        }
      : null,
    stretch: stretch
      ? {
          stretchDurationMn: normalizeStretchDuration(
            stretch.settings.stretchDurationMn
          ),
        }
      : null,
  };
}

export function getDifficultyIndex(difficulty?: MathMissionDifficulty) {
  const difficultyIndex = DIFFICULTY_LEVELS.findIndex(
    (level) => level.value === difficulty
  );

  return difficultyIndex >= 0 ? difficultyIndex : 0;
}

export function getWakeTheSunDifficultyIndex(
  difficulty?: WakeTheSunMissionDifficulty
) {
  const difficultyIndex = WAKE_THE_SUN_DIFFICULTY_LEVELS.findIndex(
    (level) => level.value === difficulty
  );

  return difficultyIndex >= 0 ? difficultyIndex : 0;
}

export function getDiscreteSliderIndex(
  locationX: number,
  trackWidth: number,
  levelCount: number
) {
  if (
    !Number.isFinite(locationX) ||
    !Number.isFinite(trackWidth) ||
    trackWidth <= 0 ||
    levelCount <= 1
  ) {
    return 0;
  }

  const maxIndex = Math.max(0, Math.floor(levelCount) - 1);
  const clampedX = Math.min(Math.max(locationX, 0), trackWidth);

  return Math.round((clampedX / trackWidth) * maxIndex);
}

export function normalizeMissionValue(value: string) {
  return value.trim().toLowerCase().replace(/[\s_]+/g, "-");
}

function clampIndex(value: number, max: number) {
  return Math.min(Math.max(Math.round(value), 0), max);
}

export function normalizeWakeTheSunDifficulty(
  value: unknown
): WakeTheSunMissionDifficulty {
  return WAKE_THE_SUN_DIFFICULTY_LEVELS.some((level) => level.value === value)
    ? (value as WakeTheSunMissionDifficulty)
    : WAKE_THE_SUN_DEFAULT_DIFFICULTY;
}

export function normalizeWakeTheSunObstacleCount(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return WAKE_THE_SUN_DEFAULT_OBSTACLE_COUNT;
  }

  return Math.min(
    WAKE_THE_SUN_MAX_OBSTACLE_COUNT,
    Math.max(WAKE_THE_SUN_MIN_OBSTACLE_COUNT, Math.round(value))
  );
}

export function normalizeStretchDuration(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return STRETCH_DEFAULT_DURATION_MN;
  }

  return Math.min(
    STRETCH_MAX_DURATION_MN,
    Math.max(STRETCH_MIN_DURATION_MN, Math.round(value))
  );
}
