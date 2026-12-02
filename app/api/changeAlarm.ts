import { gql } from "@apollo/client";
import { MUTATE } from "@/config/apollo";
import {
  AlarmSound,
  AlarmTypeEnum,
  createLocalAlarmFromInput,
  mapAlarmToAlarmType,
  type AlarmType,
  type MissionSettings,
} from "@/api/createAlarm";
import { WakeDayEnum } from "@/api/saveUserInfo";
import { AlarmStore } from "@/src/alarm/alarmStore";
import { cancelAlarm, scheduleAlarm } from "@/src/alarm/alarmService";

export interface ChangeAlarmInput {
  id: string;
  targetWakeTimeHours?: number;
  targetWakeTimeMinutes?: number;
  wakeDays?: WakeDayEnum[];
  timezone?: string;
  selectedMissionIds?: string[];
  missionSettings?: MissionSettings;
  sound?: AlarmSound;
  nextTriggerAtUtc?: string | null;
  enabled?: boolean;
  type?: AlarmTypeEnum;
}

export interface ChangeAlarmVariables {
  input: ChangeAlarmInput;
}

export interface ChangeAlarmResponse {
  changeAlarm: AlarmType;
}

export const CHANGE_ALARM = gql`
  mutation ChangeAlarm($input: ChangeAlarmInput!) {
    changeAlarm(input: $input) {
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

export const changeAlarmMutation = async (variables: ChangeAlarmVariables) => {
  const existingAlarm = await AlarmStore.getById(variables.input.id);
  const mergedInput = mergeChangeInputWithAlarm(variables.input, existingAlarm);
  const alarm = createLocalAlarmFromInput(
    mergedInput,
    variables.input.id,
    existingAlarm
  );
  const disabledAlarm = {
    ...alarm,
    enabled: false,
    nextFireDateISO: null,
  };

  const persistedAlarm = mergedInput.enabled
    ? await scheduleAlarm(alarm)
    : disabledAlarm;

  if (!mergedInput.enabled) {
    await cancelAlarm(alarm.id);
    await AlarmStore.upsert(disabledAlarm);
  }

  const localAlarm = mapAlarmToAlarmType(persistedAlarm);

  await syncChangeAlarmToBackend(variables);

  return {
    data: {
      changeAlarm: localAlarm,
    },
  };
};

function mergeChangeInputWithAlarm(
  input: ChangeAlarmInput,
  existingAlarm: Awaited<ReturnType<typeof AlarmStore.getById>>
) {
  if (!existingAlarm) {
    return {
      targetWakeTimeHours: input.targetWakeTimeHours ?? 6,
      targetWakeTimeMinutes: input.targetWakeTimeMinutes ?? 0,
      wakeDays: input.wakeDays ?? [],
      timezone:
        input.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
      selectedMissionIds: input.selectedMissionIds ?? ["object-hunt"],
      missionSettings: input.missionSettings ?? {
        objectHunt: null,
        wakeTheSun: null,
        pushUps: null,
        math: null,
        stretch: null,
        routine: null,
      },
      sound: input.sound ?? "CLASSIC",
      nextTriggerAtUtc: input.nextTriggerAtUtc ?? null,
      enabled: input.enabled ?? true,
      type: input.type ?? (input.wakeDays?.length ? "SCHEDULED" : "ONE_TIME"),
    };
  }

  const existingType =
    existingAlarm.type ??
    (existingAlarm.repeatDays.length > 0 ? "SCHEDULED" : "ONE_TIME");
  const existingWakeDays = mapRepeatDaysToWakeDays(existingAlarm.repeatDays);

  return {
    targetWakeTimeHours: input.targetWakeTimeHours ?? existingAlarm.hour,
    targetWakeTimeMinutes: input.targetWakeTimeMinutes ?? existingAlarm.minute,
    wakeDays:
      input.wakeDays ?? (existingType === "SCHEDULED" ? existingWakeDays : []),
    timezone:
      input.timezone ??
      existingAlarm.timezone ??
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    selectedMissionIds:
      input.selectedMissionIds ?? existingAlarm.selectedMissionIds ?? ["object-hunt"],
    missionSettings:
      input.missionSettings ??
      (existingAlarm.missionSettings as MissionSettings | undefined) ?? {
        objectHunt: null,
        wakeTheSun: null,
        pushUps: null,
        math: null,
        stretch: null,
        routine: null,
      },
    sound: input.sound ?? existingAlarm.soundName,
    nextTriggerAtUtc:
      Object.prototype.hasOwnProperty.call(input, "nextTriggerAtUtc")
        ? input.nextTriggerAtUtc ?? null
        : existingAlarm.nextFireDateISO,
    enabled: input.enabled ?? existingAlarm.enabled,
    type: input.type ?? existingType,
  };
}

function mapRepeatDaysToWakeDays(repeatDays: number[]): WakeDayEnum[] {
  const wakeDaysByIndex: WakeDayEnum[] = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];

  return repeatDays
    .map((day) => wakeDaysByIndex[day])
    .filter((day): day is WakeDayEnum => Boolean(day));
}

async function syncChangeAlarmToBackend(variables: ChangeAlarmVariables) {
  try {
    const response = await MUTATE<ChangeAlarmResponse, ChangeAlarmVariables>({
      mutation: CHANGE_ALARM,
      variables,
      fetchPolicy: "no-cache",
    });
    const graphQLErrors = (response as {
      errors?: readonly { message?: string }[];
    }).errors;

    if (!response.data?.changeAlarm) {
      if (graphQLErrors?.length) {
        console.warn(
          "Failed to sync changed alarm to backend; GraphQL errors:",
          graphQLErrors.map((error) => error.message).filter(Boolean)
        );
        return null;
      }

      throw new Error("changeAlarm returned no backend alarm");
    }

    return response.data.changeAlarm;
  } catch (error) {
    console.warn("Failed to sync changed alarm to backend; using local alarm", error);
    return null;
  }
}
