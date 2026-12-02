import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { ExpoSpeechRecognitionModule } from "expo-speech-recognition";
import { NativeAlarmKit } from "@/src/alarm/alarmKit/nativeAlarmKit";

const HOME_PERMISSIONS_STORAGE_KEY = "@wayk_home_permissions";

export type HomePermissionStatus =
  | "granted"
  | "denied"
  | "undetermined"
  | "unavailable";

interface HomePermissionsState {
  hasRequestedAlarmPermission: boolean;
  hasRequestedMicrophonePermission: boolean;
  hasRequestedNotificationPermission: boolean;
  alarmPermissionStatus: HomePermissionStatus;
  microphonePermissionStatus: HomePermissionStatus;
  notificationPermissionStatus: HomePermissionStatus;
  lastRequestedAt: string | null;
}

const DEFAULT_HOME_PERMISSIONS_STATE: HomePermissionsState = {
  hasRequestedAlarmPermission: false,
  hasRequestedMicrophonePermission: false,
  hasRequestedNotificationPermission: false,
  alarmPermissionStatus: "undetermined",
  microphonePermissionStatus: "undetermined",
  notificationPermissionStatus: "undetermined",
  lastRequestedAt: null,
};

type PermissionSnapshot = {
  canAskAgain?: boolean;
  granted?: boolean;
  status?: string;
};

function normalizePermissionStatus(
  snapshot?: PermissionSnapshot | null
): HomePermissionStatus {
  if (!snapshot) return "unavailable";
  if (snapshot.granted === true) return "granted";
  if (snapshot.status === "granted") return "granted";
  if (snapshot.status === "denied") return "denied";
  if (snapshot.status === "undetermined") return "undetermined";
  return "unavailable";
}

async function loadHomePermissionsState() {
  const stored = await AsyncStorage.getItem(HOME_PERMISSIONS_STORAGE_KEY);
  if (!stored) return DEFAULT_HOME_PERMISSIONS_STATE;

  try {
    return {
      ...DEFAULT_HOME_PERMISSIONS_STATE,
      ...JSON.parse(stored),
    } as HomePermissionsState;
  } catch {
    return DEFAULT_HOME_PERMISSIONS_STATE;
  }
}

async function saveHomePermissionsState(state: HomePermissionsState) {
  await AsyncStorage.setItem(HOME_PERMISSIONS_STORAGE_KEY, JSON.stringify(state));
}

async function getAlarmPermissionSnapshot(): Promise<PermissionSnapshot | null> {
  return NativeAlarmKit.getPermissionSnapshot();
}

async function requestAlarmPermissionSnapshot(): Promise<PermissionSnapshot | null> {
  return NativeAlarmKit.requestPermissionSnapshot();
}

export async function ensureHomePermissionsRequested() {
  const currentState = await loadHomePermissionsState();

  const notificationSnapshot = await Notifications.getPermissionsAsync();
  let nextState: HomePermissionsState = {
    ...currentState,
    notificationPermissionStatus: normalizePermissionStatus(notificationSnapshot),
  };

  if (
    nextState.notificationPermissionStatus !== "granted" &&
    notificationSnapshot.canAskAgain &&
    !currentState.hasRequestedNotificationPermission
  ) {
    const requestedNotification = await Notifications.requestPermissionsAsync();
    nextState = {
      ...nextState,
      hasRequestedNotificationPermission: true,
      notificationPermissionStatus: normalizePermissionStatus(requestedNotification),
      lastRequestedAt: new Date().toISOString(),
    };
  }

  const microphoneSnapshot =
    await ExpoSpeechRecognitionModule.getMicrophonePermissionsAsync();
  nextState = {
    ...nextState,
    microphonePermissionStatus: normalizePermissionStatus(microphoneSnapshot),
  };

  if (
    nextState.microphonePermissionStatus !== "granted" &&
    microphoneSnapshot.canAskAgain &&
    !currentState.hasRequestedMicrophonePermission
  ) {
    const requestedMicrophone =
      await ExpoSpeechRecognitionModule.requestMicrophonePermissionsAsync();
    nextState = {
      ...nextState,
      hasRequestedMicrophonePermission: true,
      microphonePermissionStatus: normalizePermissionStatus(requestedMicrophone),
      lastRequestedAt: new Date().toISOString(),
    };
  }

  const alarmSnapshot = await getAlarmPermissionSnapshot();
  const alarmStatus = normalizePermissionStatus(alarmSnapshot);
  nextState = {
    ...nextState,
    alarmPermissionStatus: alarmStatus,
  };

  if (
    alarmStatus !== "granted" &&
    alarmStatus !== "unavailable" &&
    alarmSnapshot?.canAskAgain !== false &&
    (!currentState.hasRequestedAlarmPermission ||
      currentState.alarmPermissionStatus === "unavailable")
  ) {
    const requestedAlarm = await requestAlarmPermissionSnapshot();
    nextState = {
      ...nextState,
      hasRequestedAlarmPermission: true,
      alarmPermissionStatus: normalizePermissionStatus(requestedAlarm),
      lastRequestedAt: new Date().toISOString(),
    };
  }

  if (alarmStatus === "unavailable") {
    nextState = {
      ...nextState,
      hasRequestedAlarmPermission: false,
    };
  }

  await saveHomePermissionsState(nextState);
  return nextState;
}

export async function resetHomePermissionsRequestState() {
  await saveHomePermissionsState(DEFAULT_HOME_PERMISSIONS_STATE);
}

export async function getHomePermissionsState() {
  return loadHomePermissionsState();
}
