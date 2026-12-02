import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { t } from "@/const/translations";
import { NativeAlarm } from "./nativeAlarm";
import { AlarmStore } from "./alarmStore";

const SHUTDOWN_WARNING_NOTIFICATION_ID = "mornix:shutdown-warning:v1";
const SHUTDOWN_WARNING_DELAY_SECONDS = 15;

async function hasEnabledAlarm() {
  const alarms = await AlarmStore.getAll();

  return alarms.some((alarm) => alarm.enabled);
}

export async function cancelShutdownWarning() {
  const cancellations: Promise<unknown>[] = [
    Notifications.cancelScheduledNotificationAsync(
      SHUTDOWN_WARNING_NOTIFICATION_ID
    ),
  ];

  if (Platform.OS === "ios") {
    cancellations.push(
      NativeAlarm.cancelShutdownWarning(SHUTDOWN_WARNING_NOTIFICATION_ID)
    );
  }

  await Promise.allSettled(cancellations);
}

export async function cancelShutdownWarningIfNoEnabledAlarms() {
  if (await hasEnabledAlarm()) return;

  await cancelShutdownWarning();
}

async function configureNativeShutdownWarning(isEnabled: boolean) {
  if (Platform.OS !== "ios") {
    return;
  }

  await NativeAlarm.configureShutdownWarning(
    SHUTDOWN_WARNING_NOTIFICATION_ID,
    t("shutdownWarningTitle"),
    t("shutdownWarningBody"),
    SHUTDOWN_WARNING_DELAY_SECONDS,
    isEnabled
  );
}

export async function syncShutdownWarningState() {
  if (!(await hasEnabledAlarm())) {
    await cancelShutdownWarning();
    return;
  }

  const permission = await Notifications.getPermissionsAsync();

  if (!permission.granted) {
    await cancelShutdownWarning();
    return;
  }

  await configureNativeShutdownWarning(true);
}

export async function armShutdownWarningIfNeeded() {
  await syncShutdownWarningState();
}
