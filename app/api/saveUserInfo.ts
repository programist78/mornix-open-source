import { gql } from "@apollo/client";
import { MUTATE } from "@/config/apollo";
import {
  cacheSettings,
  patchCachedUserInfo,
} from "@/src/storage/offlineCache";

export type IdentityEnum = "WOMEN" | "MEN" | "OTHER";
export type WakeDayEnum =
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

export interface SaveUserInfoInput {
  referralSource: string | null;
  morningPerson: string | null;
  ageRange: string | null;
  identity: IdentityEnum | null;
  bedBlocker: string | null;
  firstThought: string | null;
  alarmCount: string | null;
  oneAlarmWakeConfidence: string | null;
  backToSleepFrequency: string | null;
  nightAlarmFeeling: string | null;
  wakeFeeling: string | null;
  fullyAwakeDelay: string | null;
  usualWakeTime: string | null;
  idealWakeTime: string | null;
  targetWakeTimeHours: number | null;
  targetWakeTimeMinutes: number | null;
  firstWaykTime: string | null;
  savedMinutesPerMorning: string | null;
  savedHoursPerMonth: string | null;
  selectedMissionId: string | null;
  selectedMissionTitle: string | null;
  wakeDays: WakeDayEnum[] | null;
  timezone: string | null;
  missionSoundMode: boolean | null;
}

export interface SaveUserInfoVariables {
  input: SaveUserInfoInput;
}

export interface SaveUserInfoResponse {
  saveUserInfo: boolean;
}

export const SAVE_USER_INFO = gql`
  mutation SaveUserInfo($input: SaveUserInfoInput!) {
    saveUserInfo(input: $input)
  }
`;

function numberFromString(value: string | null) {
  if (value === null) return 0;

  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) ? parsedValue : 0;
}

function buildCachedUserInfo(input: SaveUserInfoInput) {
  return {
    id: "local-user-info",
    userId: "local-device",
    referralSource: input.referralSource ?? "",
    morningPerson: input.morningPerson ?? "",
    ageRange: input.ageRange ?? "",
    identity: input.identity ?? "OTHER",
    bedBlocker: input.bedBlocker ?? "",
    firstThought: input.firstThought ?? "",
    alarmCount: input.alarmCount ?? "",
    oneAlarmWakeConfidence: input.oneAlarmWakeConfidence ?? "",
    backToSleepFrequency: input.backToSleepFrequency ?? "",
    nightAlarmFeeling: input.nightAlarmFeeling ?? "",
    wakeFeeling: input.wakeFeeling ?? "",
    fullyAwakeDelay: input.fullyAwakeDelay ?? "",
    usualWakeTime: input.usualWakeTime ?? "06:00",
    idealWakeTime: input.idealWakeTime ?? "06:00",
    targetWakeTimeHours: input.targetWakeTimeHours ?? 6,
    targetWakeTimeMinutes: input.targetWakeTimeMinutes ?? 0,
    firstWaykTime: input.firstWaykTime ?? input.idealWakeTime ?? "06:00",
    savedMinutesPerMorning: numberFromString(input.savedMinutesPerMorning),
    savedHoursPerMonth: numberFromString(input.savedHoursPerMonth),
    selectedMissionId: input.selectedMissionId ?? "object-hunt",
    selectedMissionTitle: input.selectedMissionTitle ?? "Object Hunt",
    wakeDays: input.wakeDays ?? [],
    timezone:
      input.timezone ??
      Intl.DateTimeFormat().resolvedOptions().timeZone ??
      "UTC",
    missionSoundMode: input.missionSoundMode ?? true,
  };
}

export const saveUserInfoMutation = async (variables: SaveUserInfoVariables) => {
  const cachedUserInfo = await patchCachedUserInfo(
    buildCachedUserInfo(variables.input)
  );

  await cacheSettings({
    missionSoundMode:
      typeof cachedUserInfo.missionSoundMode === "boolean"
        ? cachedUserInfo.missionSoundMode
        : variables.input.missionSoundMode,
  });

  try {
    return await MUTATE<SaveUserInfoResponse, SaveUserInfoVariables>({
      mutation: SAVE_USER_INFO,
      variables,
      fetchPolicy: "no-cache",
    });
  } catch (error) {
    console.warn("Failed to sync user info; using local cache", error);
    return {
      data: {
        saveUserInfo: true,
      },
    };
  }
};
