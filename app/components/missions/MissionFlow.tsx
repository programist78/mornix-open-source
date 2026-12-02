import { CameraView, useCameraPermissions } from "expo-camera";
import type { CameraCapturedPicture, CameraType } from "expo-camera";
import { Image } from "expo-image";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import {
  Check,
  Delete,
  Flashlight,
  RefreshCw,
  RotateCcw,
  Shuffle,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Svg, { Path } from "react-native-svg";
import {
  ActivityIndicator,
  Animated,
  AppState,
  AppStateStatus,
  Easing,
  InteractionManager,
  LayoutChangeEvent,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Text from "@/components/Text";
import { DrinkWaterMission } from "@/components/missions/DrinkWaterMission";
import { MorningStretchMission } from "@/components/missions/MorningStretchMission";
import { RoutineOverviewScreen } from "@/components/missions/RoutineOverviewScreen";
import {
  MissionShell,
  RoutineMissionProgress,
} from "@/components/missions/MissionShell";
import { WakeTheSunMission } from "@/components/missions/WakeTheSunMission";
import { MISSION_ITEMS } from "@/const/onboarding/screenBlueprints";
import { t } from "@/const/translations";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { Alarm } from "@/src/alarm/alarm.types";
import { AFFIRMATIONS } from "@/src/missions/content/affirmations";
import { BIBLE_VERSES } from "@/src/missions/content/bibleVerses";
import { generateMathProblemSet } from "@/src/missions/math";
import {
  MathMissionDifficulty,
  MissionId,
  MissionLaunchContext,
  MissionSession,
  MissionSettings,
  parseMissionId,
} from "@/src/missions/mission.types";
import {
  getObjectTargetForAlarm,
  getObjectLabel,
  isSupportedObjectId,
  labelMatchesSynonym,
  OBJECT_CONFIDENCE_THRESHOLDS,
  OBJECT_SYNONYMS,
} from "@/src/missions/objects";
import {
  isMornixPushUpCameraViewAvailable,
  MornixPushUpCameraView,
} from "@/src/missions/pose";
import { PushUpState } from "@/src/missions/pushUps";
import { seededDailyPick } from "@/src/missions/random";
import {
  ensureMissionSession,
  getAlarmOccurrenceKey,
  updateActiveMissionSession,
} from "@/src/missions/sessionStore";
import { MornixVision, VisionLabel } from "@/src/missions/vision";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

type CameraMissionKind =
  | "object-hunt"
  | "sky-photo"
  | "make-bed"
  | "wash-face"
  | "prepare-breakfast";
type CameraMissionConfig = {
  title: string;
  description: string;
  defaultCamera: CameraType;
  frameVariant: "standard" | "face";
  launchContext: MissionLaunchContext;
  onCompleted: (photo: CameraCapturedPicture) => Promise<void>;
};
type FocusMaskFrame = {
  x: number;
  y: number;
  width: number;
  height: number;
};
type CameraLayout = {
  width: number;
  height: number;
};
type ReadingItem =
  | (typeof BIBLE_VERSES)[number]
  | (typeof AFFIRMATIONS)[number];

const MIN_CAMERA_MISSION_CONFIDENCE_THRESHOLD = 0.15;
const CAMERA_ACTIVATION_DELAY_MS = 350;

export function MissionFlow({
  alarm,
  launchContext = { mode: "standalone" },
  missionId,
  onCompleted,
}: {
  alarm: Alarm;
  launchContext?: MissionLaunchContext;
  missionId: MissionId;
  onCompleted: () => Promise<void>;
}) {
  const [session, setSession] = useState<MissionSession | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const completionStartedRef = useRef(false);

  useEffect(() => {
    let isMounted = true;

    ensureMissionSession({
      alarmId: alarm.id,
      alarmOccurrenceKey: getAlarmOccurrenceKey(alarm),
      missionId,
    })
      .then((nextSession) => {
        if (isMounted) setSession(nextSession);
      })
      .catch((error) => {
        console.warn("Failed to ensure mission session", error);
      });

    return () => {
      isMounted = false;
    };
  }, [alarm, missionId]);

  const persistSession = useCallback(async (patch: Partial<MissionSession>) => {
    const nextSession = await updateActiveMissionSession(patch);

    if (nextSession) setSession(nextSession);
    return nextSession;
  }, []);

  const completeCurrentMission = useCallback(async () => {
    if (completionStartedRef.current) return;

    try {
      completionStartedRef.current = true;
      setIsCompleting(true);
      await persistSession({ completed: true, progress: 1 });
      await onCompleted();
    } catch (error) {
      console.warn("Failed to complete mission", error);
      completionStartedRef.current = false;
      setIsCompleting(false);
    }
  }, [onCompleted, persistSession]);

  if (!session) {
    return (
      <MissionShell
        launchContext={launchContext}
        missionId={missionId}
        title={getMissionTitle(missionId)}
        subtitle={getMissionSubtitle(missionId)}
      >
        <View style={styles.loadingState}>
          <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
          <Text style={styles.statusText}>{t("missionLoading")}</Text>
        </View>
      </MissionShell>
    );
  }

  if (missionId === "routine") {
    return (
      <RoutineMission
        alarm={alarm}
        completing={isCompleting}
        session={session}
        onRoutineComplete={completeCurrentMission}
        onPersistSession={persistSession}
      />
    );
  }

  return (
    <MissionRenderer
      alarm={alarm}
      completing={isCompleting}
      launchContext={launchContext}
      missionId={missionId}
      session={session}
      onComplete={completeCurrentMission}
      onPersistSession={persistSession}
    />
  );
}

function MissionRenderer({
  alarm,
  completing,
  launchContext,
  missionId,
  onComplete,
  onPersistSession,
  session,
}: {
  alarm: Alarm;
  completing: boolean;
  launchContext: MissionLaunchContext;
  missionId: Exclude<MissionId, "routine">;
  onComplete: () => Promise<void>;
  onPersistSession: (
    patch: Partial<MissionSession>
  ) => Promise<MissionSession | null>;
  session: MissionSession;
}) {
  if (missionId === "drink-water") {
    return (
      <DrinkWaterMission
        completing={completing}
        onComplete={onComplete}
        onPersistSession={onPersistSession}
        session={session}
      />
    );
  }

  if (missionId === "stretch") {
    return (
      <MorningStretchMission
        alarm={alarm}
        completing={completing}
        launchContext={launchContext}
        session={session}
        onComplete={onComplete}
        onPersistSession={onPersistSession}
      />
    );
  }

  if (missionId === "math") {
    return (
      <MathMission
        alarm={alarm}
        completing={completing}
        launchContext={launchContext}
        session={session}
        onComplete={onComplete}
        onPersistSession={onPersistSession}
      />
    );
  }

  if (missionId === "wake-the-sun") {
    return (
      <View style={styles.fullScreenMissionWrap}>
        <WakeTheSunMission
          alarm={alarm}
          completing={completing}
          session={session}
          onComplete={onComplete}
          onPersistSession={onPersistSession}
        />
        {launchContext.mode === "routine" ? (
          <View pointerEvents="none" style={styles.floatingRoutineProgress}>
            <RoutineMissionProgress
              dark
              launchContext={launchContext}
            />
          </View>
        ) : null}
      </View>
    );
  }

  if (missionId === "bible" || missionId === "affirmation") {
    return (
      <ReadingMission
        alarm={alarm}
        completing={completing}
        launchContext={launchContext}
        missionId={missionId}
        session={session}
        onComplete={onComplete}
        onPersistSession={onPersistSession}
      />
    );
  }

  if (missionId === "push-ups") {
    return (
      <PushUpsMission
        alarm={alarm}
        completing={completing}
        launchContext={launchContext}
        session={session}
        onComplete={onComplete}
        onPersistSession={onPersistSession}
      />
    );
  }

  const cameraConfig = getCameraMissionConfig({
    launchContext,
    missionId,
    onComplete,
  });

  return (
    <CameraClassifierMission
      key={missionId}
      alarm={alarm}
      completing={completing}
      config={cameraConfig}
      kind={missionId}
      launchContext={launchContext}
      session={session}
      onComplete={onComplete}
      onPersistSession={onPersistSession}
    />
  );
}

function RoutineMission({
  alarm,
  completing,
  onPersistSession,
  onRoutineComplete,
  session,
}: {
  alarm: Alarm;
  completing: boolean;
  onPersistSession: (
    patch: Partial<MissionSession>
  ) => Promise<MissionSession | null>;
  onRoutineComplete: () => Promise<void>;
  session: MissionSession;
}) {
  const transitionStartedRef = useRef(false);
  const missionSettings = alarm.missionSettings as MissionSettings | null;
  const configuredMissionIds = useMemo(
    () => getRoutineMissionIds(missionSettings),
    [missionSettings]
  );
  const routineMissionIds = useMemo(() => {
    const savedMissionIds = session.routineSelectedMissionIds?.filter(
      (missionId) => missionId !== "routine"
    );

    return savedMissionIds?.length ? savedMissionIds : configuredMissionIds;
  }, [configuredMissionIds, session.routineSelectedMissionIds]);
  const currentIndex = Math.min(
    Math.max(0, session.routineCurrentMissionIndex ?? 0),
    Math.max(0, routineMissionIds.length - 1)
  );
  const currentMissionId = routineMissionIds[currentIndex];

  useEffect(() => {
    if (
      session.routineSelectedMissionIds?.length ||
      configuredMissionIds.length === 0
    ) {
      return;
    }

    onPersistSession({
      routineSelectedMissionIds: configuredMissionIds,
    }).catch((error) => {
      console.warn("Failed to persist routine mission order", error);
    });
  }, [
    configuredMissionIds,
    onPersistSession,
    session.routineSelectedMissionIds,
  ]);

  const startRoutine = useCallback(async () => {
    if (
      completing ||
      transitionStartedRef.current ||
      routineMissionIds.length === 0
    ) {
      return;
    }

    transitionStartedRef.current = true;

    try {
      await onPersistSession({
        ...getResetRoutineChildSessionPatch(),
        routineStarted: true,
        routineCurrentMissionIndex: 0,
        routineSelectedMissionIds: routineMissionIds,
      });
    } finally {
      transitionStartedRef.current = false;
    }
  }, [completing, onPersistSession, routineMissionIds]);

  const completeRoutineMission = useCallback(async () => {
    if (completing || transitionStartedRef.current) return;

    transitionStartedRef.current = true;
    const nextMissionIndex = currentIndex + 1;

    try {
      if (nextMissionIndex >= routineMissionIds.length) {
        await onRoutineComplete();
        return;
      }

      await onPersistSession({
        ...getResetRoutineChildSessionPatch(),
        routineStarted: true,
        routineCurrentMissionIndex: nextMissionIndex,
        routineSelectedMissionIds: routineMissionIds,
      });
    } catch (error) {
      transitionStartedRef.current = false;
      throw error;
    } finally {
      if (nextMissionIndex < routineMissionIds.length) {
        transitionStartedRef.current = false;
      }
    }
  }, [
    completing,
    currentIndex,
    onPersistSession,
    onRoutineComplete,
    routineMissionIds,
  ]);

  if (!session.routineStarted || !currentMissionId) {
    const overviewItems = routineMissionIds.map((missionId, index) => {
      const item = getMissionCatalogItem(missionId);

      return {
        icon: item.icon as number,
        key: `${missionId}:${index}`,
        subtitle: getRoutineMissionMetadata(missionId, missionSettings),
        title: item.title,
      };
    });

    return (
      <RoutineOverviewScreen
        disabled={
          completing ||
          transitionStartedRef.current ||
          routineMissionIds.length === 0
        }
        items={overviewItems}
        loading={completing || transitionStartedRef.current}
        onStart={() => {
          startRoutine().catch((error) => {
            console.warn("Failed to start routine", error);
          });
        }}
      />
    );
  }

  const launchContext: MissionLaunchContext = {
    mode: "routine",
    routineId: `${alarm.id}:${session.startedAtISO}`,
    missionIndex: currentIndex,
    totalMissions: routineMissionIds.length,
  };
  const childAlarm = getRoutineChildAlarm(alarm, currentMissionId);

  return (
    <MissionRenderer
      alarm={childAlarm}
      completing={completing || transitionStartedRef.current}
      launchContext={launchContext}
      missionId={currentMissionId}
      session={session}
      onComplete={completeRoutineMission}
      onPersistSession={onPersistSession}
    />
  );
}

function getRoutineMissionIds(missionSettings: MissionSettings | null) {
  return (missionSettings?.routine?.selectedMissionIds ?? []).flatMap(
    (missionId) => {
      const parsedMissionId = parseMissionId(missionId);

      return parsedMissionId && parsedMissionId !== "routine"
        ? [parsedMissionId]
        : [];
    }
  );
}

function getResetRoutineChildSessionPatch(): Partial<MissionSession> {
  return {
    completed: false,
    correctCount: undefined,
    currentProblemIndex: undefined,
    drinkWaterSipCount: undefined,
    failedAttempts: undefined,
    problemSet: undefined,
    progress: 0,
    stretchStageElapsedMs: undefined,
    stretchStageIndex: undefined,
    stretchStartedAtISO: undefined,
    targetId: undefined,
    targetLabel: undefined,
  };
}

function getRoutineChildAlarm(alarm: Alarm, missionId: MissionId): Alarm {
  const missionSettings = alarm.missionSettings as MissionSettings | null;
  const nestedSettings = missionSettings?.routine?.missionSettings;

  return {
    ...alarm,
    selectedMissionIds: [missionId],
    missionSettings: {
      math: nestedSettings?.math ?? null,
      objectHunt: nestedSettings?.objectHunt ?? null,
      pushUps: nestedSettings?.pushUps ?? null,
      routine: null,
      stretch: nestedSettings?.stretch ?? null,
      wakeTheSun: nestedSettings?.wakeTheSun ?? null,
    } satisfies MissionSettings,
  };
}

function getMissionCatalogItem(missionId: MissionId) {
  const catalogItem = MISSION_ITEMS.find((item) => item.id === missionId);

  return {
    icon:
      catalogItem?.icon ??
      (missionId === "push-ups"
        ? require("@/assets/images/push-ups.png")
        : require("@/assets/images/header-icon.png")),
    title: catalogItem?.title ?? getMissionTitle(missionId),
  };
}

function getRoutineMissionMetadata(
  missionId: MissionId,
  missionSettings: MissionSettings | null
) {
  if (missionId !== "stretch") return null;

  return t("missionDurationMinutes", {
    count:
      missionSettings?.routine?.missionSettings?.stretch?.stretchDurationMn ?? 5,
  });
}

function getCameraMissionConfig({
  launchContext,
  missionId,
  onComplete,
}: {
  launchContext: MissionLaunchContext;
  missionId: CameraMissionKind;
  onComplete: () => Promise<void>;
}): CameraMissionConfig | undefined {
  if (missionId === "wash-face") {
    return {
      title: t("missionWashFaceTitle"),
      description: t("missionWashFaceRuntimeSubtitle"),
      defaultCamera: "front",
      frameVariant: "face",
      launchContext,
      onCompleted: async () => onComplete(),
    };
  }

  if (missionId === "prepare-breakfast") {
    return {
      title: t("missionPrepareBreakfastTitle"),
      description: t("missionPrepareBreakfastRuntimeSubtitle"),
      defaultCamera: "back",
      frameVariant: "standard",
      launchContext,
      onCompleted: async () => onComplete(),
    };
  }

  return undefined;
}

function CameraClassifierMission({
  alarm,
  completing,
  config,
  kind,
  launchContext,
  session,
  onComplete,
  onPersistSession,
}: {
  alarm: Alarm;
  completing: boolean;
  config?: CameraMissionConfig;
  kind: CameraMissionKind;
  launchContext: MissionLaunchContext;
  session: MissionSession;
  onComplete: () => Promise<void>;
  onPersistSession: (patch: Partial<MissionSession>) => Promise<MissionSession | null>;
}) {
  const cameraScreenRef = useRef<View | null>(null);
  const cameraRef = useRef<CameraView | null>(null);
  const focusFrameRef = useRef<View | null>(null);
  const captureStartedRef = useRef(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [appState, setAppState] = useState<AppStateStatus>(
    AppState.currentState
  );
  const [isScreenFocused, setIsScreenFocused] = useState(false);
  const [isCameraActivationReady, setIsCameraActivationReady] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<CameraType>(() =>
    config?.defaultCamera ?? "back"
  );
  const [cameraRetryKey, setCameraRetryKey] = useState(0);
  const [cameraMountError, setCameraMountError] = useState(false);
  const [isTorchEnabled, setIsTorchEnabled] = useState(false);
  const [focusMaskFrame, setFocusMaskFrame] = useState<FocusMaskFrame | null>(
    null
  );
  const [cameraLayout, setCameraLayout] = useState<CameraLayout | null>(null);
  const [isRouletteDone, setIsRouletteDone] = useState(
    () => kind !== "object-hunt" || Boolean(session.targetId)
  );
  const [rouletteIndex, setRouletteIndex] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isImmediateCaptureMission = Boolean(config);
  const effectiveLaunchContext = config?.launchContext ?? launchContext;
  const cameraLayoutContextKey =
    effectiveLaunchContext.mode === "routine"
      ? `${effectiveLaunchContext.missionIndex}:${effectiveLaunchContext.totalMissions}`
      : "standalone";
  const frameVariant = config?.frameVariant ?? "standard";
  const targetCandidates = useMemo(() => getObjectTargetCandidates(alarm), [
    alarm,
  ]);
  const target = useMemo(() => getTargetForCameraMission(kind, alarm, session), [
    alarm,
    kind,
    session,
  ]);
  const displayedTarget = kind === "object-hunt" && !isRouletteDone
    ? targetCandidates[rouletteIndex] ?? target
    : target;
  const isCameraActive =
    permission?.granted === true &&
    appState === "active" &&
    isScreenFocused &&
    isCameraActivationReady;
  const isCaptureDisabled =
    !permission?.granted ||
    !isCameraActive ||
    !isCameraReady ||
    cameraMountError ||
    isChecking ||
    completing ||
    !isRouletteDone;
  const isPickAgainDisabled =
    isChecking ||
    completing ||
    isImmediateCaptureMission ||
    (kind === "object-hunt" && targetCandidates.length <= 1);

  useFocusEffect(
    useCallback(() => {
      let isCancelled = false;
      let activationTimeout: ReturnType<typeof setTimeout> | null = null;

      setIsScreenFocused(true);
      setIsCameraReady(false);
      setCameraMountError(false);
      setIsCameraActivationReady(false);

      const interactionTask = InteractionManager.runAfterInteractions(() => {
        activationTimeout = setTimeout(() => {
          if (!isCancelled) {
            setIsCameraActivationReady(true);
          }
        }, CAMERA_ACTIVATION_DELAY_MS);
      });

      return () => {
        isCancelled = true;
        interactionTask.cancel();

        if (activationTimeout) {
          clearTimeout(activationTimeout);
        }

        setIsScreenFocused(false);
        setIsCameraActivationReady(false);
        setIsCameraReady(false);
        setIsTorchEnabled(false);
      };
    }, [])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      setAppState(nextState);

      if (nextState !== "active") {
        setIsCameraReady(false);
        setIsTorchEnabled(false);
      }
    });

    return () => subscription.remove();
  }, []);

  const updateFocusMaskFrame = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        cameraScreenRef.current?.measureInWindow((rootX, rootY) => {
          focusFrameRef.current?.measureInWindow(
            (frameX, frameY, frameWidth, frameHeight) => {
              if (frameWidth <= 0 || frameHeight <= 0) return;

              const nextFrame = {
                x: Math.round(frameX - rootX),
                y: Math.round(frameY - rootY),
                width: Math.round(frameWidth),
                height: Math.round(frameHeight),
              };

              setFocusMaskFrame((currentFrame) => {
                const isSameFrame =
                  currentFrame?.x === nextFrame.x &&
                  currentFrame?.y === nextFrame.y &&
                  currentFrame?.width === nextFrame.width &&
                  currentFrame?.height === nextFrame.height;

                return isSameFrame ? currentFrame : nextFrame;
              });
            }
          );
        });
      });
    });
  }, []);

  const handleCameraScreenLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;

      setCameraLayout((currentLayout) => {
        const nextLayout = {
          width: Math.round(width),
          height: Math.round(height),
        };

        return currentLayout?.width === nextLayout.width &&
          currentLayout?.height === nextLayout.height
          ? currentLayout
          : nextLayout;
      });
      updateFocusMaskFrame();
    },
    [updateFocusMaskFrame]
  );

  useEffect(() => {
    if (kind !== "object-hunt") return;

    const needsTarget =
      !session.targetId || !session.targetLabel || session.targetId !== target.targetId;

    if (!needsTarget) return;

    onPersistSession({
      targetId: target.targetId,
      targetLabel: target.targetLabel,
    }).catch((persistError) => {
      console.warn("Failed to persist object target", persistError);
    });
  }, [kind, onPersistSession, session.targetId, session.targetLabel, target]);

  useEffect(() => {
    if (kind !== "object-hunt" || isRouletteDone) return;

    const startedAt = Date.now();
    const interval = setInterval(() => {
      setRouletteIndex((current) => (current + 1) % targetCandidates.length);

      if (Date.now() - startedAt >= 3000) {
        setIsRouletteDone(true);
        clearInterval(interval);
      }
    }, 140);

    return () => clearInterval(interval);
  }, [isRouletteDone, kind, targetCandidates.length]);

  useEffect(() => {
    updateFocusMaskFrame();
  }, [
    cameraLayoutContextKey,
    displayedTarget.targetId,
    error,
    isRouletteDone,
    status,
    updateFocusMaskFrame,
  ]);

  const pickAgain = async () => {
    if (isChecking || completing) return;

    setError(null);
    setStatus(null);

    if (kind !== "object-hunt" || targetCandidates.length <= 1) {
      return;
    }

    const currentIndex = targetCandidates.findIndex(
      (candidate) => candidate.targetId === target.targetId
    );
    const nextTarget =
      targetCandidates[
        currentIndex >= 0
          ? (currentIndex + 1) % targetCandidates.length
          : 0
      ];

    setIsRouletteDone(true);
    await onPersistSession({
      targetId: nextTarget.targetId,
      targetLabel: nextTarget.targetLabel,
      progress: 0,
    });
  };

  const flipCamera = () => {
    setCameraFacing((current) => {
      const nextFacing = current === "back" ? "front" : "back";

      if (nextFacing === "front") {
        setIsTorchEnabled(false);
      }

      return nextFacing;
    });
  };

  const captureAndCheck = async () => {
    if (
      !cameraRef.current ||
      !isCameraActive ||
      captureStartedRef.current ||
      isChecking ||
      completing ||
      !isRouletteDone
    ) {
      return;
    }

    try {
      captureStartedRef.current = true;
      setIsChecking(true);
      setError(null);
      setStatus(
        isImmediateCaptureMission ? null : t("missionCheckingPhoto")
      );

      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.72,
        skipProcessing: false,
      });

      if (config) {
        await config.onCompleted(photo);
        return;
      }

      const classificationUri = await cropPhotoToFocusFrame({
        focusFrame: focusMaskFrame,
        imageHeight: photo.height,
        imageUri: photo.uri,
        imageWidth: photo.width,
        previewLayout: cameraLayout,
      });
      const labels = await classifyMissionPhoto({
        croppedImageUri: classificationUri,
        originalImageUri: photo.uri,
      });
      const accepted = isCameraMissionAccepted(
        kind,
        displayedTarget.targetId,
        labels
      );

      if (accepted) {
        setStatus(t("missionAccepted"));
        await onComplete();
        return;
      }

      setStatus(null);
      setError(t("missionPhotoRetry"));
      analytics.capture(ANALYTICS_EVENTS.missionAttemptFailed, {
        mission_type: kind,
        failure_reason: "photo_not_accepted",
        launch_mode: effectiveLaunchContext.mode,
      });
    } catch (captureError) {
      console.warn("Failed to verify mission photo", captureError);
      setStatus(null);
      setError(t("missionCameraError"));
      analytics.capture(ANALYTICS_EVENTS.missionAttemptFailed, {
        mission_type: kind,
        failure_reason: "camera_or_classification_error",
        launch_mode: effectiveLaunchContext.mode,
      });
    } finally {
      captureStartedRef.current = false;
      setIsChecking(false);
    }
  };

  if (!permission) {
    return (
      <MissionShell
        launchContext={effectiveLaunchContext}
        missionId={kind}
        title={getMissionTitle(kind)}
        subtitle={getMissionSubtitle(kind)}
      >
        <View style={styles.permissionBox}>
          <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
        </View>
      </MissionShell>
    );
  }

  if (!permission.granted) {
    return (
      <MissionShell
        launchContext={effectiveLaunchContext}
        missionId={kind}
        title={getMissionTitle(kind)}
        subtitle={getMissionSubtitle(kind)}
      >
        <View style={styles.permissionBox}>
          <Text style={styles.statusText}>{t("missionCameraPermission")}</Text>
          <GradientButton
            disabled={false}
            label={
              permission.canAskAgain
                ? t("missionGrantCamera")
                : t("missionOpenSettings")
            }
            onPress={() => {
              if (permission.canAskAgain) {
                requestPermission().catch((error) => {
                  console.warn("Failed to request camera permission", error);
                });
                return;
              }

              Linking.openSettings().catch((error) => {
                console.warn("Failed to open app settings", error);
              });
            }}
          />
        </View>
      </MissionShell>
    );
  }

  return (
    <View
      ref={cameraScreenRef}
      onLayout={handleCameraScreenLayout}
      style={styles.cameraMissionScreen}
    >
      {isCameraActive ? (
        <CameraView
          key={cameraRetryKey}
          ref={cameraRef}
          active
          enableTorch={cameraFacing === "back" && isTorchEnabled}
          facing={cameraFacing}
          onCameraReady={() => setIsCameraReady(true)}
          onMountError={(event) => {
            console.warn("Mission camera unavailable", event);
            setCameraMountError(true);
            setIsCameraReady(false);
            setError(t("missionCameraUnavailable"));
          }}
          style={styles.cameraMissionPreview}
        />
      ) : (
        <View style={[styles.cameraMissionPreview, styles.cameraWarmup]}>
          <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
        </View>
      )}
      {focusMaskFrame && cameraLayout ? (
        <CameraScannerMask
          frame={focusMaskFrame}
          frameVariant={frameVariant}
          layout={cameraLayout}
        />
      ) : null}

      <SafeAreaView
        onLayout={updateFocusMaskFrame}
        style={styles.cameraMissionSafeArea}
      >
        <View
          onLayout={updateFocusMaskFrame}
          style={styles.cameraBrandHeader}
        >
          <Image
            source={require("@/assets/images/header-icon.png")}
            style={styles.cameraBrandIcon}
            contentFit="cover"
            contentPosition="bottom right"
          />
          <Text style={styles.cameraBrandTitle}>{t("appName")}</Text>
        </View>

        <View
          onLayout={updateFocusMaskFrame}
          style={styles.cameraMissionMiddle}
        >
          <View
            onLayout={updateFocusMaskFrame}
            style={styles.cameraTargetBlock}
          >
            <RoutineMissionProgress
              dark
              launchContext={effectiveLaunchContext}
            />
            {!isImmediateCaptureMission ? (
              <Text style={styles.cameraTargetIcon}>
                {getCameraTargetIcon(kind, displayedTarget.targetId)}
              </Text>
            ) : null}
            <Text
              numberOfLines={2}
              style={styles.cameraTargetTitle}
            >
              {isImmediateCaptureMission
                ? config?.title
                : displayedTarget.targetLabel}
            </Text>
            {isImmediateCaptureMission ? (
              <Text style={styles.cameraMissionInstruction}>
                {config?.description}
              </Text>
            ) : null}
            {kind === "object-hunt" && !isRouletteDone ? (
              <Text style={styles.cameraTargetHint}>
                {t("missionObjectRoulette")}
              </Text>
            ) : null}
            {!isImmediateCaptureMission ? (
              <Pressable
                disabled={isPickAgainDisabled}
                onPress={() => {
                  pickAgain().catch((pickError) => {
                    console.warn("Failed to pick another object", pickError);
                  });
                }}
                style={({ pressed }) => [
                  styles.pickAgainButton,
                  pressed && styles.pickAgainButtonPressed,
                  isPickAgainDisabled && styles.pickAgainButtonDisabled,
                ]}
              >
                <Shuffle size={16} color={ONBOARDING_THEME.text} />
                <Text style={styles.pickAgainText}>{t("missionPickAgain")}</Text>
              </Pressable>
            ) : null}
          </View>

          <View
            onLayout={updateFocusMaskFrame}
            pointerEvents="none"
            style={styles.focusFrameWrap}
          >
            <CameraFocusFrame
              frameVariant={frameVariant}
              frameRef={focusFrameRef}
              onLayout={updateFocusMaskFrame}
            />
          </View>

          {status || error ? (
            <View style={styles.cameraStatusWrap}>
              {status ? <Text style={styles.cameraStatusText}>{status}</Text> : null}
              {error ? (
                <View style={styles.cameraErrorPill}>
                  <RotateCcw size={16} color={ONBOARDING_THEME.surface} />
                  <Text style={styles.cameraErrorText}>{error}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
          {cameraMountError ? (
            <Pressable
              onPress={() => {
                setCameraMountError(false);
                setError(null);
                setIsCameraReady(false);
                setCameraRetryKey((current) => current + 1);
              }}
              style={({ pressed }) => [
                styles.cameraRetryButton,
                pressed && styles.pickAgainButtonPressed,
              ]}
            >
              <RotateCcw size={18} color={ONBOARDING_THEME.text} />
              <Text style={styles.pickAgainText}>{t("missionCameraRetry")}</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.cameraControls}>
          <CameraControlButton
            active={cameraFacing === "back" && isTorchEnabled}
            disabled={cameraFacing !== "back"}
            label={t("missionToggleTorch")}
            onPress={() => setIsTorchEnabled((current) => !current)}
          >
            <Flashlight
              size={30}
              color={ONBOARDING_THEME.surface}
              strokeWidth={2.4}
            />
          </CameraControlButton>

          <Pressable
            accessibilityLabel={t("missionCapture")}
            disabled={isCaptureDisabled}
            onPress={captureAndCheck}
            style={({ pressed }) => [
              styles.shutterButton,
              pressed && !isCaptureDisabled && styles.shutterButtonPressed,
              isCaptureDisabled && styles.shutterButtonDisabled,
            ]}
          >
            <View style={styles.shutterButtonInner}>
              {isChecking ? (
                <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
              ) : null}
            </View>
          </Pressable>

          <CameraControlButton
            active={false}
            disabled={isChecking}
            label={t("missionFlipCamera")}
            onPress={flipCamera}
          >
            <RefreshCw
              size={32}
              color={ONBOARDING_THEME.surface}
              strokeWidth={2.4}
            />
          </CameraControlButton>
        </View>
      </SafeAreaView>
    </View>
  );
}

function MathMission({
  alarm,
  completing,
  launchContext,
  session,
  onComplete,
  onPersistSession,
}: {
  alarm: Alarm;
  completing: boolean;
  launchContext: MissionLaunchContext;
  session: MissionSession;
  onComplete: () => Promise<void>;
  onPersistSession: (patch: Partial<MissionSession>) => Promise<MissionSession | null>;
}) {
  const missionSettings = alarm.missionSettings as MissionSettings | null;
  const difficulty = missionSettings?.math?.difficulty ?? "VERY_EASY";
  const problemCount = missionSettings?.math?.problemCount ?? 10;
  const problemSet = useMemo(() => {
    return session.problemSet?.length
      ? session.problemSet
      : generateMathProblemSet({
          alarmId: alarm.id,
          nextFireDateISO: alarm.nextFireDateISO,
          difficulty,
          problemCount,
        });
  }, [
    alarm.id,
    alarm.nextFireDateISO,
    difficulty,
    problemCount,
    session.problemSet,
  ]);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const shake = useRef(new Animated.Value(0)).current;
  const currentProblemIndex = Math.min(
    session.currentProblemIndex ?? 0,
    problemSet.length - 1
  );
  const currentProblem = problemSet[currentProblemIndex];
  const correctCount = session.correctCount ?? currentProblemIndex;

  useEffect(() => {
    if (session.problemSet?.length) return;

    onPersistSession({
      problemSet,
      currentProblemIndex,
      correctCount,
      progress: correctCount / problemSet.length,
    }).catch((error) => {
      console.warn("Failed to persist math problem set", error);
    });
  }, [
    correctCount,
    currentProblemIndex,
    onPersistSession,
    problemSet,
    session.problemSet,
  ]);

  const submitAnswer = async () => {
    if (completing || !answer.trim()) return;

    if (Number(answer) !== currentProblem.answer) {
      analytics.capture(ANALYTICS_EVENTS.missionAttemptFailed, {
        mission_type: "math",
        failure_reason: "incorrect_answer",
        difficulty,
        problem_index: currentProblemIndex,
      });
      setError(t("missionMathWrong"));
      Animated.sequence([
        Animated.timing(shake, {
          toValue: 1,
          duration: 70,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shake, {
          toValue: -1,
          duration: 70,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(shake, {
          toValue: 0,
          duration: 70,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ]).start();
      return;
    }

    setError(null);
    setAnswer("");

    const nextCorrectCount = correctCount + 1;
    const nextProblemIndex = currentProblemIndex + 1;

    if (nextProblemIndex >= problemSet.length) {
      await onPersistSession({
        correctCount: nextCorrectCount,
        currentProblemIndex: currentProblemIndex,
        progress: 1,
      });
      await onComplete();
      return;
    }

    await onPersistSession({
      correctCount: nextCorrectCount,
      currentProblemIndex: nextProblemIndex,
      progress: nextCorrectCount / problemSet.length,
    });
  };

  const inputTranslateX = shake.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [-12, 0, 12],
  });

  return (
    <MissionShell
      launchContext={launchContext}
      missionId="math"
      title={getMissionTitle("math")}
      subtitle={getMissionSubtitle("math")}
    >
      <View style={styles.cardContent}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressText}>
            {t("missionProgressCount", {
              current: String(correctCount),
              total: String(problemSet.length),
            })}
          </Text>
          <Text style={styles.progressText}>
            {t(getDifficultyLabelKey(difficulty))}
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.round((correctCount / problemSet.length) * 100)}%` },
            ]}
          />
        </View>

        <Text style={styles.mathExpression}>{currentProblem.expression}</Text>
        <Animated.View
          style={[
            styles.answerBox,
            { transform: [{ translateX: inputTranslateX }] },
          ]}
        >
          <Text style={styles.answerText}>{answer || "0"}</Text>
        </Animated.View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.keypad}>
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "-", "0"].map(
            (key) => (
              <Pressable
                key={key}
                onPress={() => {
                  setError(null);
                  setAnswer((current) => `${current}${key}`);
                }}
                style={({ pressed }) => [
                  styles.keyButton,
                  pressed && styles.keyButtonPressed,
                ]}
              >
                <Text style={styles.keyText}>{key}</Text>
              </Pressable>
            )
          )}
          <Pressable
            onPress={() => {
              setAnswer((current) => current.slice(0, -1));
              setError(null);
            }}
            style={({ pressed }) => [
              styles.keyButton,
              pressed && styles.keyButtonPressed,
            ]}
          >
            <Delete size={22} color={ONBOARDING_THEME.text} />
          </Pressable>
        </View>

        <GradientButton
          disabled={!answer.trim() || completing}
          label={t("missionMathSubmit")}
          onPress={submitAnswer}
        />
      </View>
    </MissionShell>
  );
}

function ReadingMission({
  alarm,
  completing,
  launchContext,
  missionId,
  session,
  onComplete,
  onPersistSession,
}: {
  alarm: Alarm;
  completing: boolean;
  launchContext: MissionLaunchContext;
  missionId: "bible" | "affirmation";
  session: MissionSession;
  onComplete: () => Promise<void>;
  onPersistSession: (patch: Partial<MissionSession>) => Promise<MissionSession | null>;
}) {
  const localDate = new Date().toLocaleDateString("en-CA");
  const item = useMemo<ReadingItem>(() => {
    const seed = `${alarm.id}:${localDate}`;

    if (missionId === "bible") {
      const selected = session.targetId
        ? BIBLE_VERSES.find((verse) => verse.id === session.targetId)
        : null;
      return selected ?? seededDailyPick(BIBLE_VERSES, seed);
    }

    const selected = session.targetId
      ? AFFIRMATIONS.find((affirmation) => affirmation.id === session.targetId)
      : null;
    return selected ?? seededDailyPick(AFFIRMATIONS, seed);
  }, [alarm.id, localDate, missionId, session.targetId]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const minReadSeconds = item.minReadSeconds;
  const progress = Math.min(1, elapsedSeconds / minReadSeconds);
  const isReady = elapsedSeconds >= minReadSeconds;

  useEffect(() => {
    if (session.targetId === item.id) return;

    onPersistSession({
      targetId: item.id,
      targetLabel: isBibleVerse(item) ? item.reference : item.text,
    }).catch((error) => {
      console.warn("Failed to persist reading target", error);
    });
  }, [item, onPersistSession, session.targetId]);

  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedSeconds((current) => current + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  return (
    <MissionShell
      fillContent
      launchContext={launchContext}
      missionId={missionId}
      title={getMissionTitle(missionId)}
      subtitle={getMissionSubtitle(missionId)}
    >
      <View style={[styles.cardContent, styles.readingDockedContent]}>
        <View style={styles.readingCard}>
          {isBibleVerse(item) ? (
            <Text style={styles.readingReference}>{item.reference}</Text>
          ) : null}
          <Text style={styles.readingText}>{item.text}</Text>
        </View>

        <View style={styles.readingActionBlock}>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.round(progress * 100)}%` },
              ]}
            />
          </View>
          <Text style={styles.statusText}>
            {isReady
              ? t("missionReadingReady")
              : t("missionReadingTimer", {
                  seconds: String(Math.max(0, minReadSeconds - elapsedSeconds)),
                })}
          </Text>
          <GradientButton
            disabled={!isReady || completing}
            label={t("missionReadyButton")}
            onPress={onComplete}
          />
        </View>
      </View>
    </MissionShell>
  );
}

function isBibleVerse(item: ReadingItem): item is (typeof BIBLE_VERSES)[number] {
  return "reference" in item;
}

function PushUpsMission({
  alarm,
  completing,
  launchContext,
  session,
  onComplete,
  onPersistSession,
}: {
  alarm: Alarm;
  completing: boolean;
  launchContext: MissionLaunchContext;
  session: MissionSession;
  onComplete: () => Promise<void>;
  onPersistSession: (patch: Partial<MissionSession>) => Promise<MissionSession | null>;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const missionSettings = alarm.missionSettings as MissionSettings | null;
  const targetCount = normalizePushUpTargetCount(
    missionSettings?.pushUps?.pushUpCount
  );
  const [count, setCount] = useState(Math.round(session.progress * targetCount));
  const [state, setState] = useState<PushUpState>("WAITING_FOR_BODY");
  const [error, setError] = useState<string | null>(null);
  const isNativePushUpUnavailable =
    Platform.OS === "ios" && !isMornixPushUpCameraViewAvailable;

  const completePushUps = useCallback(async () => {
    await onPersistSession({ progress: 1 });
    await onComplete();
  }, [onComplete, onPersistSession]);

  if (!permission) {
    return (
      <MissionShell
        launchContext={launchContext}
        missionId="push-ups"
        title={getMissionTitle("push-ups")}
        subtitle={getMissionSubtitle("push-ups")}
      >
        <View style={styles.permissionBox}>
          <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
        </View>
      </MissionShell>
    );
  }

  if (!permission.granted) {
    return (
      <MissionShell
        launchContext={launchContext}
        missionId="push-ups"
        title={getMissionTitle("push-ups")}
        subtitle={getMissionSubtitle("push-ups")}
      >
        <View style={styles.permissionBox}>
          <Text style={styles.statusText}>{t("missionCameraPermission")}</Text>
          <GradientButton
            disabled={false}
            label={t("missionGrantCamera")}
            onPress={requestPermission}
          />
        </View>
      </MissionShell>
    );
  }

  return (
    <View style={styles.pushUpMissionScreen}>
      <MornixPushUpCameraView
        targetCount={targetCount}
        onBodyStateChange={(event) => {
          setState(event.nativeEvent.state);
        }}
        onCompleted={(event) => {
          const completedCount = Math.max(0, event.nativeEvent.count);
          setCount(completedCount);

          if (completedCount < targetCount) {
            console.warn("Ignoring premature push-up completion", {
              count: completedCount,
              targetCount,
            });
            return;
          }

          completePushUps().catch((completeError) => {
            console.warn("Failed to complete push-up mission", completeError);
          });
        }}
        onError={(event) => {
          setError(
            event.nativeEvent.message === "NATIVE_PUSH_UP_VIEW_UNAVAILABLE"
              ? t("missionPushUpsNativeUnavailable")
              : event.nativeEvent.message
          );
        }}
        onRepCountChange={(event) => {
          const nextCount = Math.max(0, event.nativeEvent.count);
          setCount(nextCount);
          onPersistSession({
            progress: Math.min(1, nextCount / targetCount),
          }).catch((persistError) => {
            console.warn("Failed to persist push-up progress", persistError);
          });
        }}
        style={styles.cameraMissionPreview}
      />
      <View pointerEvents="none" style={styles.pushUpMissionScrim} />

      <SafeAreaView style={styles.pushUpMissionSafeArea}>
        <View style={styles.cameraBrandHeader}>
          <Image
            source={require("@/assets/images/header-icon.png")}
            style={styles.cameraBrandIcon}
            contentFit="cover"
            contentPosition="bottom right"
          />
          <Text style={styles.cameraBrandTitle}>{t("appName")}</Text>
        </View>

        <View style={styles.pushUpMissionMiddle}>
          <RoutineMissionProgress dark launchContext={launchContext} />
          <PushUpGuideLines />
          <Text style={styles.pushUpGuideDescription}>
            {t("missionPushUpsGuide")}
          </Text>
        </View>

        <View style={styles.pushUpCounterPanel}>
          <Text style={styles.pushUpCounterValue}>
            {t("missionProgressCount", {
              current: String(count),
              total: String(targetCount),
            })}
          </Text>
          <Text style={styles.pushUpStateText}>
            {t(getPushUpStateLabelKey(state))}
          </Text>
          {Platform.OS !== "ios" ? (
            <Text style={styles.pushUpErrorText}>
              {t("missionPushUpsIosOnly")}
            </Text>
          ) : null}
          {isNativePushUpUnavailable ? (
            <Text style={styles.pushUpErrorText}>
              {t("missionPushUpsNativeUnavailable")}
            </Text>
          ) : null}
          {error && !isNativePushUpUnavailable ? (
            <Text style={styles.pushUpErrorText}>{error}</Text>
          ) : null}
          {completing ? (
            <ActivityIndicator color={ONBOARDING_THEME.surface} />
          ) : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

function GradientButton({
  disabled,
  label,
  onPress,
}: {
  disabled: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.gradientButton,
        pressed && !disabled && styles.gradientButtonPressed,
        disabled && styles.gradientButtonDisabled,
      ]}
    >
      <LinearGradient
        colors={[
          ONBOARDING_THEME.gradientStart,
          ONBOARDING_THEME.gradientMiddle,
          ONBOARDING_THEME.gradientEnd,
        ]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.gradientButtonFill}
      >
        <Check size={20} color={ONBOARDING_THEME.surface} />
        <Text style={styles.gradientButtonText}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

function CameraControlButton({
  active,
  children,
  disabled,
  label,
  onPress,
}: {
  active: boolean;
  children: React.ReactNode;
  disabled: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.cameraControlButton,
        active && styles.cameraControlButtonActive,
        pressed && !disabled && styles.cameraControlButtonPressed,
        disabled && styles.cameraControlButtonDisabled,
      ]}
    >
      {children}
    </Pressable>
  );
}

function CameraScannerMask({
  frame,
  frameVariant,
  layout,
}: {
  frame: FocusMaskFrame;
  frameVariant: CameraMissionConfig["frameVariant"];
  layout: CameraLayout;
}) {
  if (frameVariant === "face") {
    return (
      <Svg
        pointerEvents="none"
        preserveAspectRatio="none"
        style={styles.scannerMaskLayer}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
      >
        <Path
          d={getFaceScannerMaskPath(frame, layout)}
          fill={ONBOARDING_THEME.scannerMask}
          fillRule="evenodd"
        />
      </Svg>
    );
  }

  const frameBottom = frame.y + frame.height;
  const frameRight = frame.x + frame.width;

  return (
    <View pointerEvents="none" style={styles.scannerMaskLayer}>
      <View
        style={[
          styles.scannerMaskBand,
          styles.scannerMaskTop,
          { height: Math.max(0, frame.y) },
        ]}
      />
      <View
        style={[
          styles.scannerMaskBand,
          styles.scannerMaskLeft,
          {
            top: frame.y,
            width: Math.max(0, frame.x),
            height: frame.height,
          },
        ]}
      />
      <View
        style={[
          styles.scannerMaskBand,
          styles.scannerMaskRight,
          {
            top: frame.y,
            left: frameRight,
            height: frame.height,
          },
        ]}
      />
      <View
        style={[
          styles.scannerMaskBand,
          styles.scannerMaskBottom,
          { top: frameBottom },
        ]}
      />
    </View>
  );
}

function getFaceScannerMaskPath(
  frame: FocusMaskFrame,
  layout: CameraLayout
) {
  const scaleX = frame.width / 260;
  const scaleY = frame.height / 400;
  const x = (value: number) => frame.x + value * scaleX;
  const y = (value: number) => frame.y + value * scaleY;

  return [
    `M0 0 H${layout.width} V${layout.height} H0 Z`,
    `M${x(78)} ${y(5)}`,
    `H${x(182)}`,
    `C${x(225)} ${y(5)} ${x(255)} ${y(39)} ${x(255)} ${y(82)}`,
    `V${y(318)}`,
    `C${x(255)} ${y(361)} ${x(225)} ${y(395)} ${x(182)} ${y(395)}`,
    `H${x(78)}`,
    `C${x(35)} ${y(395)} ${x(5)} ${y(361)} ${x(5)} ${y(318)}`,
    `V${y(82)}`,
    `C${x(5)} ${y(39)} ${x(35)} ${y(5)} ${x(78)} ${y(5)}`,
    "Z",
  ].join(" ");
}

function CameraFocusFrame({
  frameVariant,
  frameRef,
  onLayout,
}: {
  frameVariant: CameraMissionConfig["frameVariant"];
  frameRef?: React.Ref<View>;
  onLayout?: () => void;
}) {
  if (frameVariant === "face") {
    return (
      <View
        ref={frameRef}
        onLayout={onLayout}
        style={[styles.focusFrame, styles.focusFrameFace]}
      >
        <Svg
          pointerEvents="none"
          preserveAspectRatio="none"
          style={styles.faceFocusFrameSvg}
          viewBox="0 0 260 400"
        >
          <Path
            d="M110 5 H78 C35 5 5 39 5 82 V112"
            fill="none"
            stroke={ONBOARDING_THEME.cameraGuideAccent}
            strokeLinecap="round"
            strokeWidth={5}
          />
          <Path
            d="M150 5 H182 C225 5 255 39 255 82 V112"
            fill="none"
            stroke={ONBOARDING_THEME.cameraGuideAccent}
            strokeLinecap="round"
            strokeWidth={5}
          />
          <Path
            d="M5 210 V318 C5 361 35 395 78 395 H110"
            fill="none"
            stroke={ONBOARDING_THEME.cameraGuideAccent}
            strokeLinecap="round"
            strokeWidth={5}
          />
          <Path
            d="M255 210 V318 C255 361 225 395 182 395 H150"
            fill="none"
            stroke={ONBOARDING_THEME.cameraGuideAccent}
            strokeLinecap="round"
            strokeWidth={5}
          />
        </Svg>
      </View>
    );
  }

  return (
    <View
      ref={frameRef}
      onLayout={onLayout}
      style={[
        styles.focusFrame,
        styles.focusFrameStandard,
      ]}
    >
      <View style={[styles.focusCorner, styles.focusCornerTopLeft]} />
      <View style={[styles.focusCorner, styles.focusCornerTopRight]} />
      <View style={[styles.focusCorner, styles.focusCornerBottomLeft]} />
      <View style={[styles.focusCorner, styles.focusCornerBottomRight]} />
      <View style={[styles.focusSideTick, styles.focusSideTickLeft]} />
      <View style={[styles.focusSideTick, styles.focusSideTickRight]} />
      <View style={[styles.focusCenterTick, styles.focusCenterTickTop]} />
      <View style={[styles.focusCenterTick, styles.focusCenterTickBottom]} />
    </View>
  );
}

function PushUpGuideLines() {
  const guideLines = [
    {
      key: "shoulders",
      label: t("missionPushUpsShouldersGuide"),
      style: styles.pushUpGuideLineShoulders,
    },
    {
      key: "hips",
      label: t("missionPushUpsHipsGuide"),
      style: styles.pushUpGuideLineHips,
    },
    {
      key: "hands",
      label: t("missionPushUpsHandsGuide"),
      style: styles.pushUpGuideLineHands,
    },
  ];

  return (
    <View pointerEvents="none" style={styles.pushUpGuideBox}>
      {guideLines.map((line) => (
        <View key={line.key} style={[styles.pushUpGuideLineRow, line.style]}>
          <Text style={styles.pushUpGuideLineLabel}>{line.label}</Text>
          <View style={styles.pushUpGuideLine} />
        </View>
      ))}
      <View style={styles.pushUpGuideSideRailLeft} />
      <View style={styles.pushUpGuideSideRailRight} />
    </View>
  );
}

function getMissionTitle(missionId: MissionId) {
  switch (missionId) {
    case "routine":
      return t("missionRoutineTitle");
    case "drink-water":
      return t("missionDrinkWaterTitle");
    case "stretch":
      return t("missionStretchTitle");
    case "wash-face":
      return t("missionWashFaceTitle");
    case "prepare-breakfast":
      return t("missionPrepareBreakfastTitle");
    case "push-ups":
      return t("missionPushUpsRuntimeTitle");
    case "math":
      return t("missionMathRuntimeTitle");
    case "wake-the-sun":
      return t("missionWakeTheSunRuntimeTitle");
    case "sky-photo":
      return t("missionSkyPhotoRuntimeTitle");
    case "make-bed":
      return t("missionMakeBedRuntimeTitle");
    case "bible":
      return t("missionBibleRuntimeTitle");
    case "affirmation":
      return t("missionAffirmationRuntimeTitle");
    case "object-hunt":
    default:
      return t("missionObjectHuntRuntimeTitle");
  }
}

function getMissionSubtitle(missionId: MissionId) {
  switch (missionId) {
    case "routine":
      return t("missionRoutineRuntimeSubtitle");
    case "drink-water":
      return t("missionDrinkWaterRuntimeSubtitle");
    case "stretch":
      return t("missionStretchRuntimeSubtitle");
    case "wash-face":
      return t("missionWashFaceRuntimeSubtitle");
    case "prepare-breakfast":
      return t("missionPrepareBreakfastRuntimeSubtitle");
    case "push-ups":
      return t("missionPushUpsRuntimeSubtitle");
    case "math":
      return t("missionMathRuntimeSubtitle");
    case "wake-the-sun":
      return t("missionWakeTheSunRuntimeSubtitle");
    case "sky-photo":
      return t("missionSkyPhotoRuntimeSubtitle");
    case "make-bed":
      return t("missionMakeBedRuntimeSubtitle");
    case "bible":
      return t("missionBibleRuntimeSubtitle");
    case "affirmation":
      return t("missionAffirmationRuntimeSubtitle");
    case "object-hunt":
    default:
      return t("missionObjectHuntRuntimeSubtitle");
  }
}

function getTargetForCameraMission(
  kind: CameraMissionKind,
  alarm: Alarm,
  session: MissionSession
) {
  if (kind === "object-hunt") {
    const target =
      session.targetId && session.targetLabel
        ? {
            targetId: session.targetId,
            targetLabel: session.targetLabel,
          }
        : getObjectTargetForAlarm(alarm);

    return target;
  }

  if (kind === "sky-photo") {
    return {
      targetId: "sky",
      targetLabel: t("missionSkyTarget"),
    };
  }

  if (kind === "wash-face") {
    return {
      targetId: "wash-face",
      targetLabel: t("missionWashFaceTitle"),
    };
  }

  if (kind === "prepare-breakfast") {
    return {
      targetId: "prepare-breakfast",
      targetLabel: t("missionPrepareBreakfastTitle"),
    };
  }

  return {
    targetId: "bed",
    targetLabel: t("missionBedTarget"),
  };
}

function getObjectTargetCandidates(alarm: Alarm) {
  const missionSettings = alarm.missionSettings as MissionSettings | null;
  const selectedObjectIds = missionSettings?.objectHunt?.selectedObjectIds ?? [];
  const supportedObjectIds = selectedObjectIds.filter(isSupportedObjectId);
  const objectIds = supportedObjectIds.length
    ? supportedObjectIds
    : [
        "shoes",
        "coffee-mug",
        "water-bottle",
        "toilet",
        "book",
        "plant",
        "plate",
        "backpack",
        "headphones",
      ];

  return objectIds.map((targetId) => ({
    targetId,
    targetLabel: getObjectLabel(targetId),
  }));
}

function getCameraTargetIcon(kind: CameraMissionKind, targetId: string) {
  if (kind === "sky-photo") return "☀️";
  if (kind === "make-bed") return "🛏️";
  if (kind === "wash-face") return "💦";
  if (kind === "prepare-breakfast") return "🥣";

  const icons: Record<string, string> = {
    backpack: "🎒",
    book: "📕",
    "coffee-mug": "☕",
    fridge: "🧊",
    headphones: "🎧",
    keys: "🔑",
    lamp: "💡",
    "lotion-bottle": "🧴",
    plate: "🍽️",
    plant: "🪴",
    shoes: "👟",
    stove: "🍳",
    toilet: "🚽",
    toothbrush: "🪥",
    towel: "🧺",
    "tv-remote": "📺",
    "water-bottle": "💧",
  };

  return icons[targetId] ?? "🔎";
}

async function cropPhotoToFocusFrame({
  focusFrame,
  imageHeight,
  imageUri,
  imageWidth,
  previewLayout,
}: {
  focusFrame: FocusMaskFrame | null;
  imageHeight: number;
  imageUri: string;
  imageWidth: number;
  previewLayout: CameraLayout | null;
}) {
  if (
    !focusFrame ||
    !previewLayout ||
    imageWidth <= 0 ||
    imageHeight <= 0 ||
    previewLayout.width <= 0 ||
    previewLayout.height <= 0
  ) {
    return imageUri;
  }

  const scale = Math.max(
    previewLayout.width / imageWidth,
    previewLayout.height / imageHeight
  );
  const displayedWidth = imageWidth * scale;
  const displayedHeight = imageHeight * scale;
  const overflowX = Math.max(0, (displayedWidth - previewLayout.width) / 2);
  const overflowY = Math.max(0, (displayedHeight - previewLayout.height) / 2);
  const originX = clamp((focusFrame.x + overflowX) / scale, 0, imageWidth - 1);
  const originY = clamp((focusFrame.y + overflowY) / scale, 0, imageHeight - 1);
  const maxX = clamp(
    (focusFrame.x + focusFrame.width + overflowX) / scale,
    originX + 1,
    imageWidth
  );
  const maxY = clamp(
    (focusFrame.y + focusFrame.height + overflowY) / scale,
    originY + 1,
    imageHeight
  );
  const crop = {
    originX: Math.floor(originX),
    originY: Math.floor(originY),
    width: Math.max(1, Math.floor(maxX - originX)),
    height: Math.max(1, Math.floor(maxY - originY)),
  };

  try {
    const result = await manipulateAsync(
      imageUri,
      [
        {
          crop,
        },
      ],
      {
        compress: 0.92,
        format: SaveFormat.JPEG,
      }
    );

    return result.uri;
  } catch (error) {
    console.warn("Failed to crop mission photo; using original photo", error);
    return imageUri;
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function isCameraMissionAccepted(
  kind: CameraMissionKind,
  targetId: string,
  labels: VisionLabel[]
) {
  if (kind === "sky-photo") {
    const skySynonyms = [
      "sky",
      "cloud",
      "clouds",
      "cloudy",
      "cloudscape",
      "blue sky",
      "open sky",
      "sunrise",
      "sunset",
      "sun",
      "sunlight",
      "daylight",
      "outdoor",
      "outside",
      "outdoors",
      "landscape",
      "horizon",
      "atmosphere",
      "weather",
      "nature",
      "scenery",
      "tree",
      "trees",
      "roof",
      "building",
      "window view",
    ];

    return labels.some(
      (label) =>
        label.confidence >= MIN_CAMERA_MISSION_CONFIDENCE_THRESHOLD &&
        labelMatchesSynonym(label.label, skySynonyms)
    );
  }

  if (kind === "make-bed") {
    return labels.some(
      (label) =>
        label.confidence >= MIN_CAMERA_MISSION_CONFIDENCE_THRESHOLD &&
        labelMatchesSynonym(label.label, [
          "bed",
          "bedroom",
          "bedding",
          "pillow",
          "blanket",
          "duvet",
          "comforter",
          "mattress",
          "bed sheet",
          "sheets",
          "bedclothes",
          "bedspread",
          "quilt",
          "bed linen",
          "linen",
        ])
    );
  }

  if (!(targetId in OBJECT_SYNONYMS)) return false;

  const objectId = targetId as keyof typeof OBJECT_SYNONYMS;
  const threshold = OBJECT_CONFIDENCE_THRESHOLDS[objectId];

  return labels.some(
    (label) =>
      label.confidence >= threshold &&
      labelMatchesSynonym(label.label, OBJECT_SYNONYMS[objectId])
  );
}

async function classifyMissionPhoto({
  croppedImageUri,
  originalImageUri,
}: {
  croppedImageUri: string;
  originalImageUri: string;
}) {
  const croppedLabels = await MornixVision.classifyImage(croppedImageUri);

  if (croppedImageUri === originalImageUri) {
    return croppedLabels;
  }

  const originalLabels = await MornixVision.classifyImage(originalImageUri);

  return mergeVisionLabels([...croppedLabels, ...originalLabels]);
}

function mergeVisionLabels(labels: VisionLabel[]) {
  const labelMap = new Map<string, VisionLabel>();

  for (const label of labels) {
    const existingLabel = labelMap.get(label.label);

    if (!existingLabel || label.confidence > existingLabel.confidence) {
      labelMap.set(label.label, label);
    }
  }

  return [...labelMap.values()].sort(
    (left, right) => right.confidence - left.confidence
  );
}

function getDifficultyLabelKey(difficulty: MathMissionDifficulty) {
  switch (difficulty) {
    case "EASY":
      return "missionMathDifficultyEasy";
    case "MEDIUM":
      return "missionMathDifficultyMedium";
    case "HARD":
      return "missionMathDifficultyHard";
    case "HELL":
      return "missionMathDifficultyHell";
    case "VERY_EASY":
    default:
      return "missionMathDifficultyVeryEasy";
  }
}

function getPushUpStateLabelKey(state: PushUpState) {
  switch (state) {
    case "CALIBRATING_TOP":
      return "missionPushUpsCalibrating";
    case "READY_UP":
      return "missionPushUpsReady";
    case "DOWN":
      return "missionPushUpsDown";
    case "COMPLETED":
      return "missionPushUpsComplete";
    case "WAITING_FOR_BODY":
    default:
      return "missionPushUpsWaiting";
  }
}

function normalizePushUpTargetCount(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(1, Math.round(value))
    : 15;
}

const styles = StyleSheet.create({
  fullScreenMissionWrap: {
    flex: 1,
  },
  floatingRoutineProgress: {
    position: "absolute",
    top: 98,
    left: 24,
    right: 24,
    zIndex: 20,
    alignItems: "center",
  },
  cameraMissionScreen: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.text,
  },
  cameraMissionPreview: {
    ...StyleSheet.absoluteFillObject,
  },
  cameraWarmup: {
    alignItems: "center",
    backgroundColor: ONBOARDING_THEME.text,
    justifyContent: "center",
  },
  scannerMaskLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  scannerMaskBand: {
    position: "absolute",
    backgroundColor: ONBOARDING_THEME.scannerMask,
  },
  scannerMaskTop: {
    top: 0,
    left: 0,
    right: 0,
  },
  scannerMaskLeft: {
    left: 0,
  },
  scannerMaskRight: {
    right: 0,
  },
  scannerMaskBottom: {
    left: 0,
    right: 0,
    bottom: 0,
  },
  cameraMissionSafeArea: {
    flex: 1,
    paddingHorizontal: 28,
    paddingTop: 10,
    paddingBottom: 26,
  },
  cameraBrandHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    minHeight: 58,
  },
  cameraBrandIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
  },
  cameraBrandTitle: {
    color: ONBOARDING_THEME.surface,
    fontSize: 36,
    lineHeight: 43,
    fontWeight: "900",
    textShadowColor: ONBOARDING_THEME.appOverlay,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  cameraMissionMiddle: {
    flex: 1,
    justifyContent: "center",
    gap: 16,
  },
  cameraTargetBlock: {
    width: "100%",
    alignItems: "center",
    gap: 7,
  },
  cameraTargetIcon: {
    fontSize: 52,
    lineHeight: 58,
    textAlign: "center",
  },
  cameraTargetTitle: {
    width: "100%",
    maxWidth: 330,
    color: ONBOARDING_THEME.surface,
    fontSize: 44,
    lineHeight: 50,
    fontWeight: "900",
    textAlign: "center",
    textShadowColor: ONBOARDING_THEME.text,
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 5,
  },
  cameraTargetHint: {
    color: ONBOARDING_THEME.surfaceMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
    textAlign: "center",
    textShadowColor: ONBOARDING_THEME.appOverlay,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  cameraMissionInstruction: {
    maxWidth: 360,
    color: ONBOARDING_THEME.surfaceMuted,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800",
    textAlign: "center",
    textShadowColor: ONBOARDING_THEME.appOverlay,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 5,
  },
  pickAgainButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    borderRadius: 22,
    paddingHorizontal: 20,
    backgroundColor: ONBOARDING_THEME.surface,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.appOverlay,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.32,
    shadowRadius: 18,
    elevation: 8,
  },
  pickAgainButtonPressed: {
    transform: [{ scale: 0.97 }],
  },
  pickAgainButtonDisabled: {
    opacity: 0.58,
  },
  pickAgainText: {
    color: ONBOARDING_THEME.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "900",
  },
  focusFrameWrap: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  focusFrame: {
    width: "88%",
    maxWidth: 390,
    aspectRatio: 1,
    alignSelf: "center",
    justifyContent: "center",
  },
  focusFrameStandard: {
    borderRadius: 0,
  },
  focusFrameFace: {
    width: "72%",
    maxWidth: 300,
    aspectRatio: 0.65,
  },
  faceFocusFrameSvg: {
    ...StyleSheet.absoluteFillObject,
  },
  focusCorner: {
    position: "absolute",
    width: 62,
    height: 62,
    borderColor: ONBOARDING_THEME.cameraGuideAccent,
  },
  focusCornerTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 5,
    borderLeftWidth: 5,
  },
  focusCornerTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: 5,
    borderRightWidth: 5,
  },
  focusCornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 5,
    borderLeftWidth: 5,
  },
  focusCornerBottomRight: {
    right: 0,
    bottom: 0,
    borderRightWidth: 5,
    borderBottomWidth: 5,
  },
  focusSideTick: {
    position: "absolute",
    top: "50%",
    width: 52,
    height: 5,
    marginTop: -3,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.cameraGuideAccent,
  },
  focusSideTickLeft: {
    left: 0,
  },
  focusSideTickRight: {
    right: 0,
  },
  focusCenterTick: {
    position: "absolute",
    left: "50%",
    width: 5,
    height: 46,
    marginLeft: -3,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.cameraGuideAccent,
  },
  focusCenterTickTop: {
    top: 0,
  },
  focusCenterTickBottom: {
    bottom: 0,
  },
  cameraStatusWrap: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  cameraStatusText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 21,
    lineHeight: 28,
    fontWeight: "700",
    textAlign: "center",
    textShadowColor: ONBOARDING_THEME.appOverlay,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 5,
  },
  cameraErrorPill: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 22,
    paddingHorizontal: 16,
    backgroundColor: ONBOARDING_THEME.danger,
  },
  cameraErrorText: {
    flexShrink: 1,
    color: ONBOARDING_THEME.surface,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  cameraRetryButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    gap: 9,
    borderRadius: 22,
    paddingHorizontal: 20,
    backgroundColor: ONBOARDING_THEME.surface,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  cameraControls: {
    minHeight: 92,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 30,
  },
  cameraControlButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.appOverlay,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  cameraControlButtonActive: {
    backgroundColor: ONBOARDING_THEME.accent,
  },
  cameraControlButtonPressed: {
    transform: [{ scale: 0.95 }],
  },
  cameraControlButtonDisabled: {
    opacity: 0.42,
  },
  shutterButton: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.cameraCaptureRing,
    borderWidth: 4,
    borderColor: ONBOARDING_THEME.surface,
  },
  shutterButtonInner: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.surface,
  },
  shutterButtonPressed: {
    transform: [{ scale: 0.94 }],
  },
  shutterButtonDisabled: {
    opacity: 0.56,
  },
  pushUpMissionScreen: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.text,
  },
  pushUpMissionScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: ONBOARDING_THEME.appOverlaySoft,
  },
  pushUpMissionSafeArea: {
    flex: 1,
    paddingHorizontal: 28,
    paddingTop: 10,
    paddingBottom: 28,
  },
  pushUpMissionMiddle: {
    flex: 1,
    justifyContent: "center",
    gap: 18,
  },
  pushUpGuideBox: {
    width: "100%",
    maxWidth: 430,
    height: 360,
    alignSelf: "center",
    justifyContent: "center",
  },
  pushUpGuideLineRow: {
    position: "absolute",
    left: 18,
    right: 18,
    gap: 8,
  },
  pushUpGuideLineShoulders: {
    top: "20%",
  },
  pushUpGuideLineHips: {
    top: "50%",
  },
  pushUpGuideLineHands: {
    top: "80%",
  },
  pushUpGuideLineLabel: {
    alignSelf: "flex-start",
    overflow: "hidden",
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 4,
    color: ONBOARDING_THEME.surface,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "900",
    backgroundColor: ONBOARDING_THEME.appOverlay,
    textShadowColor: ONBOARDING_THEME.appOverlay,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  pushUpGuideLine: {
    height: 5,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.cameraGuideAccent,
  },
  pushUpGuideSideRailLeft: {
    position: "absolute",
    left: 18,
    top: "18%",
    bottom: "16%",
    width: 5,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.cameraGuideAccent,
  },
  pushUpGuideSideRailRight: {
    position: "absolute",
    right: 18,
    top: "18%",
    bottom: "16%",
    width: 5,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.cameraGuideAccent,
  },
  pushUpGuideDescription: {
    maxWidth: 420,
    alignSelf: "center",
    color: ONBOARDING_THEME.surface,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800",
    textAlign: "center",
    textShadowColor: ONBOARDING_THEME.appOverlay,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 5,
  },
  pushUpCounterPanel: {
    minHeight: 122,
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  pushUpCounterValue: {
    color: ONBOARDING_THEME.surface,
    fontSize: 54,
    lineHeight: 60,
    fontWeight: "900",
    textAlign: "center",
    textShadowColor: ONBOARDING_THEME.appOverlay,
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 6,
  },
  pushUpStateText: {
    color: ONBOARDING_THEME.surfaceMuted,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "800",
    textAlign: "center",
    textShadowColor: ONBOARDING_THEME.appOverlay,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 5,
  },
  pushUpErrorText: {
    color: ONBOARDING_THEME.danger,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "900",
    textAlign: "center",
  },
  cardContent: {
    padding: 18,
    gap: 18,
  },
  readingDockedContent: {
    flex: 1,
    justifyContent: "space-between",
  },
  loadingState: {
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  permissionBox: {
    minHeight: 220,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  cameraFrame: {
    overflow: "hidden",
    height: 350,
    borderRadius: 24,
    backgroundColor: ONBOARDING_THEME.text,
  },
  camera: {
    flex: 1,
  },
  targetPill: {
    alignSelf: "flex-start",
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 21,
    paddingHorizontal: 14,
    backgroundColor: "rgba(255,248,237,0.9)",
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.border,
  },
  targetPillText: {
    color: ONBOARDING_THEME.text,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "800",
  },
  rouletteOverlay: {
    position: "absolute",
    left: 16,
    right: 16,
    top: 16,
    minHeight: 78,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    padding: 12,
    backgroundColor: "rgba(255,255,255,0.84)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
  },
  rouletteText: {
    color: ONBOARDING_THEME.text,
    fontSize: 26,
    lineHeight: 31,
    fontWeight: "800",
  },
  rouletteSubtext: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
  },
  statusText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    textAlign: "center",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 18,
    padding: 12,
    backgroundColor: "rgba(239,68,68,0.08)",
  },
  errorText: {
    color: ONBOARDING_THEME.danger,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  gradientButton: {
    borderRadius: 24,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.26,
    shadowRadius: 20,
    elevation: 8,
  },
  gradientButtonPressed: {
    transform: [{ scale: 0.985 }],
  },
  gradientButtonDisabled: {
    opacity: 0.54,
  },
  gradientButtonFill: {
    minHeight: 58,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
  },
  gradientButtonText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "800",
  },
  progressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  progressText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
  },
  progressTrack: {
    overflow: "hidden",
    height: 10,
    borderRadius: 5,
    backgroundColor: ONBOARDING_THEME.progressTrack,
  },
  progressFill: {
    height: "100%",
    borderRadius: 5,
    backgroundColor: ONBOARDING_THEME.progressFill,
  },
  mathExpression: {
    color: ONBOARDING_THEME.text,
    fontSize: 42,
    lineHeight: 48,
    fontWeight: "800",
    textAlign: "center",
  },
  answerBox: {
    minHeight: 68,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: ONBOARDING_THEME.surface,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.border,
  },
  answerText: {
    color: ONBOARDING_THEME.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
  },
  keypad: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  keyButton: {
    width: "30.5%",
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: ONBOARDING_THEME.surface,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  keyButtonPressed: {
    transform: [{ scale: 0.97 }],
    backgroundColor: ONBOARDING_THEME.appCardPressed,
  },
  keyText: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: "800",
  },
  readingCard: {
    borderRadius: 24,
    padding: 20,
    backgroundColor: ONBOARDING_THEME.surface,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    gap: 14,
  },
  readingReference: {
    color: ONBOARDING_THEME.accentStrong,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "800",
  },
  readingText: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "800",
  },
  readingActionBlock: {
    gap: 18,
  },
  poseOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  guideLine: {
    position: "absolute",
    left: 26,
    right: 26,
    height: 2,
    borderRadius: 1,
    backgroundColor: "rgba(255,255,255,0.72)",
  },
  guideLineShoulders: {
    top: "30%",
  },
  guideLineHands: {
    bottom: "22%",
  },
  bodyGuideFrame: {
    position: "absolute",
    left: 52,
    right: 52,
    top: 64,
    bottom: 64,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.58)",
  },
  poseGuideText: {
    position: "absolute",
    left: 18,
    right: 18,
    bottom: 16,
    color: ONBOARDING_THEME.surface,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
    textAlign: "center",
    textShadowColor: "rgba(17,17,17,0.38)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  counterPanel: {
    alignItems: "center",
    gap: 6,
  },
  counterValue: {
    color: ONBOARDING_THEME.text,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: "800",
  },
});
