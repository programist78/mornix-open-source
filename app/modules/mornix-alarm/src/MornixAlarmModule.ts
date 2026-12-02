import { requireNativeModule } from "expo";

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
  soundName: string;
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

export type MornixAlarmModule = {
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
  configureAudioSession(): Promise<void>;
  prepareAlarmSound(soundName: string): Promise<void>;
  prepareAlarmSoundFromUri(soundName: string, soundUri: string): Promise<void>;
  scheduleNativePlayback(
    alarmId: string,
    fireTimestampMs: number,
    soundName: string
  ): Promise<void>;
  scheduleNativePlaybackFromUri(
    alarmId: string,
    fireTimestampMs: number,
    soundName: string,
    soundUri: string
  ): Promise<void>;
  scheduleShutdownWarning(
    identifier: string,
    title: string,
    body: string,
    delaySeconds: number
  ): Promise<void>;
  configureShutdownWarning(
    identifier: string,
    title: string,
    body: string,
    delaySeconds: number,
    isEnabled: boolean
  ): Promise<void>;
  cancelShutdownWarning(identifier: string): Promise<void>;
  stopAlarm(): Promise<void>;
  getPendingAlarmId(): Promise<string | null>;
};

export default requireNativeModule<MornixAlarmModule>("MornixAlarm");
