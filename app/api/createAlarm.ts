import { gql } from "@apollo/client";
import { WakeDayEnum } from "@/api/saveUserInfo";
import { MUTATE } from "@/config/apollo";
import {
  Alarm,
  AlarmScheduleType,
  AlarmSoundName,
} from "@/src/alarm/alarm.types";
import { AlarmStore } from "@/src/alarm/alarmStore";
import { cancelAlarmNotification } from "@/src/alarm/alarmNotifications";
import { scheduleAlarm } from "@/src/alarm/alarmService";
import type {
  MathMissionDifficulty,
  MissionSettings,
  ObjectHuntMissionSettings,
  PushUpsMissionSettings,
  MathMissionSettings,
  MissionSettingsForRoutine,
  RoutineMissionSettings,
  StretchMissionSettings,
  WakeTheSunMissionSettings,
} from "@/src/missions/mission.types";
import { generateId } from "@/utils/generateId";

export type AlarmSound = AlarmSoundName;

export type AlarmTypeEnum = AlarmScheduleType;

export type {
  MathMissionDifficulty,
  ObjectHuntMissionSettings,
  PushUpsMissionSettings,
  MathMissionSettings,
  MissionSettingsForRoutine,
  RoutineMissionSettings,
  StretchMissionSettings,
  WakeTheSunMissionSettings,
  MissionSettings,
};

