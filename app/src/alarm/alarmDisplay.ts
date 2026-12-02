import type { AlarmType } from "@/api/getAlarms";
import { findNextLocalAlarmTime } from "./getNextAlarmOccurrence";

const wakeDayByIndex: readonly AlarmType["wakeDays"][number][] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

export function formatAlarmTime(alarm: AlarmType) {
  const hour12 = alarm.targetWakeTimeHours % 12 || 12;
  const minutes = alarm.targetWakeTimeMinutes.toString().padStart(2, "0");
  return `${hour12}:${minutes}`;
}

export function getMeridiem(alarm: AlarmType) {
  return alarm.targetWakeTimeHours >= 12 ? "pm" : "am";
}

export function getAlarmTriggerDate(alarm: AlarmType, fromDate?: Date) {
  if (alarm.nextTriggerAtUtc) {
    const parsed = new Date(alarm.nextTriggerAtUtc);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  const activeDays = new Set(alarm.wakeDays);
  return findNextLocalAlarmTime(
    alarm.targetWakeTimeHours,
    alarm.targetWakeTimeMinutes,
    fromDate ?? new Date(),
    (weekday) => {
      const wakeDay = wakeDayByIndex[weekday];
      return wakeDay !== undefined && activeDays.has(wakeDay);
    },
  );
}

export function formatCountdown(diffMs: number) {
  if (diffMs <= 0) return "0m";

  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}
