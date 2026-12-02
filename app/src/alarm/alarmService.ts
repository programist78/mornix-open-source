import type { Alarm } from "./alarm.types";
import { AlarmStore } from "./alarmStore";
import { getNextAlarmOccurrence } from "./getNextAlarmOccurrence";
import { AlarmScheduler } from "./scheduler/alarmScheduler";

/**
 * Public alarm service API.
 *
 * Engine selection is centralized in AlarmScheduler:
 * - AlarmKit on supported/authorized iOS versions.
 * - Legacy AVAudioPlayer + local notification fallback otherwise.
 */
export async function scheduleAlarm(alarm: Alarm, fromDate = new Date()) {
  return AlarmScheduler.schedule(alarm, fromDate);
}

export async function cancelAlarm(alarmId: string) {
  await AlarmScheduler.cancel(alarmId);
}

export async function deleteAlarm(alarmId: string) {
  await AlarmScheduler.delete(alarmId);
}

export async function clearAllAlarms() {
  await AlarmScheduler.clearAll();
}

export async function dismissAlarm(alarmId: string) {
  const alarm = await AlarmStore.getById(alarmId);

  await AlarmScheduler.dismiss(alarmId);

  if (!alarm) return;

  const isRepeating = alarm.repeatDays.length > 0;
  const dismissReferenceDate = new Date(Date.now() + 1000);
  const nextFireDate = isRepeating
    ? getNextAlarmOccurrence(alarm, dismissReferenceDate)
    : null;

  if (!nextFireDate) {
    await AlarmStore.upsert({
      ...alarm,
      enabled: false,
      nextFireDateISO: null,
      updatedAtISO: new Date().toISOString(),
    });
    const action = isRepeating ? "dismiss" : "one-time dismiss";
    await AlarmScheduler.reconcile().catch((error) => {
      console.warn(`Failed to refresh alarm runtime after ${action}`, error);
    });
    return;
  }

  await scheduleAlarm(
    {
      ...alarm,
      enabled: true,
      nextFireDateISO: nextFireDate.toISOString(),
      updatedAtISO: new Date().toISOString(),
    },
    dismissReferenceDate
  );
}

export async function refreshAlarmRuntimeState() {
  await AlarmScheduler.reconcile();
}
