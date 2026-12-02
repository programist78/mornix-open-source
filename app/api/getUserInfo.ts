import { gql } from "@apollo/client";
import { QUERY } from "@/config/apollo";
import { IdentityEnum, WakeDayEnum } from "@/api/saveUserInfo";
import {
  cacheUserInfo,
  readCachedUserInfo,
} from "@/src/storage/offlineCache";

export interface UserInfoType {
  id: string;
  userId: string;
  referralSource: string;
  morningPerson: string;
  ageRange: string;
  identity: IdentityEnum;
  bedBlocker: string;
  firstThought: string;
  alarmCount: string;
  oneAlarmWakeConfidence: string;
  backToSleepFrequency: string;
  nightAlarmFeeling: string;
  wakeFeeling: string;
  fullyAwakeDelay: string;
  usualWakeTime: string;
  idealWakeTime: string;
  targetWakeTimeHours: number;
  targetWakeTimeMinutes: number;
  firstWaykTime: string;
  savedMinutesPerMorning: number;
  savedHoursPerMonth: number;
  selectedMissionId: string;
  selectedMissionTitle: string;
  wakeDays: WakeDayEnum[];
  missionSoundMode: boolean;
  timezone: string;
  voiceModeLang?: string | null;
}

export interface GetUserInfoResponse {
  getUserInfo: UserInfoType;
}

export const GET_USER_INFO = gql`
  query GetUserInfo {
    getUserInfo {
      id
      userId
      referralSource
      morningPerson
      ageRange
      identity
      bedBlocker
      firstThought
      alarmCount
      oneAlarmWakeConfidence
      backToSleepFrequency
      nightAlarmFeeling
      wakeFeeling
      fullyAwakeDelay
      usualWakeTime
      idealWakeTime
      targetWakeTimeHours
      targetWakeTimeMinutes
      firstWaykTime
      savedMinutesPerMorning
      savedHoursPerMonth
      selectedMissionId
      selectedMissionTitle
      wakeDays
      missionSoundMode
      timezone
    }
  }
`;

const EMPTY_USER_INFO: UserInfoType = {
  id: "local-user-info",
  userId: "local-device",
  referralSource: "",
  morningPerson: "",
  ageRange: "",
  identity: "OTHER",
  bedBlocker: "",
  firstThought: "",
  alarmCount: "",
  oneAlarmWakeConfidence: "",
  backToSleepFrequency: "",
  nightAlarmFeeling: "",
  wakeFeeling: "",
  fullyAwakeDelay: "",
  usualWakeTime: "06:00",
  idealWakeTime: "06:00",
  targetWakeTimeHours: 6,
  targetWakeTimeMinutes: 0,
  firstWaykTime: "06:00",
  savedMinutesPerMorning: 30,
  savedHoursPerMonth: 15,
  selectedMissionId: "object-hunt",
  selectedMissionTitle: "Object Hunt",
  wakeDays: [],
  missionSoundMode: true,
  timezone: "UTC",
  voiceModeLang: null,
};

function normalizeCachedUserInfo(
  cachedUserInfo: Partial<UserInfoType>
): UserInfoType {
  return {
    ...EMPTY_USER_INFO,
    ...cachedUserInfo,
    id:
      typeof cachedUserInfo.id === "string"
        ? cachedUserInfo.id
        : EMPTY_USER_INFO.id,
    userId:
      typeof cachedUserInfo.userId === "string"
        ? cachedUserInfo.userId
        : EMPTY_USER_INFO.userId,
    identity:
      cachedUserInfo.identity === "WOMEN" ||
      cachedUserInfo.identity === "MEN" ||
      cachedUserInfo.identity === "OTHER"
        ? cachedUserInfo.identity
        : EMPTY_USER_INFO.identity,
    targetWakeTimeHours:
      typeof cachedUserInfo.targetWakeTimeHours === "number"
        ? cachedUserInfo.targetWakeTimeHours
        : EMPTY_USER_INFO.targetWakeTimeHours,
    targetWakeTimeMinutes:
      typeof cachedUserInfo.targetWakeTimeMinutes === "number"
        ? cachedUserInfo.targetWakeTimeMinutes
        : EMPTY_USER_INFO.targetWakeTimeMinutes,
    savedMinutesPerMorning:
      typeof cachedUserInfo.savedMinutesPerMorning === "number"
        ? cachedUserInfo.savedMinutesPerMorning
        : EMPTY_USER_INFO.savedMinutesPerMorning,
    savedHoursPerMonth:
      typeof cachedUserInfo.savedHoursPerMonth === "number"
        ? cachedUserInfo.savedHoursPerMonth
        : EMPTY_USER_INFO.savedHoursPerMonth,
    selectedMissionId:
      cachedUserInfo.selectedMissionId || EMPTY_USER_INFO.selectedMissionId,
    selectedMissionTitle:
      cachedUserInfo.selectedMissionTitle || EMPTY_USER_INFO.selectedMissionTitle,
    wakeDays: Array.isArray(cachedUserInfo.wakeDays)
      ? cachedUserInfo.wakeDays
      : EMPTY_USER_INFO.wakeDays,
    missionSoundMode:
      typeof cachedUserInfo.missionSoundMode === "boolean"
        ? cachedUserInfo.missionSoundMode
        : EMPTY_USER_INFO.missionSoundMode,
    timezone:
      cachedUserInfo.timezone ??
      Intl.DateTimeFormat().resolvedOptions().timeZone ??
      EMPTY_USER_INFO.timezone,
  };
}

export const getUserInfoQuery = async () => {
  try {
    const response = await QUERY<GetUserInfoResponse>({
      query: GET_USER_INFO,
      fetchPolicy: "no-cache",
    });
    const userInfo = response.data?.getUserInfo;

    if (userInfo) {
      await cacheUserInfo(userInfo as unknown as Record<string, unknown>);
      return response;
    }

    const cachedUserInfo = await readCachedUserInfo<Partial<UserInfoType>>();

    if (cachedUserInfo) {
      return {
        ...response,
        data: {
          getUserInfo: normalizeCachedUserInfo(cachedUserInfo),
        },
      };
    }

    return response;
  } catch (error) {
    const cachedUserInfo = await readCachedUserInfo<Partial<UserInfoType>>();

    if (cachedUserInfo) {
      return {
        data: {
          getUserInfo: normalizeCachedUserInfo(cachedUserInfo),
        },
      };
    }

    throw error;
  }
};
