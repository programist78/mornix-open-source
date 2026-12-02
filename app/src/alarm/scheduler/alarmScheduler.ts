import { Platform } from "react-native";
import type { Alarm } from "../alarm.types";
import { NativeAlarmKit } from "../alarmKit/nativeAlarmKit";
import {
  cancelShutdownWarning,
  syncShutdownWarningState,
} from "../shutdownWarning";
import { alarmKitScheduler } from "./alarmKitScheduler";
import { legacyAlarmScheduler } from "./legacyAlarmScheduler";

export type AlarmEngine = "alarmkit" | "legacy";

export type AlarmSchedulerCapability = {
  engine: AlarmEngine;
  alarmKitAvailable: boolean;
  alarmKitAuthorized: boolean;
  alarmKitStatus: "granted" | "denied" | "undetermined" | "unavailable";
};

function legacyCapability(): AlarmSchedulerCapability {
  return {
    engine: "legacy",
    alarmKitAvailable: false,
    alarmKitAuthorized: false,
    alarmKitStatus: "unavailable",
  };
}

async function getCapability(): Promise<AlarmSchedulerCapability> {
  if (Platform.OS !== "ios") {
    return legacyCapability();
  }

  const [alarmKitAvailable, alarmKitStatus] = await Promise.all([
    NativeAlarmKit.isAvailable(),
    NativeAlarmKit.getAuthorizationStatus(),
  ]);
  const alarmKitAuthorized = alarmKitStatus === "granted";

  return {
    engine: alarmKitAvailable && alarmKitAuthorized ? "alarmkit" : "legacy",
    alarmKitAvailable,
    alarmKitAuthorized,
    alarmKitStatus,
  };
}

export const AlarmScheduler = {
  getCapability,

  async requestPermission(): Promise<AlarmSchedulerCapability> {
    if (Platform.OS === "ios" && (await NativeAlarmKit.isAvailable())) {
      await NativeAlarmKit.requestAuthorization();
    }

    return getCapability();
  },

  async schedule(alarm: Alarm, fromDate = new Date()) {
    const capability = await getCapability();

    if (capability.engine === "alarmkit") {
      logScheduleFlow(alarm.id, capability);

      try {
        return await alarmKitScheduler.schedule(alarm, fromDate);
      } catch (error) {
        console.warn("AlarmKit scheduling failed; falling back to legacy", error);
        logScheduleFlow(alarm.id, capability, "legacy");
      }
    } else {
      logScheduleFlow(alarm.id, capability);
    }

    await alarmKitScheduler.cancelSystemAlarm(alarm.id).catch((error) => {
      console.warn("Failed to cancel stale AlarmKit alarm before legacy scheduling", error);
    });

    return legacyAlarmScheduler.schedule(alarm, fromDate);
  },

  async cancel(alarmId: string) {
    const capability = await getCapability();

    if (capability.engine === "alarmkit") {
      await alarmKitScheduler.cancel(alarmId);
      return;
    }

    await alarmKitScheduler.cancelSystemAlarm(alarmId).catch((error) => {
      console.warn("Failed to cancel stale AlarmKit alarm", error);
    });
    await legacyAlarmScheduler.cancel(alarmId);
  },

  async delete(alarmId: string) {
    const capability = await getCapability();

    if (capability.engine === "alarmkit") {
      await alarmKitScheduler.delete(alarmId);
      return;
    }

    await alarmKitScheduler.cancelSystemAlarm(alarmId).catch((error) => {
      console.warn("Failed to cancel stale AlarmKit alarm before deletion", error);
    });
    await legacyAlarmScheduler.delete(alarmId);
  },

  async dismiss(alarmId: string) {
    await Promise.allSettled([
      alarmKitScheduler.stopAlert(alarmId),
      legacyAlarmScheduler.stopAlert(alarmId),
    ]);
  },

  async clearAll() {
    await alarmKitScheduler.cancelAllSystemAlarms().catch((error) => {
      console.warn("Failed to clear AlarmKit alarms", error);
    });
    await legacyAlarmScheduler.clearAll();
  },

  async reconcile() {
    const capability = await getCapability();

    if (capability.engine === "alarmkit") {
      await alarmKitScheduler.reconcile();
      return;
    }

    await alarmKitScheduler.cancelAllSystemAlarms().catch((error) => {
      console.warn("Failed to cancel stale AlarmKit alarms during reconcile", error);
    });
    await legacyAlarmScheduler.refreshAlarmRuntimeState();
  },

  async syncForegroundState() {
    const capability = await getCapability();

    if (capability.engine === "alarmkit") {
      await cancelShutdownWarning();
      return;
    }

    await syncShutdownWarningState();
  },

  consumePendingAction: () => NativeAlarmKit.consumePendingAction(),
};

function logScheduleFlow(
  alarmId: string,
  capability: AlarmSchedulerCapability,
  engine: AlarmEngine = capability.engine
) {
  console.info("[AlarmScheduler] Schedule flow selected", {
    alarmId,
    engine,
    alarmKitAvailable: capability.alarmKitAvailable,
    alarmKitStatus: capability.alarmKitStatus,
  });
}
