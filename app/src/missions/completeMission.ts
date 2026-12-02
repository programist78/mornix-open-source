import { createOneAlarmStatisticMutation } from "@/api/createOneAlarmStatistic";
import type { CreateOneAlarmStatisticInput } from "@/api/createOneAlarmStatistic";
import { dismissAlarmMutation } from "@/api/dismissAlarm";
import {
  AlarmStatistic,
  cacheAlarmStatisticForDate,
} from "@/api/getOneAlarmStatistic";
import type { Alarm } from "@/src/alarm/alarm.types";
import { cancelMissionGuardAlarm } from "@/src/alarm/alarmKit/missionGuard";
import { dismissAlarm } from "@/src/alarm/alarmService";
import { AlarmStore } from "@/src/alarm/alarmStore";
import {
  clearActiveMissionSession,
  getActiveMissionSession,
} from "./sessionStore";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

type MissionRouter = {
  replace: (href: never) => void;
};

const BACKEND_DISMISS_SYNC_TIMEOUT_MS = 1200;

export async function completeMission(alarmId: string, router: MissionRouter) {
  const [alarm, session] = await Promise.all([
    AlarmStore.getById(alarmId),
    getActiveMissionSession(),
  ]);
  const completedAt = new Date();

  await clearActiveMissionSession();
  await Promise.all([
    dismissAlarm(alarmId),
    cancelMissionGuardAlarm(),
  ]);
  await waitForBackendDismissSync(alarmId);

  if (alarm) {
    const statisticInput = buildDismissStatisticInput(
      alarm,
      completedAt,
      session?.startedAtISO
    );
    const timezone =
      alarm.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";

    analytics.guard(() => {
      analytics.capture(ANALYTICS_EVENTS.missionCompleted, {
        mission_type: statisticInput.mission ?? "object-hunt",
        response_seconds: statisticInput.responseSeconds,
        alarm_type: alarm.type,
        mission_local_date: formatLocalDate(completedAt),
        mission_local_day_of_week: completedAt.getDay(),
      });
    });

    await cacheAlarmStatisticForDate(
      createLocalAlarmStatistic(statisticInput, completedAt),
      {
        createdAt: statisticInput.createdAt ?? completedAt.toISOString(),
        timezone,
      }
    ).catch((error) => {
      console.warn("Failed to cache alarm statistic", error);
    });

    syncDismissStatistic(statisticInput, timezone).catch((error) => {
      console.warn("Failed to create alarm statistic", error);
    });
  }

  router.replace("/(tabs)/home" as never);
}

async function waitForBackendDismissSync(alarmId: string) {
  const syncPromise = dismissAlarmMutation({ id: alarmId }).catch((error) => {
    console.warn("Failed to sync dismissed alarm to backend", error);
    return null;
  });
  const timeoutPromise = new Promise<null>((resolve) => {
    setTimeout(resolve, BACKEND_DISMISS_SYNC_TIMEOUT_MS);
  });

  await Promise.race([syncPromise, timeoutPromise]);
}

function buildDismissStatisticInput(
  alarm: Alarm,
  completedAt: Date,
  missionStartedAtISO?: string
): CreateOneAlarmStatisticInput {
  const wakeTimeMinutes = alarm.hour * 60 + alarm.minute;
  const responseStartedAt = getResponseStartedAt(alarm, missionStartedAtISO);
  const responseSeconds = Math.max(
    0,
    Math.round((completedAt.getTime() - responseStartedAt.getTime()) / 1000)
  );
  const mission = alarm.selectedMissionIds?.[0] ?? "object-hunt";

  return {
    wakeTimeMinutes,
    responseSeconds,
    mission,
    sound: alarm.soundName,
    createdAt: completedAt.toISOString(),
  };
}

async function syncDismissStatistic(
  input: CreateOneAlarmStatisticInput,
  timezone: string
) {
  const response = await createOneAlarmStatisticMutation({ input });
  const statistic = response.data?.createOneAlarmStatistic;

  if (!statistic) return;

  await cacheAlarmStatisticForDate(
    {
      ...statistic,
      mission: statistic.mission ?? null,
      sound: (statistic.sound ?? null) as AlarmStatistic["sound"],
    },
    {
      createdAt: statistic.createdAt,
      timezone,
    }
  );
}

function createLocalAlarmStatistic(
  input: CreateOneAlarmStatisticInput,
  completedAt: Date
): AlarmStatistic {
  const createdAt = input.createdAt ?? completedAt.toISOString();

  return {
    id: `local:${createdAt}`,
    userId: "local",
    wakeTimeMinutes: input.wakeTimeMinutes,
    responseSeconds: input.responseSeconds,
    mission: input.mission,
    sound: input.sound as AlarmStatistic["sound"],
    createdAt,
  };
}

function getResponseStartedAt(alarm: Alarm, missionStartedAtISO?: string) {
  const fireDate = parseISODate(alarm.nextFireDateISO);
  if (fireDate) return fireDate;

  return parseISODate(missionStartedAtISO) ?? new Date();
}

function parseISODate(value?: string | null) {
  if (!value) return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatLocalDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
