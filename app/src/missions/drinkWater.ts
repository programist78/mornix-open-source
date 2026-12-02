export const DRINK_WATER_REQUIRED_SIPS = 3;

export function clampDrinkWaterSipCount(value: number | undefined) {
  if (!Number.isFinite(value)) return 0;

  return Math.min(
    DRINK_WATER_REQUIRED_SIPS,
    Math.max(0, Math.round(value ?? 0))
  );
}

export function getNextDrinkWaterSipCount(value: number | undefined) {
  return Math.min(
    DRINK_WATER_REQUIRED_SIPS,
    clampDrinkWaterSipCount(value) + 1
  );
}

export function getDrinkWaterProgress(value: number | undefined) {
  return clampDrinkWaterSipCount(value) / DRINK_WATER_REQUIRED_SIPS;
}
