import { gql } from "@apollo/client";
import { QUERY } from "@/config/apollo";
import { AlarmStore } from "@/src/alarm/alarmStore";
import {
  AlarmType,
  createLocalAlarmFromAlarmType,
  createAlarmMutation,
  mapAlarmToAlarmType,
  type CreateAlarmInput,
} from "@/api/createAlarm";
import { flushPendingAlarmDeletes } from "@/api/deleteAlarm";
import type { WakeDayEnum } from "@/api/saveUserInfo";
import {
  normalizeConfigurableMissionId,
  type ConfigurableMissionId,
  type MissionSettings,
} from "@/src/missions/mission.types";
import {
  STRETCH_DEFAULT_DURATION_MN,
  WAKE_THE_SUN_DEFAULT_DIFFICULTY,
  WAKE_THE_SUN_DEFAULT_OBSTACLE_COUNT,
} from "@/src/missions/settings";
import { readCachedUserInfo } from "@/src/storage/offlineCache";
import { recoverNextAlarmOnAppStart } from "@/src/alarm/recoverAlarms";

export type { AlarmType } from "@/api/createAlarm";

export interface GetAlarmsResponse {
  getAlarms: AlarmType[];
}

export const GET_ALARMS = gql`
  query GetAlarms {
    getAlarms {
      id
      userId
      targetWakeTimeHours
      targetWakeTimeMinutes
      wakeDays
      timezone
      selectedMissionIds
      missionSettings {
        objectHunt {
          selectedObjectIds
        }
        wakeTheSun {
          difficulty
          obstacleCount
        }
        pushUps {
          pushUpCount
        }
        math {
          difficulty
          problemCount
        }
        stretch {
          stretchDurationMn
        }
        routine {
          selectedMissionIds
          missionSettings {
            objectHunt {
              selectedObjectIds
            }
            wakeTheSun {
              difficulty
              obstacleCount
            }
            pushUps {
              pushUpCount
            }
            math {
              difficulty
              problemCount
            }
            stretch {
              stretchDurationMn
            }
          }
        }
      }
      sound
      nextTriggerAtUtc
      enabled
      type
      createdAt
      updatedAt
    }
  }
`;

type CachedAlarmSeedUserInfo = {
  targetWakeTimeHours?: unknown;
  targetWakeTimeMinutes?: unknown;
  wakeDays?: unknown;
  timezone?: unknown;
  selectedMissionId?: unknown;
};

const VALID_WAKE_DAYS = new Set<WakeDayEnum>([
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
]);

let alarmRestorePromise: Promise<AlarmType | null> | null = null;

function isValidWakeDay(value: unknown): value is WakeDayEnum {
  return typeof value === "string" && VALID_WAKE_DAYS.has(value as WakeDayEnum);
}

function isValidHour(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 23
  );
}

function isValidMinute(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 59
  );
}

function createMissionSettings(
  missionId: ConfigurableMissionId
): MissionSettings {
  return {
    objectHunt:
      missionId === "object-hunt"
        ? {
            selectedObjectIds: [],
          }
        : null,
    wakeTheSun:
      missionId === "wake-the-sun"
        ? {
            difficulty: WAKE_THE_SUN_DEFAULT_DIFFICULTY,
            obstacleCount: WAKE_THE_SUN_DEFAULT_OBSTACLE_COUNT,
          }
        : null,
    pushUps:
      missionId === "push-ups"
        ? {
            pushUpCount: 15,
          }
        : null,
    math:
      missionId === "math"
        ? {
            difficulty: "VERY_EASY",
            problemCount: 10,
          }
        : null,
    stretch:
      missionId === "stretch"
        ? { stretchDurationMn: STRETCH_DEFAULT_DURATION_MN }
        : null,
    routine: null,
  };
}

function sortAlarmsByNextTrigger(alarms: AlarmType[]) {
  return [...alarms].sort((left, right) => {
    const leftTime = left.nextTriggerAtUtc
      ? new Date(left.nextTriggerAtUtc).getTime()
      : Number.POSITIVE_INFINITY;
    const rightTime = right.nextTriggerAtUtc
      ? new Date(right.nextTriggerAtUtc).getTime()
      : Number.POSITIVE_INFINITY;

    return leftTime - rightTime;
  });
}

