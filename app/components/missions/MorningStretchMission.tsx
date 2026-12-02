import { useCameraPermissions } from "expo-camera";
import * as Device from "expo-device";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Pause, Play, RefreshCw } from "lucide-react-native";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import Text from "@/components/Text";
import LiquidGlassSurface from "@/components/onboarding/LiquidGlassSurface";
import { MissionShell } from "@/components/missions/MissionShell";
import { StretchPoseCoach } from "@/components/missions/StretchPoseCoach";
import { t } from "@/const/translations";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import type { Alarm } from "@/src/alarm/alarm.types";
import type {
  MissionLaunchContext,
  MissionSession,
  MissionSettings,
} from "@/src/missions/mission.types";
import {
  isMornixStretchCameraViewAvailable,
  MornixStretchCameraView,
  type StretchPoseState,
} from "@/src/missions/pose";
import { normalizeStretchDuration } from "@/src/missions/settings";
import {
  buildStretchStages,
  clampStretchSession,
  getStretchExerciseProgress,
  getStretchProgress,
  type StretchExerciseId,
} from "@/src/missions/stretch";

const TIMER_RADIUS = 67;
const TIMER_STROKE = 8;
const TIMER_SIZE = 160;
const TIMER_CENTER = TIMER_SIZE / 2;
const TIMER_CIRCUMFERENCE = 2 * Math.PI * TIMER_RADIUS;
const TIMER_TICK_MS = 100;

const EXERCISE_IMAGES: Record<StretchExerciseId, number> = {
  "standing-side-bend": require("@/assets/images/standing-side-bends.png"),
  "standing-forward-fold": require("@/assets/images/standing-forward-fold.png"),
  "neck-side-stretch": require("@/assets/images/neck-side-stretch.png"),
  "cross-body-shoulder-stretch": require("@/assets/images/cross-body-shoulder-stretch.png"),
  "standing-quadriceps-stretch": require("@/assets/images/standing-quad-stretch.png"),
  "standing-calf-stretch": require("@/assets/images/calf-stretch.png"),
  "standing-torso-twist": require("@/assets/images/gentle-torso-twists.png"),
  "overhead-triceps-stretch": require("@/assets/images/overhead-triceps-stretch.png"),
  "low-lunge": require("@/assets/images/kneeling-hip-flexor-stretch.png"),
  "seated-butterfly-stretch": require("@/assets/images/butterfly-stretch.png"),
};

const CORRECTION_KEYS: Record<string, string> = {
  steady: "missionStretchCorrectionSteady",
  stepBack: "missionStretchCorrectionStepBack",
  raiseArms: "missionStretchCorrectionRaiseArms",
  bendDeeper: "missionStretchCorrectionBendDeeper",
  keepLegsStraight: "missionStretchCorrectionKeepLegsStraight",
  lowerTorso: "missionStretchCorrectionLowerTorso",
  tiltHead: "missionStretchCorrectionTiltHead",
  bringArmAcross: "missionStretchCorrectionBringArmAcross",
  bendKnee: "missionStretchCorrectionBendKnee",
  widenStance: "missionStretchCorrectionWidenStance",
  rotateTorso: "missionStretchCorrectionRotateTorso",
  reachElbowUp: "missionStretchCorrectionReachElbowUp",
  lowerHips: "missionStretchCorrectionLowerHips",
  bringFeetTogether: "missionStretchCorrectionBringFeetTogether",
};

