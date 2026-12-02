import { Platform } from "react-native";
import { t } from "@/const/translations";
import type { Alarm } from "../alarm.types";
import { NativeAlarmKit } from "./nativeAlarmKit";

const MISSION_GUARD_ALARM_KIT_ID = "A41A5B0B-6E72-4A3A-9D11-7A9D4B37C501";
const MISSION_GUARD_DELAY_MS = 5_000;

let operationQueue: Promise<void> = Promise.resolve();

function enqueue(operation: () => Promise<void>) {
  operationQueue = operationQueue.catch(() => {}).then(operation);
  return operationQueue;
}

async function cancelScheduledGuard() {
  await NativeAlarmKit.cancel(MISSION_GUARD_ALARM_KIT_ID).catch(() => {});
}

export function armMissionGuardAlarm(alarm: Alarm) {
  return enqueue(async () => {
    if (Platform.OS !== "ios" || !(await NativeAlarmKit.isAvailable())) return;

    const authorizationStatus = await NativeAlarmKit.getAuthorizationStatus();
    if (authorizationStatus !== "granted") return;

    await cancelScheduledGuard();

    const fireDate = new Date(Date.now() + MISSION_GUARD_DELAY_MS);

    await NativeAlarmKit.schedule({
      appAlarmId: alarm.id,
      alarmKitId: MISSION_GUARD_ALARM_KIT_ID,
      hour: fireDate.getHours(),
      minute: fireDate.getMinutes(),
      repeatDays: [],
      soundName: alarm.soundName,
      title: t("alarmNotificationTitle"),
      fireTimestampMs: fireDate.getTime(),
      nextFireDateISO: fireDate.toISOString(),
    });

    console.info("[MissionGuard] AlarmKit guard armed", {
      alarmId: alarm.id,
      fireDateISO: fireDate.toISOString(),
    });
  });
}

export function cancelMissionGuardAlarm() {
  return enqueue(async () => {
    if (Platform.OS !== "ios") return;

    await cancelScheduledGuard();
    console.info("[MissionGuard] AlarmKit guard cancelled");
  });
}
