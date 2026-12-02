export type StretchExerciseId =
  | "standing-side-bend"
  | "standing-forward-fold"
  | "neck-side-stretch"
  | "cross-body-shoulder-stretch"
  | "standing-quadriceps-stretch"
  | "standing-calf-stretch"
  | "standing-torso-twist"
  | "overhead-triceps-stretch"
  | "low-lunge"
  | "seated-butterfly-stretch";

export type StretchSide = "left" | "right";

export type StretchExercise = {
  id: StretchExerciseId;
  titleKey: string;
  isSideSpecific: boolean;
};

export type StretchStage = {
  id: string;
  exercise: StretchExercise;
  exerciseIndex: number;
  durationMs: number;
  side: StretchSide | null;
};

export const STRETCH_EXERCISE_DURATION_MS = 60_000;
export const STRETCH_SIDE_DURATION_MS = 30_000;

export const STRETCH_EXERCISES: StretchExercise[] = [
  {
    id: "standing-side-bend",
    titleKey: "missionStretchExerciseStandingSideBend",
    isSideSpecific: true,
  },
  {
    id: "standing-forward-fold",
    titleKey: "missionStretchExerciseStandingForwardFold",
    isSideSpecific: false,
  },
  {
    id: "neck-side-stretch",
    titleKey: "missionStretchExerciseNeckSideStretch",
    isSideSpecific: true,
  },
  {
    id: "cross-body-shoulder-stretch",
    titleKey: "missionStretchExerciseCrossBodyShoulderStretch",
    isSideSpecific: true,
  },
  {
    id: "standing-quadriceps-stretch",
    titleKey: "missionStretchExerciseStandingQuadricepsStretch",
    isSideSpecific: true,
  },
  {
    id: "standing-calf-stretch",
    titleKey: "missionStretchExerciseStandingCalfStretch",
    isSideSpecific: true,
  },
  {
    id: "standing-torso-twist",
    titleKey: "missionStretchExerciseStandingTorsoTwist",
    isSideSpecific: true,
  },
  {
    id: "overhead-triceps-stretch",
    titleKey: "missionStretchExerciseOverheadTricepsStretch",
    isSideSpecific: true,
  },
  {
    id: "low-lunge",
    titleKey: "missionStretchExerciseLowLunge",
    isSideSpecific: true,
  },
  {
    id: "seated-butterfly-stretch",
    titleKey: "missionStretchExerciseSeatedButterflyStretch",
    isSideSpecific: false,
  },
];

export function buildStretchStages(durationMinutes: number): StretchStage[] {
  return STRETCH_EXERCISES.slice(0, durationMinutes).flatMap<StretchStage>(
    (exercise, exerciseIndex) => {
      if (!exercise.isSideSpecific) {
        return [
          {
            id: exercise.id,
            exercise,
            exerciseIndex,
            durationMs: STRETCH_EXERCISE_DURATION_MS,
            side: null,
          },
        ];
      }

      return (["right", "left"] as const).map((side) => ({
        id: `${exercise.id}:${side}`,
        exercise,
        exerciseIndex,
        durationMs: STRETCH_SIDE_DURATION_MS,
        side,
      }));
    }
  );
}

export function getStretchProgress(
  stages: StretchStage[],
  stageIndex: number,
  stageElapsedMs: number
) {
  if (!stages.length) return 0;

  const completedMs = stages
    .slice(0, stageIndex)
    .reduce((total, stage) => total + stage.durationMs, 0);
  const currentStage = stages[stageIndex];
  const currentMs = currentStage
    ? Math.min(currentStage.durationMs, Math.max(0, stageElapsedMs))
    : 0;
  const totalMs = stages.reduce((total, stage) => total + stage.durationMs, 0);

  return Math.min(1, (completedMs + currentMs) / totalMs);
}

export function getStretchExerciseProgress(
  stages: StretchStage[],
  stageIndex: number,
  stageElapsedMs: number
) {
  if (!stages.length) return [];

  const safeStageIndex = Math.min(
    Math.max(0, Math.round(stageIndex)),
    stages.length - 1
  );
  const exerciseCount =
    Math.max(...stages.map((stage) => stage.exerciseIndex)) + 1;
  const durations = Array.from({ length: exerciseCount }, () => 0);
  const completed = Array.from({ length: exerciseCount }, () => 0);

  stages.forEach((stage, index) => {
    durations[stage.exerciseIndex] += stage.durationMs;

    if (index < safeStageIndex) {
      completed[stage.exerciseIndex] += stage.durationMs;
    } else if (index === safeStageIndex) {
      completed[stage.exerciseIndex] += Math.min(
        stage.durationMs,
        Math.max(0, stageElapsedMs)
      );
    }
  });

  return durations.map((duration, exerciseIndex) =>
    duration > 0
      ? Math.min(1, completed[exerciseIndex] / duration)
      : 0
  );
}

export function clampStretchSession(
  stages: StretchStage[],
  stageIndex: number | undefined,
  stageElapsedMs: number | undefined
) {
  const safeStageIndex = Math.min(
    Math.max(0, Math.round(stageIndex ?? 0)),
    Math.max(0, stages.length - 1)
  );
  const stage = stages[safeStageIndex];

  return {
    stageIndex: safeStageIndex,
    stageElapsedMs: Math.min(
      stage?.durationMs ?? 0,
      Math.max(0, stageElapsedMs ?? 0)
    ),
  };
}
