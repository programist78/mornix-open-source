import { requireNativeView, requireOptionalNativeModule } from "expo";
import * as Device from "expo-device";
import React from "react";
import type { ComponentType } from "react";
import { Platform, StyleProp, View, ViewStyle } from "react-native";
import { PushUpState } from "./pushUps";
import type { StretchExerciseId, StretchSide } from "./stretch";

type PushUpCameraEvent<T> = {
  nativeEvent: T;
};

type PoseCameraEvent<T> = {
  nativeEvent: T;
};

export type MornixPushUpCameraViewProps = {
  style?: ViewStyle;
  targetCount: number;
  onBodyStateChange?: (
    event: PushUpCameraEvent<{ state: PushUpState; message?: string }>
  ) => void;
  onRepCountChange?: (
    event: PushUpCameraEvent<{ count: number; targetCount: number }>
  ) => void;
  onCompleted?: (
    event: PushUpCameraEvent<{ count: number; targetCount: number }>
  ) => void;
  onError?: (event: PushUpCameraEvent<{ message: string }>) => void;
};

export type StretchPoseState = "SEARCHING" | "ALIGNING" | "HOLDING";

export type MornixStretchCameraViewProps = {
  style?: StyleProp<ViewStyle>;
  exerciseId: StretchExerciseId;
  side: StretchSide | null;
  paused: boolean;
  cameraPosition: "front" | "back";
  onPoseStateChange?: (
    event: PoseCameraEvent<{
      state: StretchPoseState;
      score: number;
      correction: string;
    }>
  ) => void;
  onError?: (event: PoseCameraEvent<{ message: string }>) => void;
};

function getNativePushUpCameraView(): ComponentType<MornixPushUpCameraViewProps> | null {
  if (Platform.OS !== "ios" || !Device.isDevice) {
    return null;
  }

  try {
    const poseModule = requireOptionalNativeModule("MornixPose");

    if (!poseModule) {
      return null;
    }

    return requireNativeView<MornixPushUpCameraViewProps>(
      "MornixPose",
      "MornixPushUpCameraView"
    );
  } catch (error) {
    console.warn("MornixPose native view is unavailable", error);
    return null;
  }
}

const NativePushUpCameraView = getNativePushUpCameraView();

function getNativeStretchCameraView(): ComponentType<MornixStretchCameraViewProps> | null {
  if (Platform.OS !== "ios") {
    return null;
  }

  try {
    const poseModule = requireOptionalNativeModule("MornixPose");

    if (!poseModule) {
      return null;
    }

    return requireNativeView<MornixStretchCameraViewProps>(
      "MornixPose",
      "MornixStretchCameraView"
    );
  } catch (error) {
    console.warn("Mornix stretch pose view is unavailable", error);
    return null;
  }
}

const NativeStretchCameraView = getNativeStretchCameraView();

export const isMornixPushUpCameraViewAvailable = Boolean(
  NativePushUpCameraView
);

export const isMornixStretchCameraViewAvailable = Boolean(
  NativeStretchCameraView
);

export function MornixPushUpCameraView(props: MornixPushUpCameraViewProps) {
  const { onError } = props;
  const didReportUnavailableRef = React.useRef(false);

  React.useEffect(() => {
    if (NativePushUpCameraView || didReportUnavailableRef.current) {
      return;
    }

    didReportUnavailableRef.current = true;
    onError?.({
      nativeEvent: {
        message: "NATIVE_PUSH_UP_VIEW_UNAVAILABLE",
      },
    });
  }, [onError]);

  if (!NativePushUpCameraView) {
    return <View style={props.style} />;
  }

  return <NativePushUpCameraView {...props} />;
}

export function MornixStretchCameraView(
  props: MornixStretchCameraViewProps
) {
  const { onError } = props;
  const didReportUnavailableRef = React.useRef(false);

  React.useEffect(() => {
    if (NativeStretchCameraView || didReportUnavailableRef.current) {
      return;
    }

    didReportUnavailableRef.current = true;
    onError?.({
      nativeEvent: {
        message: "NATIVE_STRETCH_VIEW_UNAVAILABLE",
      },
    });
  }, [onError]);

  if (!NativeStretchCameraView) {
    return <View style={props.style} />;
  }

  return <NativeStretchCameraView {...props} />;
}
