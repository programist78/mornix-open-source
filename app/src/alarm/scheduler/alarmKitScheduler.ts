import { t } from "@/const/translations";
import { cancelAlarmNotification } from "../alarmNotifications";
import type { Alarm } from "../alarm.types";
import { AlarmStore } from "../alarmStore";
import {
  AlarmKitStore,
  createAlarmKitScheduledHash,
} from "../alarmKit/alarmKitStore";
import { cancelMissionGuardAlarm } from "../alarmKit/missionGuard";
import { NativeAlarmKit } from "../alarmKit/nativeAlarmKit";
import { getNextAlarmOccurrence } from "../getNextAlarmOccurrence";
import { NativeAlarm } from "../nativeAlarm";
import { cancelShutdownWarning } from "../shutdownWarning";

async function cancelMappedAlarmKitAlarm(appAlarmId: string) {
  const mapping = await AlarmKitStore.getByAlarmId(appAlarmId);

  if (!mapping) return;

  await NativeAlarmKit.cancel(mapping.alarmKitId).catch((error) => {
    console.warn("Failed to cancel AlarmKit alarm", error);
  });
  await AlarmKitStore.removeByAlarmId(appAlarmId);
}

async function cancelAllMappedAlarmKitAlarms() {
  const mappings = await AlarmKitStore.getAll();

  await Promise.all(
    mappings.map((mapping) =>
      NativeAlarmKit.cancel(mapping.alarmKitId).catch((error) => {
        console.warn("Failed to cancel mapped AlarmKit alarm", error);
      })
    )
  );
  await cancelMissionGuardAlarm().catch((error) => {
    console.warn("Failed to cancel AlarmKit mission guard alarm", error);
  });
  await AlarmKitStore.clear();
}

async function disableLegacyRuntimeForAlarm(alarmId: string) {
  await Promise.allSettled([
    cancelAlarmNotification(alarmId),
    NativeAlarm.stopAlarm(),
    cancelShutdownWarning(),
  ]);
}

export const alarmKitScheduler = {
  async schedule(alarm: Alarm, fromDate = new Date()) {
    const fireDate = getNextAlarmOccurrence(alarm, fromDate);

    if (!fireDate) {
      throw new Error("Could not calculate next AlarmKit occurrence");
    }

    const updatedAlarm: Alarm = {
      ...alarm,
      enabled: true,
      nextFireDateISO: fireDate.toISOString(),
      updatedAtISO: new Date().toISOString(),
    };
    const scheduledHash = createAlarmKitScheduledHash(updatedAlarm);
    const existingMapping = await AlarmKitStore.getByAlarmId(updatedAlarm.id);

    if (existingMapping?.scheduledHash === scheduledHash) {
      await AlarmStore.upsert(updatedAlarm);
      await disableLegacyRuntimeForAlarm(updatedAlarm.id);
      return updatedAlarm;
    }

    if (existingMapping) {
      await NativeAlarmKit.cancel(existingMapping.alarmKitId).catch((error) => {
        console.warn("Failed to cancel stale AlarmKit alarm", error);
      });
      await AlarmKitStore.removeByAlarmId(updatedAlarm.id);
    }

    const result = await NativeAlarmKit.schedule({
      appAlarmId: updatedAlarm.id,
      hour: updatedAlarm.hour,
      minute: updatedAlarm.minute,
      repeatDays: updatedAlarm.repeatDays,
      soundName: updatedAlarm.soundName,
      title: t("alarmNotificationTitle"),
      fireTimestampMs: fireDate.getTime(),
      nextFireDateISO: fireDate.toISOString(),
    });

    await AlarmKitStore.upsert({
      appAlarmId: updatedAlarm.id,
      alarmKitId: result.alarmKitId,
      scheduledHash,
      updatedAtISO: new Date().toISOString(),
    });
    await AlarmStore.upsert(updatedAlarm);
    await disableLegacyRuntimeForAlarm(updatedAlarm.id);

    return updatedAlarm;
  },

  async cancel(alarmId: string) {
    await cancelMappedAlarmKitAlarm(alarmId);
    await cancelAlarmNotification(alarmId).catch((error) => {
      console.warn("Failed to cancel alarm notification", error);
    });

    const alarm = await AlarmStore.getById(alarmId);

    if (!alarm) return;

    await AlarmStore.upsert({
      ...alarm,
      enabled: false,
      nextFireDateISO: null,
      updatedAtISO: new Date().toISOString(),
    });
    await cancelShutdownWarning().catch((error) => {
      console.warn("Failed to cancel shutdown warning after AlarmKit cancel", error);
    });
  },

  async delete(alarmId: string) {
    await cancelMappedAlarmKitAlarm(alarmId);
    await cancelAlarmNotification(alarmId).catch((error) => {
      console.warn("Failed to cancel alarm notification before deletion", error);
    });
    await AlarmStore.remove(alarmId);
    await cancelShutdownWarning().catch((error) => {
      console.warn("Failed to cancel shutdown warning after AlarmKit deletion", error);
    });
  },

  async clearAll() {
    const alarms = await AlarmStore.getAll();

    await cancelAllMappedAlarmKitAlarms();
    await Promise.all(
      alarms.map((alarm) =>
        cancelAlarmNotification(alarm.id).catch((error) => {
          console.warn(
            "Failed to cancel AlarmKit notification side effect",
            error
          );
        })
      )
    );
    await AlarmStore.clear();
    await cancelShutdownWarning().catch((error) => {
      console.warn("Failed to cancel shutdown warning after AlarmKit clear", error);
    });
  },

  async cancelSystemAlarm(alarmId: string) {
    await cancelMappedAlarmKitAlarm(alarmId);
  },

  async cancelAllSystemAlarms() {
    await cancelAllMappedAlarmKitAlarms();
  },

  async stopAlert(alarmId?: string) {
    if (!alarmId) return;

    const mapping = await AlarmKitStore.getByAlarmId(alarmId);

    if (!mapping) return;

    await NativeAlarmKit.stop(mapping.alarmKitId).catch((error) => {
      console.warn("Failed to stop AlarmKit alert", error);
    });
  },

  async reconcile() {
    const [alarms, mappings] = await Promise.all([
      AlarmStore.getAll(),
      AlarmKitStore.getAll(),
    ]);
    const alarmById = new Map(alarms.map((alarm) => [alarm.id, alarm]));

    for (const mapping of mappings) {
      const alarm = alarmById.get(mapping.appAlarmId);

      if (!alarm?.enabled) {
        await cancelMappedAlarmKitAlarm(mapping.appAlarmId);
      }
    }

    for (const alarm of alarms) {
      if (!alarm.enabled) continue;

      await alarmKitScheduler.schedule(alarm).catch((error) => {
        console.warn("Failed to reconcile AlarmKit alarm", error);
      });
    }

    await cancelShutdownWarning().catch((error) => {
      console.warn("Failed to cancel shutdown warning during AlarmKit reconcile", error);
    });
  },
};