export function MorningStretchMission({
  alarm,
  completing,
  launchContext,
  onComplete,
  onPersistSession,
  session,
}: {
  alarm: Alarm;
  completing: boolean;
  launchContext: MissionLaunchContext;
  onComplete: () => Promise<void>;
  onPersistSession: (
    patch: Partial<MissionSession>
  ) => Promise<MissionSession | null>;
  session: MissionSession;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const missionSettings = alarm.missionSettings as MissionSettings | null;
  const durationMinutes = normalizeStretchDuration(
    missionSettings?.stretch?.stretchDurationMn
  );
  const stages = useMemo(
    () => buildStretchStages(durationMinutes),
    [durationMinutes]
  );
  const initialState = useMemo(
    () =>
      clampStretchSession(
        stages,
        session.stretchStageIndex,
        session.stretchStageElapsedMs
      ),
    [session.stretchStageElapsedMs, session.stretchStageIndex, stages]
  );
  const [stageIndex, setStageIndex] = useState(initialState.stageIndex);
  const [stageElapsedMs, setStageElapsedMs] = useState(
    initialState.stageElapsedMs
  );
  const [poseState, setPoseState] = useState<StretchPoseState>("SEARCHING");
  const [correction, setCorrection] = useState("stepBack");
  const [paused, setPaused] = useState(false);
  const [cameraPosition, setCameraPosition] = useState<"front" | "back">(
    "front"
  );
  const [nativeError, setNativeError] = useState<string | null>(null);
  const completionStartedRef = useRef(false);
  const transitionedStageRef = useRef<string | null>(null);
  const stage = stages[Math.min(stageIndex, stages.length - 1)];
  const isSimulatorPreview =
    __DEV__ && Platform.OS === "ios" && !Device.isDevice;
  const useSimulatorFallback =
    isSimulatorPreview && !isMornixStretchCameraViewAvailable;
  const overallProgress = getStretchProgress(
    stages,
    stageIndex,
    stageElapsedMs
  );
  const exerciseProgress = getStretchExerciseProgress(
    stages,
    stageIndex,
    stageElapsedMs
  );
  const stageProgress = stage
    ? Math.min(1, stageElapsedMs / stage.durationMs)
    : 0;
  const remainingSeconds = stage
    ? Math.max(0, Math.ceil((stage.durationMs - stageElapsedMs) / 1000))
    : 0;
  const headerProgress =
    launchContext.mode === "routine"
      ? t("missionRoutineStepProgress", {
          current: String(launchContext.missionIndex + 1),
          total: String(launchContext.totalMissions),
        })
      : null;

  useEffect(() => {
    if (session.stretchStartedAtISO) return;

    onPersistSession({
      stretchStartedAtISO: new Date().toISOString(),
      stretchStageIndex: stageIndex,
      stretchStageElapsedMs: stageElapsedMs,
      progress: overallProgress,
    }).catch((error) => {
      console.warn("Failed to persist stretch start", error);
    });
  }, [
    onPersistSession,
    overallProgress,
    session.stretchStartedAtISO,
    stageElapsedMs,
    stageIndex,
  ]);

  useEffect(() => {
    setPoseState(useSimulatorFallback ? "HOLDING" : "SEARCHING");
    setCorrection(useSimulatorFallback ? "steady" : "stepBack");
    setNativeError(null);
    transitionedStageRef.current = null;
  }, [stage?.id, useSimulatorFallback]);

  useEffect(() => {
    let lastTick = Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      const deltaMs = Math.min(300, Math.max(0, now - lastTick));
      lastTick = now;

      if (paused || completing) {
        return;
      }

      setStageElapsedMs((current) =>
        stage ? Math.min(stage.durationMs, current + deltaMs) : current
      );
    }, TIMER_TICK_MS);

    return () => clearInterval(interval);
  }, [completing, paused, stage]);

  const persistedSecond = Math.floor(stageElapsedMs / 1000);
  const persistedElapsedMs = stage
    ? Math.min(stage.durationMs, persistedSecond * 1000)
    : 0;
  const persistedProgress = getStretchProgress(
    stages,
    stageIndex,
    persistedElapsedMs
  );
  useEffect(() => {
    if (!stage || completionStartedRef.current) return;

    onPersistSession({
      stretchStageIndex: stageIndex,
      stretchStageElapsedMs: persistedElapsedMs,
      progress: persistedProgress,
    }).catch((error) => {
      console.warn("Failed to persist stretch progress", error);
    });
  }, [
    onPersistSession,
    persistedElapsedMs,
    persistedProgress,
    persistedSecond,
    stage,
    stageIndex,
  ]);

  useEffect(() => {
    if (
      !stage ||
      stageElapsedMs < stage.durationMs ||
      transitionedStageRef.current === stage.id ||
      completionStartedRef.current
    ) {
      return;
    }

    transitionedStageRef.current = stage.id;
    const nextStageIndex = stageIndex + 1;

    if (nextStageIndex < stages.length) {
      setStageIndex(nextStageIndex);
      setStageElapsedMs(0);
      setPoseState(useSimulatorFallback ? "HOLDING" : "SEARCHING");
      onPersistSession({
        stretchStageIndex: nextStageIndex,
        stretchStageElapsedMs: 0,
        progress: getStretchProgress(stages, nextStageIndex, 0),
      }).catch((error) => {
        console.warn("Failed to advance stretch stage", error);
      });
      return;
    }

    completionStartedRef.current = true;
    onPersistSession({
      stretchStageIndex: stageIndex,
      stretchStageElapsedMs: stage.durationMs,
      progress: 1,
    })
      .then(() => onComplete())
      .catch((error) => {
        completionStartedRef.current = false;
        console.warn("Failed to complete stretch mission", error);
      });
  }, [
    onComplete,
    onPersistSession,
    stage,
    stageElapsedMs,
    stageIndex,
    stages,
    useSimulatorFallback,
  ]);

  const handlePoseStateChange = useCallback(
    (event: {
      nativeEvent: {
        state: StretchPoseState;
        score: number;
        correction: string;
      };
    }) => {
      setPoseState(event.nativeEvent.state);
      setCorrection(event.nativeEvent.correction);
    },
    []
  );

  const handleNativeError = useCallback(
    (event: { nativeEvent: { message: string } }) => {
      if (useSimulatorFallback) return;
      setNativeError(event.nativeEvent.message);
      setPoseState("SEARCHING");
    },
    [useSimulatorFallback]
  );

  if (!stage) {
    return (
      <MissionShell
        launchContext={launchContext}
        missionId="stretch"
        subtitle={t("missionStretchRuntimeSubtitle")}
        title={t("missionStretchTitle")}
      >
        <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
      </MissionShell>
    );
  }

  if (!isSimulatorPreview && !permission) {
    return (
      <MissionShell
        launchContext={launchContext}
        missionId="stretch"
        subtitle={t("missionStretchRuntimeSubtitle")}
        title={t("missionStretchTitle")}
      >
        <View style={styles.permissionBox}>
          <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
        </View>
      </MissionShell>
    );
  }

  if (!isSimulatorPreview && !permission?.granted) {
    return (
      <MissionShell
        launchContext={launchContext}
        missionId="stretch"
        subtitle={t("missionStretchRuntimeSubtitle")}
        title={t("missionStretchTitle")}
      >
        <View style={styles.permissionBox}>
          <Text style={styles.permissionText}>{t("missionCameraPermission")}</Text>
          <Pressable
            onPress={() => {
              requestPermission().catch((error) => {
                console.warn("Failed to request stretch camera permission", error);
              });
            }}
            style={styles.permissionButton}
          >
            <LinearGradient
              colors={[
                ONBOARDING_THEME.gradientStart,
                ONBOARDING_THEME.gradientMiddle,
                ONBOARDING_THEME.gradientEnd,
              ]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.permissionButtonFill}
            >
              <Text style={styles.permissionButtonText}>
                {t("missionGrantCamera")}
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      </MissionShell>
    );
  }

  if (!isSimulatorPreview && !isMornixStretchCameraViewAvailable) {
    return (
      <MissionShell
        launchContext={launchContext}
        missionId="stretch"
        subtitle={t("missionStretchRuntimeSubtitle")}
        title={t("missionStretchTitle")}
      >
        <View style={styles.permissionBox}>
          <Text style={styles.permissionText}>
            {t("missionCameraUnavailable")}
          </Text>
        </View>
      </MissionShell>
    );
  }

  const poseStateLabel = paused
    ? t("missionStretchPaused")
    : poseState === "HOLDING"
      ? t("missionStretchHoldPose")
      : poseState === "ALIGNING"
        ? t("missionStretchFollowArc")
        : t("missionStretchStepIntoFrame");
  const exerciseTitle = t(stage.exercise.titleKey);
  const correctionText = nativeError
    ? t("missionCameraUnavailable")
    : t(CORRECTION_KEYS[correction] ?? "missionStretchCorrectionStepBack");
  const exerciseProgressLabel = t("missionStretchExerciseProgress", {
    current: String(stage.exerciseIndex + 1),
    total: String(exerciseProgress.length),
  });

  return (
    <View style={styles.screen}>
      {useSimulatorFallback ? (
        <SimulatorCameraPreview
          exerciseId={stage.exercise.id}
          mirrored={stage.side === "left"}
        />
      ) : (
        <MornixStretchCameraView
          cameraPosition={cameraPosition}
          exerciseId={stage.exercise.id}
          onError={handleNativeError}
          onPoseStateChange={handlePoseStateChange}
          paused={paused}
          side={stage.side}
          style={StyleSheet.absoluteFill}
        />
      )}

      <LinearGradient
        colors={[
          "rgba(255,247,237,0.98)",
          "rgba(255,247,237,0.42)",
          "rgba(255,247,237,0.02)",
        ]}
        locations={[0, 0.58, 1]}
        pointerEvents="none"
        style={styles.topWash}
      />
      <LinearGradient
        colors={[
          "rgba(255,247,237,0)",
          "rgba(255,244,229,0.74)",
          "rgba(255,235,204,0.98)",
        ]}
        locations={[0, 0.34, 1]}
        pointerEvents="none"
        style={styles.bottomWash}
      />

      {useSimulatorFallback ? (
        <StretchPoseCoach
          exerciseId={stage.exercise.id}
          paused={paused}
          side={stage.side}
        />
      ) : null}

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <Image
              contentFit="cover"
              contentPosition="bottom right"
              source={require("@/assets/images/header-icon.png")}
              style={styles.brandIcon}
            />
            <Text style={styles.brandText}>{t("appName")}</Text>
          </View>

          <View style={styles.headerCenter}>
            {headerProgress ? (
              <Text numberOfLines={1} style={styles.headerProgress}>
                {headerProgress}
              </Text>
            ) : null}
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={styles.headerMission}
            >
              {t("missionStretchTitle")}
            </Text>
          </View>
        </View>

        <View
          accessible
          accessibilityLabel={`${exerciseTitle}. ${poseStateLabel}. ${correctionText}`}
          accessibilityLiveRegion="polite"
          pointerEvents="none"
          style={styles.instructionBlock}
        >
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.82}
            numberOfLines={1}
            style={styles.poseHeadline}
          >
            {exerciseTitle}
          </Text>
        </View>

        <View style={styles.flexSpacer} />

        <View style={styles.bottomControls}>
          <View style={styles.timerRow}>
            <CameraControl
              accessibilityLabel={t("missionFlipCamera")}
              disabled={paused || completing}
              onPress={() =>
                setCameraPosition((current) =>
                  current === "front" ? "back" : "front"
                )
              }
            >
              <RefreshCw color={ONBOARDING_THEME.text} size={28} strokeWidth={2.4} />
            </CameraControl>

            <View style={styles.timerWrap}>
              <View pointerEvents="none" style={styles.timerGlow} />
              <Svg height={TIMER_SIZE} width={TIMER_SIZE} style={styles.timerSvg}>
                <Circle
                  cx={TIMER_CENTER}
                  cy={TIMER_CENTER}
                  fill="rgba(255,255,255,0.54)"
                  r={TIMER_RADIUS}
                  stroke="rgba(255,255,255,0.86)"
                  strokeWidth={TIMER_STROKE}
                />
                <Circle
                  cx={TIMER_CENTER}
                  cy={TIMER_CENTER}
                  fill="transparent"
                  origin={`${TIMER_CENTER}, ${TIMER_CENTER}`}
                  r={TIMER_RADIUS}
                  rotation={-90}
                  stroke={ONBOARDING_THEME.progressTrack}
                  strokeWidth={TIMER_STROKE - 2}
                />
                <Circle
                  cx={TIMER_CENTER}
                  cy={TIMER_CENTER}
                  fill="transparent"
                  origin={`${TIMER_CENTER}, ${TIMER_CENTER}`}
                  r={TIMER_RADIUS}
                  rotation={-90}
                  stroke={ONBOARDING_THEME.progressFill}
                  strokeDasharray={`${TIMER_CIRCUMFERENCE} ${TIMER_CIRCUMFERENCE}`}
                  strokeDashoffset={TIMER_CIRCUMFERENCE * (1 - stageProgress)}
                  strokeLinecap="round"
                  strokeWidth={TIMER_STROKE}
                />
              </Svg>
              <Text style={styles.timerText}>{formatTimer(remainingSeconds)}</Text>
            </View>

            <CameraControl
              accessibilityLabel={
                paused ? t("missionStretchResume") : t("missionStretchPause")
              }
              disabled={completing}
              onPress={() => setPaused((current) => !current)}
            >
              {paused ? (
                <Play
                  color={ONBOARDING_THEME.text}
                  fill={ONBOARDING_THEME.text}
                  size={30}
                />
              ) : (
                <Pause
                  color={ONBOARDING_THEME.text}
                  fill={ONBOARDING_THEME.text}
                  size={30}
                />
              )}
            </CameraControl>
          </View>

          <Text style={styles.exerciseProgressText}>
            {exerciseProgressLabel}
          </Text>
          <View
            accessible
            accessibilityLabel={exerciseProgressLabel}
            style={styles.exerciseProgressRow}
          >
            {exerciseProgress.map((progress, index) => (
              <View key={index} style={styles.exerciseProgressSegment}>
                <View
                  style={[
                    styles.exerciseProgressFill,
                    { width: `${progress * 100}%` },
                  ]}
                />
              </View>
            ))}
          </View>

          {completing ? (
            <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
          ) : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

function CameraControl({
  accessibilityLabel,
  children,
  disabled,
  onPress,
}: {
  accessibilityLabel: string;
  children: React.ReactNode;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.controlPressable,
        pressed && !disabled && styles.controlPressed,
        disabled && styles.controlDisabled,
      ]}
    >
      <LiquidGlassSurface
        interactive
        intensity="regular"
        style={styles.controlGlass}
        contentStyle={styles.controlContent}
      >
        {children}
      </LiquidGlassSurface>
    </Pressable>
  );
}

