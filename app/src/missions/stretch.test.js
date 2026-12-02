import { describe, expect, test } from "bun:test";
import {
  buildStretchStages,
  clampStretchSession,
  getStretchExerciseProgress,
  getStretchProgress,
} from "./stretch";

describe("stretch stages", () => {
  test("splits side-specific exercises into two 30 second stages", () => {
    const stages = buildStretchStages(1);

    expect(stages.map((stage) => stage.side)).toEqual(["right", "left"]);
    expect(stages.map((stage) => stage.durationMs)).toEqual([30_000, 30_000]);
  });

  test("keeps non-side-specific exercises as one 60 second stage", () => {
    const stages = buildStretchStages(2);

    expect(stages[2]).toMatchObject({
      id: "standing-forward-fold",
      durationMs: 60_000,
      side: null,
    });
  });

  test("computes progress from elapsed exercise time", () => {
    const stages = buildStretchStages(2);

    expect(getStretchProgress(stages, 1, 15_000)).toBe(0.375);
    expect(getStretchProgress(stages, 2, 30_000)).toBe(0.75);
  });

  test("computes segmented progress across all exercises", () => {
    const stages = buildStretchStages(2);

    expect(getStretchExerciseProgress(stages, 0, 15_000)).toEqual([0.25, 0]);
    expect(getStretchExerciseProgress(stages, 1, 15_000)).toEqual([0.75, 0]);
    expect(getStretchExerciseProgress(stages, 2, 30_000)).toEqual([1, 0.5]);
  });

  test("clamps stale persisted stage state", () => {
    const stages = buildStretchStages(1);

    expect(clampStretchSession(stages, 99, 99_000)).toEqual({
      stageIndex: 1,
      stageElapsedMs: 30_000,
    });
  });
});
