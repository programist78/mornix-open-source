const { describe, expect, test } = require("bun:test");

const {
  DRINK_WATER_REQUIRED_SIPS,
  clampDrinkWaterSipCount,
  getDrinkWaterProgress,
  getNextDrinkWaterSipCount,
} = require("./drinkWater.ts");

describe("drink water mission", () => {
  test("clamps persisted sip counts", () => {
    expect(clampDrinkWaterSipCount(undefined)).toBe(0);
    expect(clampDrinkWaterSipCount(-4)).toBe(0);
    expect(clampDrinkWaterSipCount(1.6)).toBe(2);
    expect(clampDrinkWaterSipCount(9)).toBe(DRINK_WATER_REQUIRED_SIPS);
  });

  test("advances one sip at a time and stops at three", () => {
    expect(getNextDrinkWaterSipCount(0)).toBe(1);
    expect(getNextDrinkWaterSipCount(1)).toBe(2);
    expect(getNextDrinkWaterSipCount(2)).toBe(3);
    expect(getNextDrinkWaterSipCount(3)).toBe(3);
  });

  test("maps sip count to mission progress", () => {
    expect(getDrinkWaterProgress(0)).toBe(0);
    expect(getDrinkWaterProgress(1)).toBeCloseTo(1 / 3);
    expect(getDrinkWaterProgress(3)).toBe(1);
  });
});
