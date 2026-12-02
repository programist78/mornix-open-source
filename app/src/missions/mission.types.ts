export type MissionId =
  | "object-hunt"
  | "wake-the-sun"
  | "push-ups"
  | "math"
  | "sky-photo"
  | "make-bed"
  | "bible"
  | "affirmation"
  | "routine"
  | "drink-water"
  | "stretch"
  | "wash-face"
  | "prepare-breakfast";

export type ConfigurableMissionId = MissionId;

export type MissionLaunchContext =
  | { mode: "standalone" }
  | {
      mode: "routine";
      routineId: string;
      missionIndex: number;
      totalMissions: number;
    };

export type MathMissionDifficulty =
  | "VERY_EASY"
  | "EASY"
  | "MEDIUM"
  | "HARD"
  | "HELL";

export type WakeTheSunMissionDifficulty =
  | "EASY"
  | "MEDIUM"
  | "HARD"
  | "EXTREME";

export type MathProblem = {
  id: string;
  expression: string;
  answer: number;
};

export type MissionSession = {
  alarmId: string;
  missionId: MissionId;
  startedAtISO: string;
  alarmOccurrenceKey?: string;
  targetId?: string;
  targetLabel?: string;
  progress: number;
  completed: boolean;
  currentProblemIndex?: number;
  correctCount?: number;
  problemSet?: MathProblem[];
  failedAttempts?: number;
  drinkWaterSipCount?: number;
  routineStarted?: boolean;
  routineCurrentMissionIndex?: number;
  routineSelectedMissionIds?: MissionId[];
  stretchStartedAtISO?: string;
  stretchStageIndex?: number;
  stretchStageElapsedMs?: number;
};

export type ObjectHuntMissionSettings = {
  selectedObjectIds: string[];
};

export type PushUpsMissionSettings = {
  pushUpCount: number;
};

export type MathMissionSettings = {
  difficulty: MathMissionDifficulty;
  problemCount: number;
};

export type WakeTheSunMissionSettings = {
  difficulty: WakeTheSunMissionDifficulty;
  obstacleCount: number;
};

export type StretchMissionSettings = {
  stretchDurationMn: number;
};

export type MissionSettingsForRoutine = {
  objectHunt: ObjectHuntMissionSettings | null;
  wakeTheSun: WakeTheSunMissionSettings | null;
  pushUps: PushUpsMissionSettings | null;
  math: MathMissionSettings | null;
  stretch: StretchMissionSettings | null;
};

export type RoutineMissionSettings = {
  selectedMissionIds: string[];
  missionSettings: MissionSettingsForRoutine | null;
};

export type MissionSettings = {
  objectHunt: ObjectHuntMissionSettings | null;
  wakeTheSun: WakeTheSunMissionSettings | null;
  pushUps: PushUpsMissionSettings | null;
  math: MathMissionSettings | null;
  stretch: StretchMissionSettings | null;
  routine: RoutineMissionSettings | null;
};

export const MISSION_IDS: MissionId[] = [
  "object-hunt",
  "wake-the-sun",
  "push-ups",
  "math",
  "sky-photo",
  "make-bed",
  "bible",
  "affirmation",
  "routine",
  "drink-water",
  "stretch",
  "wash-face",
  "prepare-breakfast",
];

export const CONFIGURABLE_MISSION_IDS: ConfigurableMissionId[] = MISSION_IDS;

export function isMissionId(value?: string | null): value is MissionId {
  return MISSION_IDS.some((missionId) => missionId === value);
}

export function parseMissionId(value?: string | null): MissionId | null {
  const normalizedValue = value?.trim().toLowerCase().replace(/[\s_]+/g, "-");

  return MISSION_IDS.find((missionId) => missionId === normalizedValue) ?? null;
}

export function normalizeMissionId(value?: string | null): MissionId {
  return parseMissionId(value) ?? "object-hunt";
}

export function normalizeConfigurableMissionId(
  value?: string | null
): ConfigurableMissionId {
  const normalizedValue = value?.trim().toLowerCase().replace(/[\s_]+/g, "-");

  return (
    CONFIGURABLE_MISSION_IDS.find(
      (missionId) => missionId === normalizedValue
    ) ?? "object-hunt"
  );
}
