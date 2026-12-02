import { Alarm } from "./alarm.types";

export function getNextAlarmOccurrence(alarm: Alarm, fromDate = new Date()) {
  const now = fromDate;

  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = new Date(now);

    candidate.setDate(now.getDate() + offset);
    candidate.setHours(alarm.hour, alarm.minute, 0, 0);

    const day = candidate.getDay();
    const isRepeatAlarm = alarm.repeatDays.length > 0;
    const isAllowedDay = !isRepeatAlarm || alarm.repeatDays.includes(day);

    if (isAllowedDay && candidate.getTime() > now.getTime()) {
      return candidate;
    }
  }

  return null;
}
