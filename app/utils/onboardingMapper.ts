import type {
  IdentityEnum,
  SaveUserInfoInput,
  WakeDayEnum,
} from "@/api/saveUserInfo";
import type { AlarmSound, CreateAlarmInput } from "@/api/createAlarm";
import {
  buildMissionSettings,
  createMissionConfig,
} from "@/src/missions/settings";
import type { OnboardingAnswer, OnboardingData } from "@/types/onboarding";

const STEP_IDS = {
  morningPerson: "step-5472080595203593321",
  ageRange: "step-5472080595203593322",
  identity: "step-5472080595203593323",
  bedBlocker: "step-5472080595203593324",
  firstThought: "step-5472080595203593325",
  alarmCount: "step-5472080595203593327",
  oneAlarm: "step-5472080595203593328",
  backToSleep: "step-5472080595203593329",
  nightFeeling: "step-5472080595203593331",
  wakeFeeling: "step-5472080595203593332",
  fullyAwake: "step-5472080595203593333",
  usualWake: "step-5472080595203593335",
  idealWake: "step-5472080595203593336",
  firstWaykTime: "step-5472080595203593343",
  wakeDays: "step-5472080595203593344",
  missionSound: "step-5472080595203593345",
  source: "step-5472080595203593348",
} as const;

const WAKE_DAY_BY_ID: Record<string, WakeDayEnum> = {
  monday: "MONDAY",
  tuesday: "TUESDAY",
  wednesday: "WEDNESDAY",
  thursday: "THURSDAY",
  friday: "FRIDAY",
  saturday: "SATURDAY",
  sunday: "SUNDAY",
};

const answerText = (
  answers: Record<string, OnboardingAnswer>,
  stepId: string,
  fallback?: string
) => {
  const answer = answers[stepId];
  if (answer?.label) return answer.label;
  return fallback ?? null;
};

const answerValue = (
  answers: Record<string, OnboardingAnswer>,
  stepId: string,
  fallback?: string
) => {
  const value = answers[stepId]?.value;
  return typeof value === "string" ? value : fallback ?? null;
};

const mapIdentity = (value: string | null): IdentityEnum | null => {
  switch (value?.toLowerCase()) {
    case "female":
    case "women":
    case "woman":
      return "WOMEN";
    case "male":
    case "men":
    case "man":
      return "MEN";
    case "other":
      return "OTHER";
    default:
      return null;
  }
};

const mapWakeDays = (days?: string[]) => {
  if (!days?.length) {
    return Object.values(WAKE_DAY_BY_ID);
  }

  const mappedDays = days
    .map((day) => WAKE_DAY_BY_ID[day.toLowerCase()])
    .filter((day): day is WakeDayEnum => Boolean(day));

  return mappedDays.length ? mappedDays : null;
};

const mapMissionSoundMode = (value?: string) => {
  if (value === "ring-during-mission") return true;
  if (value === "pause-unless-left-app") return false;
  return null;
};

const mapAlarmSound = (value?: string): AlarmSound => {
  if (value === "ring-during-mission") return "MISSION_START";
  return "SOFT_MORNING";
};

const parseTime = (value?: string | null) => {
  if (!value) return { hours: null, minutes: null };

  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return { hours: null, minutes: null };

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return { hours: null, minutes: null };
  }

  return { hours, minutes };
};

const getTimezone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
  } catch {
    return null;
  }
};

const requireValue = <T>(value: T | null | undefined, field: string): T => {
  if (value === null || value === undefined) {
    throw new Error(`Missing onboarding field: ${field}`);
  }

  return value;
};

const getTargetTime = (data: OnboardingData) => {
  const targetWakeTime = data.targetWakeTime ?? data.idealWakeTime ?? null;
  return parseTime(targetWakeTime);
};

const getNextTriggerAtUtc = ({
  hours,
  minutes,
  wakeDays,
}: {
  hours: number;
  minutes: number;
  wakeDays: WakeDayEnum[];
}) => {
  const dayIndexByWakeDay: Record<WakeDayEnum, number> = {
    SUNDAY: 0,
    MONDAY: 1,
    TUESDAY: 2,
    WEDNESDAY: 3,
    THURSDAY: 4,
    FRIDAY: 5,
    SATURDAY: 6,
  };
  const activeDayIndexes = new Set(
    wakeDays.map((day) => dayIndexByWakeDay[day])
  );
  const now = new Date();

  for (let dayOffset = 0; dayOffset <= 7; dayOffset += 1) {
    const candidate = new Date(now);
    candidate.setDate(now.getDate() + dayOffset);
    candidate.setHours(hours, minutes, 0, 0);

    if (!activeDayIndexes.has(candidate.getDay())) continue;
    if (candidate.getTime() <= now.getTime()) continue;

    return candidate.toISOString();
  }

  return null;
};

