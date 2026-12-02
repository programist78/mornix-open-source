import { requireNativeModule } from "expo";
import { Platform } from "react-native";
import type { AlarmSoundName } from "../alarm.types";

export type AlarmKitAuthorizationStatus =
  | "granted"
  | "denied"
  | "undetermined"
  | "unavailable";

export type AlarmKitPermissionSnapshot = {
  canAskAgain?: boolean;
  granted?: boolean;
  status?: AlarmKitAuthorizationStatus | string;
};

export type PendingAlarmKitAction = {
  alarmId: string;
  action: "startMission" | "stopToMission";
  createdAtISO: string;
};

export type ScheduleAlarmKitInput = {
  appAlarmId: string;
  alarmKitId?: string | null;
  hour: number;
  minute: number;
  repeatDays: number[];
  soundName: AlarmSoundName;
  title: string;
  fireTimestampMs: number;
  nextFireDateISO: string;
};

export type ScheduleAlarmKitResult = {
  alarmKitId: string;
  nextFireDateISO: string | null;
};

export type ListedAlarmKitAlarm = {
  alarmKitId: string;
  state: string;
};

type NativeAlarmKitModule = {
  getPermissionAsync(): Promise<AlarmKitPermissionSnapshot>;
  requestPermissionAsync(): Promise<AlarmKitPermissionSnapshot>;
  isAlarmKitAvailable(): Promise<boolean>;
  getAlarmKitAuthorizationStatus(): Promise<AlarmKitAuthorizationStatus>;
  requestAlarmKitAuthorization(): Promise<AlarmKitAuthorizationStatus>;
  scheduleAlarmKit(input: ScheduleAlarmKitInput): Promise<ScheduleAlarmKitResult>;
  cancelAlarmKit(alarmKitId: string): Promise<void>;
  stopAlarmKit(alarmKitId: string): Promise<void>;
  listAlarmKitAlarms(): Promise<ListedAlarmKitAlarm[]>;
  consumePendingAlarmKitAction(): Promise<PendingAlarmKitAction | null>;
};

let nativeModule: NativeAlarmKitModule | undefined;

try {
  nativeModule = requireNativeModule<NativeAlarmKitModule>("MornixAlarm");
} catch {
  nativeModule = undefined;
}

function isPendingAlarmKitAction(value: unknown): value is PendingAlarmKitAction {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<PendingAlarmKitAction>;

  return (
    typeof candidate.alarmId === "string" &&
    (candidate.action === "startMission" ||
      candidate.action === "stopToMission") &&
    typeof candidate.createdAtISO === "string"
  );
}

function requireNativeAlarmKit() {
  if (Platform.OS !== "ios" || !nativeModule) {
    throw new Error("AlarmKit native module is unavailable");
  }

  return nativeModule;
}

export const NativeAlarmKit = {
  async getPermissionSnapshot(): Promise<AlarmKitPermissionSnapshot | null> {
    if (Platform.OS !== "ios" || !nativeModule) return null;

    try {
      return await nativeModule.getPermissionAsync();
    } catch {
      return null;
    }
  },

  async requestPermissionSnapshot(): Promise<AlarmKitPermissionSnapshot | null> {
    if (Platform.OS !== "ios" || !nativeModule) return null;

    try {
      return await nativeModule.requestPermissionAsync();
    } catch {
      return null;
    }
  },

  async isAvailable() {
    if (Platform.OS !== "ios" || !nativeModule) return false;

    try {
      return await nativeModule.isAlarmKitAvailable();
    } catch {
      return false;
    }
  },

  async getAuthorizationStatus(): Promise<AlarmKitAuthorizationStatus> {
    if (Platform.OS !== "ios" || !nativeModule) return "unavailable";

    try {
      return await nativeModule.getAlarmKitAuthorizationStatus();
    } catch {
      return "unavailable";
    }
  },

  async requestAuthorization(): Promise<AlarmKitAuthorizationStatus> {
    if (Platform.OS !== "ios" || !nativeModule) return "unavailable";

    try {
      return await nativeModule.requestAlarmKitAuthorization();
    } catch {
      return "unavailable";
    }
  },

  schedule(input: ScheduleAlarmKitInput) {
    return requireNativeAlarmKit().scheduleAlarmKit(input);
  },

  cancel(alarmKitId: string) {
    return requireNativeAlarmKit().cancelAlarmKit(alarmKitId);
  },

  stop(alarmKitId: string) {
    return requireNativeAlarmKit().stopAlarmKit(alarmKitId);
  },

  async list(): Promise<ListedAlarmKitAlarm[]> {
    if (Platform.OS !== "ios" || !nativeModule) return [];

    try {
      return await nativeModule.listAlarmKitAlarms();
    } catch {
      return [];
    }
  },

  async consumePendingAction(): Promise<PendingAlarmKitAction | null> {
    if (Platform.OS !== "ios" || !nativeModule) return null;

    try {
      const action = await nativeModule.consumePendingAlarmKitAction();

      return isPendingAlarmKitAction(action) ? action : null;
    } catch {
      return null;
    }
  },
};
