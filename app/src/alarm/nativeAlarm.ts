import { requireNativeModule } from "expo";
import { Asset } from "expo-asset";

import type { AlarmSoundName } from "./alarm.types";

type NativeAlarmBridgeModule = {
  configureAudioSession(): Promise<void>;

  prepareAlarmSound(soundName: string): Promise<void>;

  prepareAlarmSoundFromUri?(
    soundName: string,
    soundUri: string
  ): Promise<void>;

  scheduleNativePlayback(
    alarmId: string,
    fireTimestampMs: number,
    soundName: string
  ): Promise<void>;

  scheduleNativePlaybackFromUri?(
    alarmId: string,
    fireTimestampMs: number,
    soundName: string,
    soundUri: string
  ): Promise<void>;

  scheduleShutdownWarning?(
    identifier: string,
    title: string,
    body: string,
    delaySeconds: number
  ): Promise<void>;

  configureShutdownWarning?(
    identifier: string,
    title: string,
    body: string,
    delaySeconds: number,
    isEnabled: boolean
  ): Promise<void>;

  cancelShutdownWarning?(identifier: string): Promise<void>;

  stopAlarm(): Promise<void>;

  getPendingAlarmId(): Promise<string | null>;
};

export type NativeAlarmModule = {
  configureAudioSession(): Promise<void>;
  prepareAlarmSound(soundName: string): Promise<void>;
  scheduleNativePlayback(
    alarmId: string,
    fireTimestampMs: number,
    soundName: string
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

const ALARM_SOUND_ASSETS: Record<AlarmSoundName, number> = {
  CLASSIC: require("@/assets/sounds/CLASSIC.mp3"),
  EMERGENCY_SIREN: require("@/assets/sounds/EMERGENCY_SIREN.mp3"),
  GET_UP: require("@/assets/sounds/GET_UP.mp3"),
  HAPPY_WAKE: require("@/assets/sounds/HAPPY_WAKE.mp3"),
  MISSION_START: require("@/assets/sounds/MISSION_START.mp3"),
  SOFT_MORNING: require("@/assets/sounds/SOFT_MORNING.mp3"),
};

function createUnavailableNativeAlarm(): NativeAlarmBridgeModule {
  const reject = () =>
    Promise.reject(
      new Error(
        "MornixAlarm native module is unavailable. Use an Expo development build or EAS build; this feature does not work in Expo Go."
      )
    );

  return {
    configureAudioSession: reject,
    prepareAlarmSound: reject,
    scheduleNativePlayback: reject,
    scheduleShutdownWarning: reject,
    configureShutdownWarning: reject,
    cancelShutdownWarning: reject,
    stopAlarm: reject,
    getPendingAlarmId: () => Promise.resolve(null),
  };
}

let nativeAlarmBridge: NativeAlarmBridgeModule;

try {
  nativeAlarmBridge =
    requireNativeModule<NativeAlarmBridgeModule>("MornixAlarm");
} catch {
  nativeAlarmBridge = createUnavailableNativeAlarm();
}

async function getAlarmSoundUri(soundName: string) {
  const soundAsset = ALARM_SOUND_ASSETS[soundName as AlarmSoundName];

  if (!soundAsset) {
    throw new Error(`Unsupported alarm sound: ${soundName}`);
  }

  const asset = Asset.fromModule(soundAsset);
  await asset.downloadAsync();

  const soundUri = asset.localUri ?? asset.uri;

  if (!soundUri) {
    throw new Error(`Unable to resolve alarm sound: ${soundName}`);
  }

  return soundUri;
}

export const NativeAlarm: NativeAlarmModule = {
  configureAudioSession: () => nativeAlarmBridge.configureAudioSession(),

  async prepareAlarmSound(soundName: string) {
    if (nativeAlarmBridge.prepareAlarmSoundFromUri) {
      const soundUri = await getAlarmSoundUri(soundName);
      await nativeAlarmBridge.prepareAlarmSoundFromUri(soundName, soundUri);
      return;
    }

    await nativeAlarmBridge.prepareAlarmSound(soundName);
  },

  async scheduleNativePlayback(
    alarmId: string,
    fireTimestampMs: number,
    soundName: string
  ) {
    if (nativeAlarmBridge.scheduleNativePlaybackFromUri) {
      const soundUri = await getAlarmSoundUri(soundName);
      await nativeAlarmBridge.scheduleNativePlaybackFromUri(
        alarmId,
        fireTimestampMs,
        soundName,
        soundUri
      );
      return;
    }

    await nativeAlarmBridge.scheduleNativePlayback(
      alarmId,
      fireTimestampMs,
      soundName
    );
  },

  stopAlarm: () => nativeAlarmBridge.stopAlarm(),
  scheduleShutdownWarning: (identifier, title, body, delaySeconds) => {
    if (!nativeAlarmBridge.scheduleShutdownWarning) {
      return Promise.reject(
        new Error("MornixAlarm scheduleShutdownWarning is unavailable")
      );
    }

    return nativeAlarmBridge.scheduleShutdownWarning(
      identifier,
      title,
      body,
      delaySeconds
    );
  },
  configureShutdownWarning: (
    identifier,
    title,
    body,
    delaySeconds,
    isEnabled
  ) => {
    if (nativeAlarmBridge.configureShutdownWarning) {
      return nativeAlarmBridge.configureShutdownWarning(
        identifier,
        title,
        body,
        delaySeconds,
        isEnabled
      );
    }

    if (!isEnabled && nativeAlarmBridge.cancelShutdownWarning) {
      return nativeAlarmBridge.cancelShutdownWarning(identifier);
    }

    return Promise.reject(
      new Error("MornixAlarm configureShutdownWarning is unavailable")
    );
  },
  cancelShutdownWarning: (identifier) => {
    if (!nativeAlarmBridge.cancelShutdownWarning) {
      return Promise.reject(
        new Error("MornixAlarm cancelShutdownWarning is unavailable")
      );
    }

    return nativeAlarmBridge.cancelShutdownWarning(identifier);
  },
  getPendingAlarmId: () => nativeAlarmBridge.getPendingAlarmId(),
};
