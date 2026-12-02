import { describe, expect, test } from "bun:test";
import {
  getStretchCoachFocusJoint,
  getStretchCoachTemplates,
  interpolateStretchCoachTemplate,
  STRETCH_COACH_JOINTS,
} from "./stretchCoach";
import { STRETCH_EXERCISES } from "./stretch";

describe("stretch pose coach", () => {
  test("defines a complete, visible movement for every exercise", () => {
    for (const exercise of STRETCH_EXERCISES) {
      const { start, target } = getStretchCoachTemplates(
        exercise.id,
        exercise.isSideSpecific ? "right" : null
      );

      expect(Object.keys(start)).toHaveLength(STRETCH_COACH_JOINTS.length);
      expect(Object.keys(target)).toHaveLength(STRETCH_COACH_JOINTS.length);

      for (const joint of STRETCH_COACH_JOINTS) {
        expect(Number.isFinite(start[joint].x)).toBe(true);
        expect(Number.isFinite(start[joint].y)).toBe(true);
        expect(Number.isFinite(target[joint].x)).toBe(true);
        expect(Number.isFinite(target[joint].y)).toBe(true);
        expect(start[joint].x).toBeGreaterThanOrEqual(0);
        expect(start[joint].x).toBeLessThanOrEqual(1);
        expect(start[joint].y).toBeGreaterThanOrEqual(0);
        expect(start[joint].y).toBeLessThanOrEqual(1);
        expect(target[joint].x).toBeGreaterThanOrEqual(0);
        expect(target[joint].x).toBeLessThanOrEqual(1);
        expect(target[joint].y).toBeGreaterThanOrEqual(0);
        expect(target[joint].y).toBeLessThanOrEqual(1);
      }

      const focusJoint = getStretchCoachFocusJoint(start, target);
      const movement = Math.hypot(
        target[focusJoint].x - start[focusJoint].x,
        target[focusJoint].y - start[focusJoint].y
      );
      expect(movement).toBeGreaterThan(0.08);

      const midpoint = interpolateStretchCoachTemplate(start, target, 0.5);
      expect(midpoint[focusJoint].x).toBeCloseTo(
        (start[focusJoint].x + target[focusJoint].x) / 2
      );
      expect(midpoint[focusJoint].y).toBeCloseTo(
        (start[focusJoint].y + target[focusJoint].y) / 2
      );
    }
  });

  test("mirrors every side-specific pose without changing its height", () => {
    for (const exercise of STRETCH_EXERCISES.filter(
      (item) => item.isSideSpecific
    )) {
      const right = getStretchCoachTemplates(exercise.id, "right");
      const left = getStretchCoachTemplates(exercise.id, "left");

      for (const joint of STRETCH_COACH_JOINTS) {
        expect(left.start[joint].x).toBeCloseTo(1 - right.start[joint].x);
        expect(left.start[joint].y).toBeCloseTo(right.start[joint].y);
        expect(left.target[joint].x).toBeCloseTo(1 - right.target[joint].x);
        expect(left.target[joint].y).toBeCloseTo(right.target[joint].y);
      }
    }
  });
});
