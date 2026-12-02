import { NativeAlarm } from "../nativeAlarm";
import type { Alarm } from "../alarm.types";
import { AlarmStore } from "../alarmStore";
import { getNextAlarmOccurrence } from "../getNextAlarmOccurrence";
import {
  cancelAlarmNotification,
  requestAlarmNotificationPermission,
  scheduleAlarmNotification,
} from "../alarmNotifications";
import { syncShutdownWarningState } from "../shutdownWarning";

async function scheduleNativePlaybackForNextEnabledAlarm() {
  const nextAlarm = await AlarmStore.getNextEnabledAlarm();

  await NativeAlarm.stopAlarm();

  if (!nextAlarm || !nextAlarm.nextFireDateISO) return;

  const fireTimestampMs = new Date(nextAlarm.nextFireDateISO).getTime();

  if (!Number.isFinite(fireTimestampMs) || fireTimestampMs <= Date.now()) {
    return;
  }

  await NativeAlarm.configureAudioSession();
  await NativeAlarm.scheduleNativePlayback(
    nextAlarm.id,
    fireTimestampMs,
    nextAlarm.soundName
  );
}

async function tryScheduleNotificationFallback(alarm: Alarm, fireDate: Date) {
  try {
    await cancelAlarmNotification(alarm.id).catch((error) => {
      console.warn("Failed to clear previous alarm notification", error);
    });
    await requestAlarmNotificationPermission();
    await scheduleAlarmNotification({
      alarm,
      fireDate,
    });
  } catch (error) {
    console.warn("Failed to schedule alarm notification fallback", error);
  }
}

export const legacyAlarmScheduler = {
  async schedule(alarm: Alarm, fromDate = new Date()) {
    const fireDate = getNextAlarmOccurrence(alarm, fromDate);

    if (!fireDate) {
      throw new Error("Could not calculate next alarm occurrence");
    }

    const updatedAlarm: Alarm = {
      ...alarm,
      enabled: true,
      nextFireDateISO: fireDate.toISOString(),
      updatedAtISO: new Date().toISOString(),
    };

    const previousAlarm = await AlarmStore.getById(updatedAlarm.id);

    await AlarmStore.upsert(updatedAlarm);

    try {
      await scheduleNativePlaybackForNextEnabledAlarm();
    } catch (error) {
      if (previousAlarm) {
        await AlarmStore.upsert(previousAlarm);
      } else {
        await AlarmStore.remove(updatedAlarm.id);
      }

      await scheduleNativePlaybackForNextEnabledAlarm().catch((restoreError) => {
        console.warn(
          "Failed to restore previous native alarm schedule",
          restoreError
        );
      });

      throw error;
    }

    await tryScheduleNotificationFallback(updatedAlarm, fireDate);
    await syncShutdownWarningState().catch((error) => {
      console.warn("Failed to sync shutdown warning after alarm schedule", error);
    });

    return updatedAlarm;
  },

  async cancel(alarmId: string) {
    const alarm = await AlarmStore.getById(alarmId);

    await cancelAlarmNotification(alarmId).catch((error) => {
      console.warn("Failed to cancel alarm notification", error);
    });

    if (!alarm) return;

    await AlarmStore.upsert({
      ...alarm,
      enabled: false,
      nextFireDateISO: null,
      updatedAtISO: new Date().toISOString(),
    });

    await scheduleNativePlaybackForNextEnabledAlarm().catch((error) => {
      console.warn(
        "Failed to refresh native alarm schedule after cancellation",
        error
      );
    });
    await syncShutdownWarningState().catch((error) => {
      console.warn(
        "Failed to sync shutdown warning after alarm cancellation",
        error
      );
    });
  },

  async delete(alarmId: string) {
    await cancelAlarmNotification(alarmId).catch((error) => {
      console.warn("Failed to cancel alarm notification before deletion", error);
    });

    await AlarmStore.remove(alarmId);

    await scheduleNativePlaybackForNextEnabledAlarm().catch((error) => {
      console.warn(
        "Failed to refresh native alarm schedule after deletion",
        error
      );
    });
    await syncShutdownWarningState().catch((error) => {
      console.warn("Failed to sync shutdown warning after alarm deletion", error);
    });
  },

  async clearAll() {
    const alarms = await AlarmStore.getAll();

    await NativeAlarm.stopAlarm().catch((error) => {
      console.warn("Failed to stop native alarm during logout", error);
    });

    await Promise.all(
      alarms.map((alarm) =>
        cancelAlarmNotification(alarm.id).catch((error) => {
          console.warn(
            "Failed to cancel alarm notification during logout",
            error
          );
        })
      )
    );

    await AlarmStore.clear();
    await syncShutdownWarningState().catch((error) => {
      console.warn("Failed to sync shutdown warning after clearing alarms", error);
    });
  },

  async stopAlert(alarmId?: string) {
    await NativeAlarm.stopAlarm();

    if (!alarmId) return;

    await cancelAlarmNotification(alarmId).catch((error) => {
      console.warn("Failed to cancel alarm notification during dismiss", error);
    });
  },

  async refreshAlarmRuntimeState() {
    try {
      await scheduleNativePlaybackForNextEnabledAlarm();
    } finally {
      await syncShutdownWarningState();
    }
  },
};
