import type { Alarm } from "./alarm.types";

export function findNextLocalAlarmTime(
  hour: number,
  minute: number,
  fromDate: Date,
  allowsDay: (weekday: number) => boolean,
): Date | null {
  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = new Date(fromDate);
    candidate.setDate(fromDate.getDate() + offset);
    candidate.setHours(hour, minute, 0, 0);

    if (allowsDay(candidate.getDay()) && candidate.getTime() > fromDate.getTime()) {
      return candidate;
    }
  }

  return null;
}

export function getNextAlarmOccurrence(alarm: Alarm, fromDate = new Date()) {
  return findNextLocalAlarmTime(
    alarm.hour,
    alarm.minute,
    fromDate,
    (weekday) => alarm.repeatDays.length === 0 || alarm.repeatDays.includes(weekday),
  );
}