export interface AlarmType {
  id: string;
  userId: string;
  targetWakeTimeHours: number;
  targetWakeTimeMinutes: number;
  wakeDays: WakeDayEnum[];
  timezone: string;
  selectedMissionIds: string[];
  missionSettings: MissionSettings | null;
  sound: AlarmSound;
  nextTriggerAtUtc: string | null;
  enabled: boolean;
  type: AlarmTypeEnum;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAlarmInput {
  targetWakeTimeHours: number;
  targetWakeTimeMinutes: number;
  wakeDays: WakeDayEnum[];
  timezone: string;
  selectedMissionIds: string[];
  missionSettings?: MissionSettings;
  sound: AlarmSound;
  nextTriggerAtUtc: string | null;
  enabled: boolean;
  type: AlarmTypeEnum;
}

export interface CreateAlarmVariables {
  input: CreateAlarmInput;
}

export interface CreateAlarmResponse {
  createAlarm: AlarmType;
}

export const CREATE_ALARM = gql`
  mutation CreateAlarm($input: CreateAlarmInput!) {
    createAlarm(input: $input) {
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

const LOCAL_USER_ID = "local-device";

const WAKE_DAY_TO_INDEX: Record<WakeDayEnum, number> = {
  SUNDAY: 0,
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
};

const INDEX_TO_WAKE_DAY: WakeDayEnum[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

export function createLocalAlarmFromInput(
  input: CreateAlarmInput,
  id = generateId("alarm"),
  existingAlarm?: Alarm | null
): Alarm {
  const nowISO = new Date().toISOString();
  const repeatDays =
    input.type === "SCHEDULED"
      ? input.wakeDays.map((day) => WAKE_DAY_TO_INDEX[day])
      : [];

  return {
    id,
    enabled: input.enabled,
    hour: input.targetWakeTimeHours,
    minute: input.targetWakeTimeMinutes,
    repeatDays,
    soundName: input.sound,
    nextFireDateISO: input.nextTriggerAtUtc,
    createdAtISO: existingAlarm?.createdAtISO ?? nowISO,
    updatedAtISO: nowISO,
    userId: existingAlarm?.userId ?? LOCAL_USER_ID,
    timezone: input.timezone,
    selectedMissionIds: input.selectedMissionIds,
    missionSettings: input.missionSettings ?? {
      objectHunt: null,
      wakeTheSun: null,
      pushUps: null,
      math: null,
      stretch: null,
      routine: null,
    },
    type: input.type,
  };
}

export function mapAlarmToAlarmType(alarm: Alarm): AlarmType {
  const type =
    alarm.type ?? (alarm.repeatDays.length > 0 ? "SCHEDULED" : "ONE_TIME");

  return {
    id: alarm.id,
    userId: alarm.userId ?? LOCAL_USER_ID,
    targetWakeTimeHours: alarm.hour,
    targetWakeTimeMinutes: alarm.minute,
    wakeDays:
      type === "SCHEDULED"
        ? alarm.repeatDays
            .map((day) => INDEX_TO_WAKE_DAY[day])
            .filter((day): day is WakeDayEnum => Boolean(day))
        : [],
    timezone: alarm.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    selectedMissionIds: alarm.selectedMissionIds ?? ["object-hunt"],
    missionSettings: (alarm.missionSettings as MissionSettings | null) ?? null,
    sound: alarm.soundName,
    nextTriggerAtUtc: alarm.nextFireDateISO,
    enabled: alarm.enabled,
    type,
    createdAt: alarm.createdAtISO,
    updatedAt: alarm.updatedAtISO,
  };
}

export function createLocalAlarmFromAlarmType(
  alarm: AlarmType,
  existingAlarm?: Alarm | null
): Alarm {
  const localAlarm = createLocalAlarmFromInput(
    {
      targetWakeTimeHours: alarm.targetWakeTimeHours,
      targetWakeTimeMinutes: alarm.targetWakeTimeMinutes,
      wakeDays: alarm.wakeDays,
      timezone: alarm.timezone,
      selectedMissionIds: alarm.selectedMissionIds,
      missionSettings: alarm.missionSettings ?? undefined,
      sound: alarm.sound,
      nextTriggerAtUtc: alarm.nextTriggerAtUtc,
      enabled: alarm.enabled,
      type: alarm.type,
    },
    alarm.id,
    existingAlarm
  );

  return {
    ...localAlarm,
    userId: alarm.userId,
    createdAtISO: alarm.createdAt,
    updatedAtISO: alarm.updatedAt,
  };
}

export const createAlarmMutation = async (variables: CreateAlarmVariables) => {
  const alarm = createLocalAlarmFromInput(variables.input);
  const disabledAlarm = {
    ...alarm,
    enabled: false,
    nextFireDateISO: null,
  };
  const persistedAlarm = variables.input.enabled
    ? await scheduleAlarm(alarm)
    : (await AlarmStore.upsert(disabledAlarm), disabledAlarm);
  const localAlarm = mapAlarmToAlarmType(persistedAlarm);

  const backendAlarm = await syncCreateAlarmToBackend({
    input: {
      ...variables.input,
      nextTriggerAtUtc: localAlarm.nextTriggerAtUtc,
    },
  });

  if (backendAlarm) {
    const syncedAlarm = await replaceLocalAlarmWithBackendAlarm(
      localAlarm.id,
      backendAlarm,
      persistedAlarm
    );

    return {
      data: {
        createAlarm: mapAlarmToAlarmType(syncedAlarm),
      },
    };
  }

  return {
    data: {
      createAlarm: localAlarm,
    },
  };
};

async function replaceLocalAlarmWithBackendAlarm(
  localAlarmId: string,
  backendAlarm: AlarmType,
  existingAlarm: Alarm
) {
  const localBackendAlarm = createLocalAlarmFromAlarmType(
    backendAlarm,
    existingAlarm
  );

  if (localAlarmId !== localBackendAlarm.id) {
    await cancelAlarmNotification(localAlarmId).catch((error) => {
      console.warn("Failed to cancel local alarm notification after backend sync", error);
    });
    await AlarmStore.remove(localAlarmId);
  }

  if (!localBackendAlarm.enabled) {
    await AlarmStore.upsert({
      ...localBackendAlarm,
      enabled: false,
      nextFireDateISO: null,
    });
    return localBackendAlarm;
  }

  try {
    return await scheduleAlarm(localBackendAlarm);
  } catch (error) {
    console.warn("Failed to reschedule backend alarm locally", error);
    await AlarmStore.upsert(localBackendAlarm);
    return localBackendAlarm;
  }
}

async function syncCreateAlarmToBackend(variables: CreateAlarmVariables) {
  try {
    const response = await MUTATE<CreateAlarmResponse, CreateAlarmVariables>({
      mutation: CREATE_ALARM,
      variables,
      fetchPolicy: "no-cache",
    });
    const graphQLErrors = (response as {
      errors?: readonly { message?: string }[];
    }).errors;

    if (!response.data?.createAlarm) {
      if (graphQLErrors?.length) {
        console.warn(
          "Failed to sync created alarm to backend; GraphQL errors:",
          graphQLErrors.map((error) => error.message).filter(Boolean)
        );
        return null;
      }

      throw new Error("createAlarm returned no backend alarm");
    }

    return response.data.createAlarm;
  } catch (error) {
    console.warn("Failed to sync created alarm to backend; using local alarm", error);
    return null;
  }
}
