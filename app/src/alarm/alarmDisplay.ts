import type { AlarmType } from "@/api/getAlarms";

export function formatAlarmTime(alarm: AlarmType) {
  const hour12 = alarm.targetWakeTimeHours % 12 || 12;
  const minutes = alarm.targetWakeTimeMinutes.toString().padStart(2, "0");
  return `${hour12}:${minutes}`;
}

export function getMeridiem(alarm: AlarmType) {
  return alarm.targetWakeTimeHours >= 12 ? "pm" : "am";
}

export function getAlarmTriggerDate(alarm: AlarmType) {
  if (alarm.nextTriggerAtUtc) {
    const parsed = new Date(alarm.nextTriggerAtUtc);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  const activeDays = new Set(alarm.wakeDays);
  const now = new Date();
  const dayIndexByWakeDay = {
    SUNDAY: 0,
    MONDAY: 1,
    TUESDAY: 2,
    WEDNESDAY: 3,
    THURSDAY: 4,
    FRIDAY: 5,
    SATURDAY: 6,
  } as const;

  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = new Date(now);
    candidate.setDate(now.getDate() + offset);
    candidate.setHours(alarm.targetWakeTimeHours, alarm.targetWakeTimeMinutes, 0, 0);

    const wakeDay = Object.entries(dayIndexByWakeDay).find(
      ([, index]) => index === candidate.getDay()
    )?.[0];

    if (!wakeDay || !activeDays.has(wakeDay as AlarmType["wakeDays"][number])) continue;
    if (candidate.getTime() <= now.getTime()) continue;

    return candidate;
  }

  return null;
}

export function formatCountdown(diffMs: number) {
  if (diffMs <= 0) return "0m";

  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}