function SimulatorCameraPreview({
  exerciseId,
  mirrored,
}: {
  exerciseId: StretchExerciseId;
  mirrored: boolean;
}) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image
        contentFit="cover"
        source={require("@/assets/images/mission-default-background.png")}
        style={StyleSheet.absoluteFill}
      />
      <Image
        contentFit="contain"
        source={EXERCISE_IMAGES[exerciseId]}
        style={[
          styles.simulatorSubject,
          exerciseId === "overhead-triceps-stretch"
            ? mirrored
              ? styles.simulatorSubjectCompactMirrored
              : styles.simulatorSubjectCompact
            : mirrored
              ? styles.simulatorSubjectMirrored
              : styles.simulatorSubjectScaled,
        ]}
      />
      <Svg
        pointerEvents="none"
        preserveAspectRatio="xMidYMid meet"
        style={[
          styles.simulatorSubject,
          mirrored
            ? styles.simulatorSubjectMirrored
            : styles.simulatorSubjectScaled,
          exerciseId !== "standing-side-bend" && styles.simulatorOverlayHidden,
        ]}
        viewBox="0 0 1254 1254"
      >
        <G transform="translate(95 0)">
          <Path
            d="M710 278 L645 350 M645 350 L520 330 L585 175 L860 105 M645 350 L690 395 L835 290 L930 140 M645 350 L500 550 M500 550 L450 555 L410 770 L390 1030 M500 550 L535 560 L600 780 L675 1025 M520 330 L690 395 M450 555 L535 560"
            fill="none"
            opacity={0.62}
            stroke={ONBOARDING_THEME.accent}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={10}
          />
          <Path
            d="M710 278 L645 350 M645 350 L520 330 L585 175 L860 105 M645 350 L690 395 L835 290 L930 140 M645 350 L500 550 M500 550 L450 555 L410 770 L390 1030 M500 550 L535 560 L600 780 L675 1025 M520 330 L690 395 M450 555 L535 560"
            fill="none"
            stroke="rgba(255,255,255,0.96)"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={5}
          />
          {[
            [710, 278],
            [645, 350],
            [520, 330],
            [585, 175],
            [860, 105],
            [690, 395],
            [835, 290],
            [930, 140],
            [500, 550],
            [450, 555],
            [410, 770],
            [390, 1030],
            [535, 560],
            [600, 780],
            [675, 1025],
          ].map(([cx, cy]) => (
            <Circle
              key={`${cx}-${cy}`}
              cx={cx}
              cy={cy}
              fill="rgba(255,255,255,0.98)"
              r={7}
              stroke={ONBOARDING_THEME.accent}
              strokeWidth={3}
            />
          ))}
        </G>
      </Svg>
    </View>
  );
}

