import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Alarm } from "../alarm.types";

const ALARM_KIT_MAPPING_STORAGE_KEY = "mornix:alarmkit-mappings:v1";
const ALARM_KIT_SCHEDULE_SCHEMA_VERSION = 3;

export type AlarmKitMapping = {
  appAlarmId: string;
  alarmKitId: string;
  scheduledHash: string;
  updatedAtISO: string;
};

function isAlarmKitMapping(value: unknown): value is AlarmKitMapping {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<AlarmKitMapping>;

  return (
    typeof candidate.appAlarmId === "string" &&
    typeof candidate.alarmKitId === "string" &&
    typeof candidate.scheduledHash === "string" &&
    typeof candidate.updatedAtISO === "string"
  );
}

async function readMappings(): Promise<AlarmKitMapping[]> {
  const rawValue = await AsyncStorage.getItem(ALARM_KIT_MAPPING_STORAGE_KEY);

  if (!rawValue) return [];

  try {
    const parsedValue = JSON.parse(rawValue);

    return Array.isArray(parsedValue)
      ? parsedValue.filter(isAlarmKitMapping)
      : [];
  } catch (error) {
    console.warn("Failed to parse AlarmKit mappings", error);
    return [];
  }
}

async function writeMappings(mappings: AlarmKitMapping[]) {
  await AsyncStorage.setItem(
    ALARM_KIT_MAPPING_STORAGE_KEY,
    JSON.stringify(mappings)
  );
}

export function createAlarmKitScheduledHash(alarm: Alarm) {
  const isRepeating = alarm.repeatDays.length > 0;

  return JSON.stringify({
    enabled: alarm.enabled,
    hour: alarm.hour,
    minute: alarm.minute,
    nextFireDateISO: isRepeating ? null : alarm.nextFireDateISO,
    repeatDays: [...alarm.repeatDays].sort((left, right) => left - right),
    schemaVersion: ALARM_KIT_SCHEDULE_SCHEMA_VERSION,
    selectedMissionIds: [...(alarm.selectedMissionIds ?? [])].sort(),
    soundName: alarm.soundName,
    type: alarm.type ?? (alarm.repeatDays.length > 0 ? "SCHEDULED" : "ONE_TIME"),
  });
}

export const AlarmKitStore = {
  getAll: readMappings,

  async getByAlarmId(appAlarmId: string) {
    const mappings = await readMappings();

    return mappings.find((mapping) => mapping.appAlarmId === appAlarmId) ?? null;
  },

  async upsert(mapping: AlarmKitMapping) {
    const mappings = await readMappings();
    const existingIndex = mappings.findIndex(
      (item) => item.appAlarmId === mapping.appAlarmId
    );

    if (existingIndex >= 0) {
      mappings[existingIndex] = mapping;
    } else {
      mappings.push(mapping);
    }

    await writeMappings(mappings);
  },

  async removeByAlarmId(appAlarmId: string) {
    const mappings = await readMappings();

    await writeMappings(
      mappings.filter((mapping) => mapping.appAlarmId !== appAlarmId)
    );
  },

  async removeByAlarmKitId(alarmKitId: string) {
    const mappings = await readMappings();

    await writeMappings(
      mappings.filter((mapping) => mapping.alarmKitId !== alarmKitId)
    );
  },

  async clear() {
    await writeMappings([]);
  },
};
