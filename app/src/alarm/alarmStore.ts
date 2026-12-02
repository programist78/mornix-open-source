import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Alarm, AlarmScheduleType, AlarmSoundName } from "./alarm.types";

const ALARM_STORAGE_KEY = "mornix:alarms:v1";

function isAlarm(value: unknown): value is Alarm {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<Alarm>;

  return (
    typeof candidate.id === "string" &&
    typeof candidate.enabled === "boolean" &&
    typeof candidate.hour === "number" &&
    typeof candidate.minute === "number" &&
    Array.isArray(candidate.repeatDays) &&
    typeof candidate.soundName === "string" &&
    typeof candidate.createdAtISO === "string" &&
    typeof candidate.updatedAtISO === "string"
  );
}

type StoredAlarmType = {
  id: string;
  userId?: string;
  targetWakeTimeHours: number;
  targetWakeTimeMinutes: number;
  wakeDays: string[];
  timezone?: string;
  selectedMissionIds?: string[];
  missionSettings?: unknown;
  sound: string;
  nextTriggerAtUtc: string | null;
  enabled: boolean;
  type?: string;
  createdAt: string;
  updatedAt: string;
};

const WAKE_DAY_TO_INDEX: Record<string, number> = {
  SUNDAY: 0,
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
};

function isStoredAlarmType(value: unknown): value is StoredAlarmType {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<StoredAlarmType>;

  return (
    typeof candidate.id === "string" &&
    typeof candidate.enabled === "boolean" &&
    typeof candidate.targetWakeTimeHours === "number" &&
    typeof candidate.targetWakeTimeMinutes === "number" &&
    Array.isArray(candidate.wakeDays) &&
    typeof candidate.sound === "string" &&
    typeof candidate.createdAt === "string" &&
    typeof candidate.updatedAt === "string"
  );
}

function mapStoredAlarmTypeToAlarm(alarm: StoredAlarmType): Alarm {
  const type: AlarmScheduleType =
    alarm.type === "SCHEDULED" || alarm.type === "ONE_TIME"
      ? alarm.type
      : alarm.wakeDays.length > 0
        ? "SCHEDULED"
        : "ONE_TIME";

  return {
    id: alarm.id,
    enabled: alarm.enabled,
    hour: alarm.targetWakeTimeHours,
    minute: alarm.targetWakeTimeMinutes,
    repeatDays:
      type === "SCHEDULED"
        ? alarm.wakeDays
            .map((day) => WAKE_DAY_TO_INDEX[day])
            .filter((day): day is number => typeof day === "number")
        : [],
    soundName: alarm.sound as AlarmSoundName,
    nextFireDateISO: alarm.nextTriggerAtUtc,
    createdAtISO: alarm.createdAt,
    updatedAtISO: alarm.updatedAt,
    userId: alarm.userId ?? "local-device",
    timezone: alarm.timezone,
    selectedMissionIds: alarm.selectedMissionIds ?? ["object-hunt"],
    missionSettings: alarm.missionSettings ?? null,
    type,
  };
}

async function readAlarms(): Promise<Alarm[]> {
  const rawValue = await AsyncStorage.getItem(ALARM_STORAGE_KEY);

  if (!rawValue) return [];

  try {
    const parsedValue = JSON.parse(rawValue);

    if (!Array.isArray(parsedValue)) return [];

    let didMigrateLegacyShape = false;
    const alarms = parsedValue.flatMap((item): Alarm[] => {
      if (isAlarm(item)) return [item];

      if (isStoredAlarmType(item)) {
        didMigrateLegacyShape = true;
        return [mapStoredAlarmTypeToAlarm(item)];
      }

      return [];
    });

    if (didMigrateLegacyShape) {
      await writeAlarms(alarms);
    }

    return alarms;
  } catch (error) {
    console.warn("Failed to parse persisted alarms", error);
    return [];
  }
}

async function writeAlarms(alarms: Alarm[]) {
  await AsyncStorage.setItem(ALARM_STORAGE_KEY, JSON.stringify(alarms));
}

export const AlarmStore = {
  async getAll(): Promise<Alarm[]> {
    return readAlarms();
  },

  async getById(id: string): Promise<Alarm | null> {
    const alarms = await this.getAll();

    return alarms.find((alarm) => alarm.id === id) ?? null;
  },

  async upsert(alarm: Alarm): Promise<void> {
    const alarms = await this.getAll();
    const existingIndex = alarms.findIndex((item) => item.id === alarm.id);

    if (existingIndex >= 0) {
      alarms[existingIndex] = alarm;
    } else {
      alarms.push(alarm);
    }

    await writeAlarms(alarms);
  },

  async remove(id: string): Promise<void> {
    const alarms = await this.getAll();

    await writeAlarms(alarms.filter((alarm) => alarm.id !== id));
  },

  async clear(): Promise<void> {
    await writeAlarms([]);
  },

  async getNextEnabledAlarm(): Promise<Alarm | null> {
    const alarms = await this.getAll();

    return (
      alarms
        .filter((alarm) => alarm.enabled && alarm.nextFireDateISO)
        .sort((left, right) => {
          return (
            new Date(left.nextFireDateISO!).getTime() -
            new Date(right.nextFireDateISO!).getTime()
          );
        })[0] ?? null
    );
  },
};
