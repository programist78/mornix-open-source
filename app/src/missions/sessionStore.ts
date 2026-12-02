import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Alarm } from "@/src/alarm/alarm.types";
import { MissionId, MissionSession } from "./mission.types";

export const ACTIVE_MISSION_SESSION_KEY = "mornix:activeMissionSession:v1";

function isMissionSession(value: unknown): value is MissionSession {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<MissionSession>;

  return (
    typeof candidate.alarmId === "string" &&
    typeof candidate.missionId === "string" &&
    typeof candidate.startedAtISO === "string" &&
    typeof candidate.progress === "number" &&
    typeof candidate.completed === "boolean"
  );
}

export async function getActiveMissionSession() {
  const rawValue = await AsyncStorage.getItem(ACTIVE_MISSION_SESSION_KEY);

  if (!rawValue) return null;

  try {
    const parsedValue = JSON.parse(rawValue);
    return isMissionSession(parsedValue) ? parsedValue : null;
  } catch (error) {
    console.warn("Failed to parse active mission session", error);
    return null;
  }
}

export async function saveActiveMissionSession(session: MissionSession) {
  await AsyncStorage.setItem(
    ACTIVE_MISSION_SESSION_KEY,
    JSON.stringify(session)
  );
}

export async function clearActiveMissionSession() {
  await AsyncStorage.removeItem(ACTIVE_MISSION_SESSION_KEY);
}

export function getAlarmOccurrenceKey(
  alarm: Pick<Alarm, "id" | "hour" | "minute" | "nextFireDateISO" | "updatedAtISO">
) {
  return (
    alarm.nextFireDateISO ??
    `${alarm.id}:${alarm.hour}:${alarm.minute}:${alarm.updatedAtISO}`
  );
}

export async function ensureMissionSession({
  alarmId,
  alarmOccurrenceKey,
  missionId,
}: {
  alarmId: string;
  alarmOccurrenceKey?: string;
  missionId: MissionId;
}) {
  const currentSession = await getActiveMissionSession();

  if (
    currentSession &&
    currentSession.alarmId === alarmId &&
    currentSession.missionId === missionId &&
    currentSession.alarmOccurrenceKey === alarmOccurrenceKey &&
    !currentSession.completed
  ) {
    return currentSession;
  }

  const session: MissionSession = {
    alarmId,
    alarmOccurrenceKey,
    missionId,
    startedAtISO: new Date().toISOString(),
    progress: 0,
    completed: false,
  };

  await saveActiveMissionSession(session);
  return session;
}

export async function updateActiveMissionSession(
  patch: Partial<MissionSession>
) {
  const currentSession = await getActiveMissionSession();

  if (!currentSession) return null;

  const nextSession = {
    ...currentSession,
    ...patch,
  };

  await saveActiveMissionSession(nextSession);
  return nextSession;
}
