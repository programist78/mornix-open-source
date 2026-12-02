import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Easing,
  PanResponder,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MissionFlow } from "@/components/missions/MissionFlow";
import Text from "@/components/Text";
import { t } from "@/const/translations";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { UserInfoType } from "@/api/getUserInfo";
import { Alarm } from "@/src/alarm/alarm.types";
import {
  armMissionGuardAlarm,
  cancelMissionGuardAlarm,
} from "@/src/alarm/alarmKit/missionGuard";
import { AlarmStore } from "@/src/alarm/alarmStore";
import { NativeAlarm } from "@/src/alarm/nativeAlarm";
import { AlarmScheduler } from "@/src/alarm/scheduler/alarmScheduler";
import { completeMission } from "@/src/missions/completeMission";
import { MissionId, normalizeMissionId } from "@/src/missions/mission.types";
import {
  ensureMissionSession,
  getAlarmOccurrenceKey,
  getActiveMissionSession,
} from "@/src/missions/sessionStore";
import { readCachedUserInfo } from "@/src/storage/offlineCache";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

const SLIDE_THRESHOLD = 0.85;
const KNOB_SIZE = 58;

type RingingStage = "ringing" | "loading-mission" | "mission";

export default function AlarmRingingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    alarmId?: string | string[];
    autoStartMission?: string | string[];
    source?: string | string[];
    alarmKitAction?: string | string[];
  }>();
  const alarmId = useMemo(() => {
    return getSingleParam(params.alarmId);
  }, [params.alarmId]);
  const autoStartMission = getSingleParam(params.autoStartMission) === "1";
  const launchSource = getSingleParam(params.source);
  const [alarm, setAlarm] = useState<Alarm | null>(null);
  const [stage, setStage] = useState<RingingStage>(() =>
    autoStartMission ? "loading-mission" : "ringing"
  );
  const [missionId, setMissionId] = useState<MissionId>("object-hunt");
  const [isStartingMission, setIsStartingMission] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const didAutoStartMissionRef = useRef(false);
  const didCaptureAlarmRangRef = useRef(false);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!alarmId) return;

    let isMounted = true;

    const loadAlarm = async () => {
      try {
        const [localAlarm, activeSession] = await Promise.all([
          AlarmStore.getById(alarmId),
          getActiveMissionSession(),
        ]);

        if (!isMounted) return;

        setAlarm(localAlarm);

        if (localAlarm && !didCaptureAlarmRangRef.current) {
          didCaptureAlarmRangRef.current = true;
          analytics.capture(ANALYTICS_EVENTS.alarmRang, {
            alarm_launch_source: launchSource ?? "unknown",
            alarm_type: localAlarm.type,
            mission_type: normalizeMissionId(localAlarm.selectedMissionIds?.[0]),
          });
        }

        if (
          localAlarm &&
          activeSession &&
          activeSession.alarmId === alarmId &&
          activeSession.alarmOccurrenceKey ===
            getAlarmOccurrenceKey(localAlarm) &&
          !activeSession.completed
        ) {
          setMissionId(activeSession.missionId);
          setStage("mission");
        }
      } catch (error) {
        console.warn("Failed to load ringing alarm", error);
      }
    };

    loadAlarm().catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [alarmId, launchSource]);

  useEffect(() => {
    didAutoStartMissionRef.current = false;
    didCaptureAlarmRangRef.current = false;
  }, [alarmId]);

  const selectedMissionLabel = getMissionLabel(
    normalizeMissionId(alarm?.selectedMissionIds?.[0])
  );

  const beginMission = useCallback(async () => {
    if (!alarmId || isStartingMission) return;

    try {
      setIsStartingMission(true);
      setStage("loading-mission");

      const [localAlarm, cachedUserInfo] = await Promise.all([
        AlarmStore.getById(alarmId),
        readCachedUserInfo<Partial<UserInfoType>>(),
      ]);

      if (!localAlarm) {
        throw new Error(`Alarm not found in local store: ${alarmId}`);
      }

      const nextMissionId = normalizeMissionId(
        localAlarm.selectedMissionIds?.[0] ??
          cachedUserInfo?.selectedMissionId ??
          "object-hunt"
      );
      const keepSoundDuringMission = cachedUserInfo?.missionSoundMode ?? true;

      await ensureMissionSession({
        alarmId,
        alarmOccurrenceKey: getAlarmOccurrenceKey(localAlarm),
        missionId: nextMissionId,
      });

      analytics.capture(ANALYTICS_EVENTS.missionStarted, {
        mission_type: nextMissionId,
        alarm_launch_source: launchSource ?? "unknown",
        alarm_type: localAlarm.type,
      });

      setAlarm(localAlarm);
      setMissionId(nextMissionId);
      setStage("mission");

      try {
        if (launchSource === "alarmkit") {
          await AlarmScheduler.dismiss(alarmId);

          if (keepSoundDuringMission !== false) {
            await NativeAlarm.configureAudioSession();
            await NativeAlarm.scheduleNativePlayback(
              alarmId,
              Date.now(),
              localAlarm.soundName
            );
          }
        } else if (keepSoundDuringMission === false) {
          await NativeAlarm.stopAlarm();
        }
      } catch (error) {
        console.warn("Failed to prepare alarm audio for mission", error);
      }
    } catch (error) {
      analytics.capture(ANALYTICS_EVENTS.missionAttemptFailed, {
        mission_type: missionId,
        failure_reason: "mission_start_error",
        alarm_launch_source: launchSource ?? "unknown",
      });
      console.warn("Failed to start mission", error);
      setStage("ringing");
      Alert.alert(
        t("missionStartFailedTitle"),
        t("missionStartFailedMessage")
      );
    } finally {
      setIsStartingMission(false);
    }
  }, [alarmId, isStartingMission, launchSource, missionId]);

  useEffect(() => {
    if (
      !autoStartMission ||
      !alarmId ||
      didAutoStartMissionRef.current ||
      (stage !== "ringing" && stage !== "loading-mission")
    ) {
      return;
    }

    didAutoStartMissionRef.current = true;
    beginMission().catch((error) => {
      console.warn("Failed to auto-start AlarmKit mission", error);
    });
  }, [alarmId, autoStartMission, beginMission, stage]);

  useEffect(() => {
    if (stage !== "mission" || !alarm || launchSource !== "alarmkit") return;

    const syncMissionGuard = (nextState: string) => {
      if (nextState === "background") {
        armMissionGuardAlarm(alarm).catch((error) => {
          console.warn("Failed to arm mission guard alarm", error);
        });
        return;
      }

      if (nextState === "active") {
        cancelMissionGuardAlarm().catch((error) => {
          console.warn("Failed to cancel mission guard alarm", error);
        });
      }
    };

    syncMissionGuard(AppState.currentState);

    const subscription = AppState.addEventListener(
      "change",
      syncMissionGuard
    );

    return () => subscription.remove();
  }, [alarm, launchSource, stage]);

  const handleMissionComplete = useCallback(async () => {
    if (!alarmId) return;

    await completeMission(alarmId, router);
  }, [alarmId, router]);

  if (stage === "mission" && alarm) {
    return (
      <MissionFlow
        alarm={alarm}
        missionId={missionId}
        onCompleted={handleMissionComplete}
      />
    );
  }

  if (stage === "loading-mission" && autoStartMission) {
    return (
      <View style={[styles.container, styles.directMissionLoading]}>
        <Image
          contentFit="cover"
          pointerEvents="none"
          source={require("@/assets/images/mission-default-background.png")}
          style={styles.backgroundImage}
        />
        <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Image
        contentFit="cover"
        pointerEvents="none"
        source={require("@/assets/images/mission-default-background.png")}
        style={styles.backgroundImage}
      />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Image
            source={require("@/assets/images/header-icon.png")}
            style={styles.headerIcon}
            contentFit="cover"
            contentPosition="bottom right"
          />
          <Text style={styles.headerTitle}>{t("appName")}</Text>
        </View>

        <View style={styles.content}>
          <View style={styles.copy}>
            <Text style={styles.kicker}>{t("alarmRingingWakeUp")}</Text>
            <Text style={styles.title}>{formatCurrentTime(now)}</Text>
            <View style={styles.missionCard}>
              <Text style={styles.missionLabel}>{t("alarmRingingMission")}</Text>
              <Text style={styles.missionValue}>{selectedMissionLabel}</Text>
            </View>
          </View>

          {stage === "loading-mission" ? (
            <View style={styles.loadingMission}>
              <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
              <Text style={styles.loadingMissionText}>
                {t("missionLoading")}
              </Text>
            </View>
          ) : (
            <SlideToMission
              disabled={!alarmId || isStartingMission}
              onComplete={beginMission}
            />
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

function SlideToMission({
  disabled,
  onComplete,
}: {
  disabled: boolean;
  onComplete: () => void;
}) {
  const dragX = useRef(new Animated.Value(0)).current;
  const shimmer = useRef(new Animated.Value(0)).current;
  const [trackWidth, setTrackWidth] = useState(0);
  const maxDragX = Math.max(0, trackWidth - KNOB_SIZE - 8);

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 4200,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      })
    );

    animation.start();
    return () => animation.stop();
  }, [shimmer]);

  const resetKnob = useCallback(() => {
    Animated.spring(dragX, {
      toValue: 0,
      friction: 8,
      tension: 80,
      useNativeDriver: false,
    }).start();
  }, [dragX]);

  const completeSlide = useCallback(() => {
    Animated.timing(dragX, {
      toValue: maxDragX,
      duration: 160,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(onComplete);
  }, [dragX, maxDragX, onComplete]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled,
        onMoveShouldSetPanResponder: (_, gestureState) =>
          !disabled && Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
        onPanResponderMove: (_, gestureState) => {
          const nextX = Math.min(Math.max(gestureState.dx, 0), maxDragX);
          dragX.setValue(nextX);
        },
        onPanResponderRelease: (_, gestureState) => {
          const finalX = Math.min(Math.max(gestureState.dx, 0), maxDragX);
          const progress = maxDragX > 0 ? finalX / maxDragX : 0;

          if (progress >= SLIDE_THRESHOLD) {
            completeSlide();
            return;
          }

          resetKnob();
        },
        onPanResponderTerminate: resetKnob,
      }),
    [completeSlide, disabled, dragX, maxDragX, resetKnob]
  );

  const progressWidth = Animated.add(dragX, KNOB_SIZE / 2);
  const shimmerTranslate = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [-180, 260],
  });

  return (
    <View
      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
      style={[styles.sliderTrack, disabled && styles.sliderDisabled]}
      {...panResponder.panHandlers}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.sliderProgress, { width: progressWidth }]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.sliderShimmer,
          { transform: [{ translateX: shimmerTranslate }, { rotate: "16deg" }] },
        ]}
      />
      <Text style={styles.sliderLabel}>{t("alarmRingingSlideToDismiss")}</Text>
      <Animated.View
        style={[
          styles.sliderKnob,
          {
            transform: [{ translateX: dragX }],
          },
        ]}
      >
        <LinearGradient
          colors={[
            ONBOARDING_THEME.gradientStart,
            ONBOARDING_THEME.gradientMiddle,
            ONBOARDING_THEME.gradientEnd,
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.sliderKnobGradient}
        >
          <View style={styles.sliderKnobHighlight} />
          <ChevronRight
            size={30}
            color={ONBOARDING_THEME.surface}
            strokeWidth={2.8}
          />
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

function getMissionLabel(missionId: MissionId) {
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

function formatCurrentTime(date: Date) {
  const hours = date.getHours();
  const hour12 = hours % 12 || 12;
  const minutes = date.getMinutes().toString().padStart(2, "0");
  const meridiem = hours >= 12 ? "pm" : "am";

  return `${hour12}:${minutes} ${meridiem}`;
}

function getSingleParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
  },
  directMissionLoading: {
    alignItems: "center",
    justifyContent: "center",
  },
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 26,
    paddingTop: 8,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
  },
  headerTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: "800",
  },
  content: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 26,
    paddingBottom: 42,
    paddingTop: 76,
  },
  copy: {
    alignItems: "center",
    gap: 18,
  },
  kicker: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  title: {
    color: ONBOARDING_THEME.text,
    fontSize: 58,
    lineHeight: 64,
    fontWeight: "800",
    textAlign: "center",
  },
  missionCard: {
    minWidth: 220,
    alignItems: "center",
    gap: 5,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  missionLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  missionValue: {
    color: ONBOARDING_THEME.text,
    fontSize: 21,
    lineHeight: 27,
    fontWeight: "800",
    textAlign: "center",
  },
  loadingMission: {
    minHeight: 74,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingMissionText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
  },
  sliderTrack: {
    overflow: "hidden",
    height: 74,
    borderRadius: 37,
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.78)",
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.24,
    shadowRadius: 26,
    elevation: 8,
  },
  sliderDisabled: {
    opacity: 0.62,
  },
  sliderProgress: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 37,
    backgroundColor: "rgba(255,138,61,0.18)",
  },
  sliderShimmer: {
    position: "absolute",
    top: -18,
    bottom: -18,
    width: 72,
    backgroundColor: "rgba(255,255,255,0.36)",
  },
  sliderLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "800",
    textAlign: "center",
  },
  sliderKnob: {
    position: "absolute",
    left: 4,
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 10,
  },
  sliderKnobGradient: {
    flex: 1,
    overflow: "hidden",
    borderRadius: KNOB_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  sliderKnobHighlight: {
    position: "absolute",
    top: 6,
    left: 10,
    right: 10,
    height: 16,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.28)",
  },
});
