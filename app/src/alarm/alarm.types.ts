import type { MissionId, MissionSettings } from "@/src/missions/mission.types";

export type AlarmSoundName =
  | "CLASSIC"
  | "EMERGENCY_SIREN"
  | "GET_UP"
  | "HAPPY_WAKE"
  | "MISSION_START"
  | "SOFT_MORNING";

export type AlarmScheduleType = "SCHEDULED" | "ONE_TIME";

export type Alarm = {
  id: string;
  enabled: boolean;

  hour: number;
  minute: number;

  repeatDays: number[];
  soundName: AlarmSoundName;

  nextFireDateISO: string | null;

  createdAtISO: string;
  updatedAtISO: string;

  userId?: string;
  timezone?: string;
  selectedMissionIds?: MissionId[] | string[];
  missionSettings?: MissionSettings | unknown | null;
  type?: AlarmScheduleType;
};