async function syncBackendAlarmsToLocal(backendAlarms: AlarmType[]) {
  const localAlarms = await AlarmStore.getAll();

  if (backendAlarms.length === 0 && localAlarms.length > 0) {
    return;
  }

  if (backendAlarms.length === 0) {
    await AlarmStore.clear();
    return;
  }

  await AlarmStore.clear();

  for (const backendAlarm of backendAlarms) {
    const existingAlarm =
      localAlarms.find((alarm) => alarm.id === backendAlarm.id) ?? null;
    await AlarmStore.upsert(
      createLocalAlarmFromAlarmType(backendAlarm, existingAlarm)
    );
  }

  await recoverNextAlarmOnAppStart().catch((error) => {
    console.warn("Failed to recover backend alarms locally", error);
  });
}

async function getBackendAlarms() {
  try {
    const response = await QUERY<GetAlarmsResponse>({
      query: GET_ALARMS,
      fetchPolicy: "no-cache",
    });
    const graphQLErrors = (response as {
      errors?: readonly { message?: string }[];
    }).errors;

    if (graphQLErrors?.length) {
      console.warn(
        "Failed to load backend alarms; GraphQL errors:",
        graphQLErrors.map((error) => error.message).filter(Boolean)
      );
      return null;
    }

    return response.data?.getAlarms ?? null;
  } catch (error) {
    console.warn("Failed to load backend alarms; using local alarms", error);
    return null;
  }
}

async function restoreAlarmFromCachedUserInfo() {
  if (alarmRestorePromise) return alarmRestorePromise;

  alarmRestorePromise = (async () => {
    const cachedUserInfo =
      await readCachedUserInfo<CachedAlarmSeedUserInfo>();

    if (
      !cachedUserInfo ||
      !isValidHour(cachedUserInfo.targetWakeTimeHours) ||
      !isValidMinute(cachedUserInfo.targetWakeTimeMinutes)
    ) {
      return null;
    }

    const wakeDays = Array.isArray(cachedUserInfo.wakeDays)
      ? cachedUserInfo.wakeDays.filter(isValidWakeDay)
      : [];
    const missionId = normalizeConfigurableMissionId(
      typeof cachedUserInfo.selectedMissionId === "string"
        ? cachedUserInfo.selectedMissionId
        : null
    );
    const timezone =
      typeof cachedUserInfo.timezone === "string"
        ? cachedUserInfo.timezone
        : Intl.DateTimeFormat().resolvedOptions().timeZone;
    const input: CreateAlarmInput = {
      targetWakeTimeHours: cachedUserInfo.targetWakeTimeHours,
      targetWakeTimeMinutes: cachedUserInfo.targetWakeTimeMinutes,
      wakeDays,
      timezone,
      selectedMissionIds: [missionId],
      missionSettings: createMissionSettings(missionId),
      sound: "CLASSIC",
      nextTriggerAtUtc: null,
      enabled: true,
      type: wakeDays.length > 0 ? "SCHEDULED" : "ONE_TIME",
    };

    try {
      return (await createAlarmMutation({ input })).data.createAlarm;
    } catch (error) {
      console.warn("Failed to restore alarm from cached user info", error);
      return null;
    }
  })();

  try {
    return await alarmRestorePromise;
  } finally {
    alarmRestorePromise = null;
  }
}

export const getAlarmsQuery = async () => {
  const backendAlarms = await getBackendAlarms();

  if (backendAlarms) {
    const pendingDeleteIds = await flushPendingAlarmDeletes();
    const pendingDeleteIdSet = new Set(pendingDeleteIds);
    const visibleBackendAlarms = backendAlarms.filter(
      (alarm) => !pendingDeleteIdSet.has(alarm.id)
    );

    await syncBackendAlarmsToLocal(visibleBackendAlarms);

    if (visibleBackendAlarms.length > 0) {
      const synchronizedAlarms = await AlarmStore.getAll();

      return {
        data: {
          getAlarms: sortAlarmsByNextTrigger(
            synchronizedAlarms.map(mapAlarmToAlarmType)
          ),
        },
      };
    }
  }

  let alarms = await AlarmStore.getAll();

  if (alarms.length === 0) {
    const restoredAlarm = await restoreAlarmFromCachedUserInfo();

    if (restoredAlarm) {
      return {
        data: {
          getAlarms: [restoredAlarm],
        },
      };
    }

    alarms = await AlarmStore.getAll();
  }

  return {
    data: {
      getAlarms: sortAlarmsByNextTrigger(alarms.map(mapAlarmToAlarmType)),
    },
  };
};

export const getCachedAlarmsQuery = async () => {
  const alarms = await AlarmStore.getAll();

  return {
    data: {
      getAlarms: sortAlarmsByNextTrigger(alarms.map(mapAlarmToAlarmType)),
    },
  };
};
