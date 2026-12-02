import * as Notifications from "expo-notifications";
import { t } from "@/const/translations";
import { Alarm } from "./alarm.types";

function getNotificationSoundFileName(alarm: Alarm) {
  return `${alarm.soundName.toLowerCase()}.wav`;
}

export async function requestAlarmNotificationPermission() {
  const existingPermission = await Notifications.getPermissionsAsync();

  if (existingPermission.granted) return;

  const result = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: true,
      allowSound: true,
    },
  });

  if (!result.granted) {
    throw new Error("Notification permission was not granted");
  }
}

export async function scheduleAlarmNotification(params: {
  alarm: Alarm;
  fireDate: Date;
}) {
  const { alarm, fireDate } = params;

  await Notifications.scheduleNotificationAsync({
    identifier: alarm.id,
    content: {
      title: t("alarmNotificationTitle"),
      body: t("alarmNotificationBody"),
      sound: getNotificationSoundFileName(alarm),
      interruptionLevel: "timeSensitive",
      data: {
        alarmId: alarm.id,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: fireDate,
    },
  });
}

export async function cancelAlarmNotification(alarmId: string) {
  await Notifications.cancelScheduledNotificationAsync(alarmId);
}