function formatTimer(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds
  ).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.background,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 20,
  },
  topWash: {
    position: "absolute",
    top: 0,
    right: 0,
    left: 0,
    height: 210,
  },
  bottomWash: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    height: 360,
  },
  header: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  brand: {
    minWidth: 0,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  brandIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
  },
  brandText: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "900",
  },
  headerCenter: {
    width: 150,
    minHeight: 52,
    flexShrink: 0,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  headerProgress: {
    color: ONBOARDING_THEME.accentStrong,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: "900",
    textAlign: "right",
  },
  headerMission: {
    width: "100%",
    color: ONBOARDING_THEME.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "900",
    textAlign: "right",
  },
  instructionBlock: {
    alignItems: "center",
    paddingTop: 10,
  },
  poseHeadline: {
    maxWidth: "96%",
    color: ONBOARDING_THEME.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "900",
    textAlign: "center",
    textShadowColor: "rgba(255,255,255,0.74)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  flexSpacer: {
    flex: 1,
  },
  bottomControls: {
    alignItems: "center",
    paddingBottom: 8,
  },
  timerRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  controlPressable: {
    width: 54,
    height: 54,
    flexShrink: 0,
    top: 22,
  },
  controlPressed: {
    transform: [{ scale: 0.94 }],
  },
  controlDisabled: {
    opacity: 0.48,
  },
  controlGlass: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  controlContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  timerWrap: {
    width: TIMER_SIZE,
    height: TIMER_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  timerGlow: {
    position: "absolute",
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: ONBOARDING_THEME.glow,
    shadowColor: ONBOARDING_THEME.gradientStart,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 28,
  },
  timerSvg: {
    position: "absolute",
  },
  timerText: {
    color: ONBOARDING_THEME.text,
    fontSize: 32,
    lineHeight: 39,
    fontWeight: "900",
    letterSpacing: 0,
  },
  exerciseProgressText: {
    marginTop: 3,
    color: ONBOARDING_THEME.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "900",
  },
  exerciseProgressRow: {
    width: "64%",
    minWidth: 200,
    maxWidth: 260,
    flexDirection: "row",
    gap: 6,
    marginTop: 8,
    minHeight: 8,
  },
  exerciseProgressSegment: {
    height: 7,
    flex: 1,
    overflow: "hidden",
    borderRadius: 4,
    backgroundColor: ONBOARDING_THEME.progressTrack,
  },
  exerciseProgressFill: {
    height: 7,
    borderRadius: 4,
    backgroundColor: ONBOARDING_THEME.accentStrong,
  },
  permissionBox: {
    minHeight: 260,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    paddingHorizontal: 24,
  },
  permissionText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  permissionButton: {
    width: "100%",
    maxWidth: 320,
    height: 56,
    overflow: "hidden",
    borderRadius: 28,
  },
  permissionButtonFill: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  permissionButtonText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "900",
  },
  simulatorSubject: {
    position: "absolute",
    top: 0,
    right: "-12%",
    bottom: 0,
    left: "-12%",
    opacity: 0.94,
  },
  simulatorSubjectScaled: {
    transform: [{ scaleY: 1.13 }],
  },
  simulatorSubjectMirrored: {
    transform: [{ scaleY: 1.13 }, { scaleX: -1 }],
  },
  simulatorSubjectCompact: {
    transform: [{ scale: 0.8 }],
  },
  simulatorSubjectCompactMirrored: {
    transform: [{ scale: 0.8 }, { scaleX: -1 }],
  },
  simulatorOverlayHidden: {
    opacity: 0,
  },
});