export const mapOnboardingDataToUserInfo = (
  data: OnboardingData
): SaveUserInfoInput => {
  const targetTime = getTargetTime(data);
  const identityLabel = answerText(data.answers, STEP_IDS.identity, data.identity);

  return {
    referralSource: answerText(data.answers, STEP_IDS.source, data.referralSource),
    morningPerson: answerText(
      data.answers,
      STEP_IDS.morningPerson,
      data.morningPerson
    ),
    ageRange: answerText(data.answers, STEP_IDS.ageRange, data.ageRange),
    identity: mapIdentity(identityLabel),
    bedBlocker: answerText(data.answers, STEP_IDS.bedBlocker, data.bedBlocker),
    firstThought: answerText(data.answers, STEP_IDS.firstThought, data.firstThought),
    alarmCount: answerText(data.answers, STEP_IDS.alarmCount, data.alarmCount),
    oneAlarmWakeConfidence: answerText(
      data.answers,
      STEP_IDS.oneAlarm,
      data.oneAlarmWakeConfidence
    ),
    backToSleepFrequency: answerText(
      data.answers,
      STEP_IDS.backToSleep,
      data.backToSleepFrequency
    ),
    nightAlarmFeeling: answerText(
      data.answers,
      STEP_IDS.nightFeeling,
      data.nightAlarmFeeling
    ),
    wakeFeeling: answerText(data.answers, STEP_IDS.wakeFeeling, data.wakeFeeling),
    fullyAwakeDelay: answerText(
      data.answers,
      STEP_IDS.fullyAwake,
      data.fullyAwakeDelay
    ),
    usualWakeTime: answerValue(data.answers, STEP_IDS.usualWake, data.usualWakeTime),
    idealWakeTime: answerValue(data.answers, STEP_IDS.idealWake, data.idealWakeTime),
    targetWakeTimeHours: targetTime.hours,
    targetWakeTimeMinutes: targetTime.minutes,
    firstWaykTime: answerValue(
      data.answers,
      STEP_IDS.firstWaykTime,
      data.firstWaykTime
    ),
    savedMinutesPerMorning:
      data.savedMinutesPerMorning !== undefined
        ? String(data.savedMinutesPerMorning)
        : null,
    savedHoursPerMonth:
      data.savedHoursPerMonth !== undefined ? String(data.savedHoursPerMonth) : null,
    selectedMissionId: data.selectedMissionId ?? null,
    selectedMissionTitle: data.selectedMissionTitle ?? null,
    wakeDays: mapWakeDays(data.wakeDays),
    timezone: getTimezone(),
    missionSoundMode: mapMissionSoundMode(data.missionSoundMode),
  };
};

export const mapOnboardingDataToCreateAlarm = (
  data: OnboardingData
): CreateAlarmInput => {
  const targetTime = getTargetTime(data);
  const targetWakeTimeHours = requireValue(
    targetTime.hours,
    "targetWakeTimeHours"
  );
  const targetWakeTimeMinutes = requireValue(
    targetTime.minutes,
    "targetWakeTimeMinutes"
  );
  const wakeDays = requireValue(mapWakeDays(data.wakeDays), "wakeDays");
  const timezone = requireValue(getTimezone(), "timezone");
  const selectedMissionId = requireValue(
    data.selectedMissionId,
    "selectedMissionId"
  );
  const selectedMissionIds = [selectedMissionId];

  return {
    targetWakeTimeHours,
    targetWakeTimeMinutes,
    wakeDays,
    timezone,
    selectedMissionIds,
    missionSettings:
      data.missionSettings ??
      buildMissionSettings(createMissionConfig(), selectedMissionIds),
    sound: mapAlarmSound(data.missionSoundMode),
    nextTriggerAtUtc: getNextTriggerAtUtc({
      hours: targetWakeTimeHours,
      minutes: targetWakeTimeMinutes,
      wakeDays,
    }),
    enabled: true,
    type: "SCHEDULED",
  };
};
