import { Alarm } from "./alarm.types";
import { cancelAlarmNotification } from "./alarmNotifications";
import { AlarmStore } from "./alarmStore";
import { getNextAlarmOccurrence } from "./getNextAlarmOccurrence";
import { AlarmScheduler } from "./scheduler/alarmScheduler";

const SCHEDULE_TIME_TOLERANCE_MS = 1000;

let activeScheduleCheckPromise: Promise<void> | null = null;

export function ensureActiveAlarmSchedulesAreCurrent(
  recoveryDate = new Date()
) {
  if (activeScheduleCheckPromise) return activeScheduleCheckPromise;

  activeScheduleCheckPromise = checkActiveAlarmSchedules(recoveryDate);

  return activeScheduleCheckPromise.finally(() => {
    activeScheduleCheckPromise = null;
  });
}

export function recoverNextAlarmOnAppStart() {
  return ensureActiveAlarmSchedulesAreCurrent();
}

async function checkActiveAlarmSchedules(recoveryDate: Date) {
  const alarms = await AlarmStore.getAll();

  for (const alarm of alarms) {
    if (!alarm.enabled) continue;

    const storedFireDate = parseISODate(alarm.nextFireDateISO);
    const expectedFireDate = getNextAlarmOccurrence(alarm, recoveryDate);

    if (!expectedFireDate) {
      await disableUnrecoverableAlarm(alarm, recoveryDate);
      continue;
    }

    const hasExpiredOneTimeSchedule =
      alarm.repeatDays.length === 0 &&
      storedFireDate !== null &&
      storedFireDate.getTime() <= recoveryDate.getTime();

    if (hasExpiredOneTimeSchedule) {
      await disableUnrecoverableAlarm(alarm, recoveryDate);
      continue;
    }

    if (isCurrentSchedule(storedFireDate, expectedFireDate)) continue;

    await rescheduleAlarm(alarm, recoveryDate);
  }

  await AlarmScheduler.reconcile().catch((error) => {
    console.warn("Failed to refresh alarm runtime after recovery", error);
  });
}

async function rescheduleAlarm(alarm: Alarm, recoveryDate: Date) {
  await AlarmScheduler.schedule(alarm, recoveryDate).catch((error) => {
    console.warn(`Failed to reschedule stale alarm ${alarm.id}`, error);
  });
}

async function disableUnrecoverableAlarm(alarm: Alarm, recoveryDate: Date) {
  await AlarmStore.upsert({
    ...alarm,
    enabled: false,
    nextFireDateISO: null,
    updatedAtISO: recoveryDate.toISOString(),
  });

  await cancelAlarmNotification(alarm.id).catch((error) => {
    console.warn("Failed to cancel invalid alarm notification during recovery", error);
  });
}

function parseISODate(value: string | null) {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function isCurrentSchedule(storedFireDate: Date | null, expectedFireDate: Date) {
  if (!storedFireDate) return false;

  return (
    Math.abs(storedFireDate.getTime() - expectedFireDate.getTime()) <=
    SCHEDULE_TIME_TOLERANCE_MS
  );
}
