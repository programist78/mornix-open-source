import { CameraView, useCameraPermissions } from "expo-camera";
import { BlurView } from "expo-blur";
import * as Device from "expo-device";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Droplet } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  GestureResponderEvent,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Text from "@/components/Text";
import { t } from "@/const/translations";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import type { MissionSession } from "@/src/missions/mission.types";
import {
  clampDrinkWaterSipCount,
  DRINK_WATER_REQUIRED_SIPS,
  getDrinkWaterProgress,
  getNextDrinkWaterSipCount,
} from "@/src/missions/drinkWater";

const WATER_BLUE = "#45D2FF";
const WATER_BLUE_DEEP = "#1AAFE8";
const SPLASH_DURATION_MS = 860;
const COMPLETION_HOLD_MS = 900;
const TAP_LOCK_MS = 420;

const SPLASH_PARTICLES = [
  { dx: -210, dy: -250, size: 14 },
  { dx: -128, dy: -340, size: 10 },
  { dx: -44, dy: -286, size: 18 },
  { dx: 58, dy: -350, size: 11 },
  { dx: 148, dy: -292, size: 16 },
  { dx: 225, dy: -188, size: 9 },
  { dx: 245, dy: -38, size: 15 },
  { dx: 194, dy: 130, size: 11 },
  { dx: 82, dy: 238, size: 17 },
  { dx: -58, dy: 264, size: 10 },
  { dx: -172, dy: 190, size: 16 },
  { dx: -242, dy: 52, size: 9 },
];

type SplashBurst = {
  id: number;
  x: number;
  y: number;
};

export function DrinkWaterMission({
  completing,
  onComplete,
  onPersistSession,
  session,
}: {
  completing: boolean;
  onComplete: () => Promise<void>;
  onPersistSession: (
    patch: Partial<MissionSession>
  ) => Promise<MissionSession | null>;
  session: MissionSession;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [sipCount, setSipCount] = useState(() =>
    clampDrinkWaterSipCount(session.drinkWaterSipCount)
  );
  const [burst, setBurst] = useState<SplashBurst | null>(null);
  const [cameraError, setCameraError] = useState(false);
  const tapLockedRef = useRef(false);
  const burstIdRef = useRef(0);
  const completionStartedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const onPersistSessionRef = useRef(onPersistSession);
  const tapUnlockTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSimulatorPreview =
    __DEV__ && Platform.OS === "ios" && !Device.isDevice;
  const isComplete = sipCount >= DRINK_WATER_REQUIRED_SIPS;

  useEffect(() => {
    onCompleteRef.current = onComplete;
    onPersistSessionRef.current = onPersistSession;
  }, [onComplete, onPersistSession]);

  useEffect(() => {
    return () => {
      if (tapUnlockTimeoutRef.current) {
        clearTimeout(tapUnlockTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isComplete || completionStartedRef.current) return;

    completionStartedRef.current = true;
    const timeout = setTimeout(() => {
      onCompleteRef.current().catch((error) => {
        completionStartedRef.current = false;
        const retrySipCount = DRINK_WATER_REQUIRED_SIPS - 1;
        setSipCount(retrySipCount);
        onPersistSessionRef.current({
          drinkWaterSipCount: retrySipCount,
          progress: getDrinkWaterProgress(retrySipCount),
        }).catch(() => {});
        console.warn("Failed to complete drink water mission", error);
      });
    }, COMPLETION_HOLD_MS);

    return () => clearTimeout(timeout);
  }, [isComplete]);

  const handleSip = useCallback(
    (event: GestureResponderEvent) => {
      if (
        tapLockedRef.current ||
        completing ||
        completionStartedRef.current ||
        isComplete
      ) {
        return;
      }

      tapLockedRef.current = true;
      if (tapUnlockTimeoutRef.current) {
        clearTimeout(tapUnlockTimeoutRef.current);
      }
      tapUnlockTimeoutRef.current = setTimeout(() => {
        tapLockedRef.current = false;
      }, TAP_LOCK_MS);

      const nextSipCount = getNextDrinkWaterSipCount(sipCount);
      burstIdRef.current += 1;
      setBurst({
        id: burstIdRef.current,
        x: event.nativeEvent.locationX,
        y: event.nativeEvent.locationY,
      });
      setSipCount(nextSipCount);

      const haptic =
        nextSipCount === DRINK_WATER_REQUIRED_SIPS
          ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
          : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      haptic.catch(() => {});

      onPersistSession({
        drinkWaterSipCount: nextSipCount,
        progress: getDrinkWaterProgress(nextSipCount),
      }).catch((error) => {
        console.warn("Failed to persist drink water sip", error);
      });
    }, [completing, isComplete, onPersistSession, sipCount]
  );

  if (!isSimulatorPreview && !permission) {
    return (
      <DrinkWaterPermissionScreen>
        <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
      </DrinkWaterPermissionScreen>
    );
  }

  if (!isSimulatorPreview && !permission?.granted) {
    return (
      <DrinkWaterPermissionScreen>
        <Text style={styles.permissionText}>{t("missionCameraPermission")}</Text>
        <Pressable
          accessibilityLabel={t("missionGrantCamera")}
          accessibilityRole="button"
          onPress={() => {
            requestPermission().catch((error) => {
              console.warn("Failed to request drink water camera", error);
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
            end={{ x: 1, y: 0.5 }}
            start={{ x: 0, y: 0.5 }}
            style={styles.permissionButtonFill}
          >
            <Text style={styles.permissionButtonText}>
              {t("missionGrantCamera")}
            </Text>
          </LinearGradient>
        </Pressable>
      </DrinkWaterPermissionScreen>
    );
  }

  return (
    <Pressable
      accessibilityHint={t("missionDrinkWaterTapHint")}
      accessibilityLabel={
        isComplete
          ? t("missionDrinkWaterHydrated")
          : t("missionDrinkWaterTapAfterSip")
      }
      accessibilityRole="button"
      disabled={completing || isComplete}
      onPress={handleSip}
      style={styles.screen}
    >
      {isSimulatorPreview || cameraError ? (
        <SimulatorWaterCamera />
      ) : (
        <CameraView
          facing="front"
          onMountError={() => setCameraError(true)}
          style={StyleSheet.absoluteFill}
        />
      )}

      <LinearGradient
        colors={[
          "rgba(255,247,237,0.98)",
          "rgba(255,247,237,0.54)",
          "rgba(255,247,237,0)",
        ]}
        locations={[0, 0.62, 1]}
        pointerEvents="none"
        style={styles.topWash}
      />
      <LinearGradient
        colors={[
          "rgba(255,247,237,0)",
          "rgba(255,240,216,0.68)",
          "rgba(255,230,190,0.98)",
        ]}
        locations={[0, 0.52, 1]}
        pointerEvents="none"
        style={styles.bottomWash}
      />

      <SafeAreaView pointerEvents="none" style={styles.safeArea}>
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
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={styles.headerMission}
          >
            {t("missionDrinkWaterTitle")}
          </Text>
        </View>

        <View style={styles.instructionBlock}>
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={styles.instructionText}
          >
            {isComplete
              ? t("missionDrinkWaterHydrated")
              : t("missionDrinkWaterInstruction")}
          </Text>

          <View
            accessible
            accessibilityLabel={t("missionDrinkWaterSipProgress", {
              current: String(sipCount),
              total: String(DRINK_WATER_REQUIRED_SIPS),
            })}
            style={styles.dropsRow}
          >
            {Array.from(
              { length: DRINK_WATER_REQUIRED_SIPS },
              (_, index) => (
                <SipDrop filled={index < sipCount} key={index} />
              )
            )}
          </View>

        </View>

        <View style={styles.flexSpacer} />

        {!isComplete ? (
          <View style={styles.tapArea}>
            <View pointerEvents="none" style={styles.tapGlow} />
            <View style={styles.tapGlass}>
              <BlurView
                intensity={18}
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
                tint="light"
              />
              <LinearGradient
                colors={["rgba(255,255,255,0.26)", "rgba(255,199,110,0.12)"]}
                pointerEvents="none"
                start={{ x: 0.2, y: 0 }}
                end={{ x: 0.8, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View pointerEvents="none" style={styles.tapGlassInnerRing} />
              <View style={styles.tapGlassContent}>
                <View pointerEvents="none" style={styles.tapBubbleLarge} />
                <View pointerEvents="none" style={styles.tapBubbleSmall} />
                <Text style={styles.tapText}>
                  {t("missionDrinkWaterTapAfterSip")}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.completionSpacer} />
        )}
      </SafeAreaView>

      <WaterSplash burst={burst} />

      {completing ? (
        <View pointerEvents="none" style={styles.completingOverlay}>
          <ActivityIndicator color={ONBOARDING_THEME.surface} />
        </View>
      ) : null}
    </Pressable>
  );
}

function DrinkWaterPermissionScreen({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.screen}>
      <Image
        contentFit="cover"
        source={require("@/assets/images/mission-default-background.png")}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.permissionSafeArea}>
        <View style={styles.permissionHeader}>
          <Image
            contentFit="cover"
            contentPosition="bottom right"
            source={require("@/assets/images/header-icon.png")}
            style={styles.brandIcon}
          />
          <Text style={styles.brandText}>{t("appName")}</Text>
        </View>
        <View style={styles.permissionContent}>
          <Text style={styles.permissionTitle}>
            {t("missionDrinkWaterTitle")}
          </Text>
          {children}
        </View>
      </SafeAreaView>
    </View>
  );
}

function SimulatorWaterCamera() {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image
        contentFit="cover"
        source={require("@/assets/images/mission-default-background.png")}
        style={StyleSheet.absoluteFill}
      />
      <Image
        contentFit="contain"
        source={require("@/assets/images/water-cup.png")}
        style={styles.simulatorGlass}
      />
    </View>
  );
}

function SipDrop({ filled }: { filled: boolean }) {
  return (
    <View style={[styles.dropWrap, filled && styles.dropWrapFilled]}>
      {filled ? <View pointerEvents="none" style={styles.dropRipple} /> : null}
      {filled ? (
        <View pointerEvents="none" style={styles.dropFillClip}>
          <Droplet
            color="transparent"
            fill={WATER_BLUE}
            size={80}
            strokeWidth={0}
            style={styles.dropFillIcon}
          />
        </View>
      ) : null}
      <Droplet
        color="rgba(255,255,255,0.94)"
        fill="rgba(255,255,255,0.08)"
        size={80}
        strokeWidth={2.2}
      />
    </View>
  );
}

function WaterSplash({ burst }: { burst: SplashBurst | null }) {
  const progress = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!burst) return;

    progress.stopAnimation();
    progress.setValue(0);
    Animated.timing(progress, {
      duration: SPLASH_DURATION_MS,
      easing: Easing.out(Easing.cubic),
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [burst, progress]);

  if (!burst) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.splashFlash,
          {
            opacity: progress.interpolate({
              inputRange: [0, 0.12, 0.55, 1],
              outputRange: [0, 0.38, 0.14, 0],
            }),
          },
        ]}
      />

      {[0, 1, 2].map((index) => {
        const delay = index * 0.08;

        return (
          <Animated.View
            key={index}
            style={[
              styles.splashRing,
              {
                left: burst.x - 40,
                top: burst.y - 40,
                opacity: progress.interpolate({
                  extrapolate: "clamp",
                  inputRange: [0, delay + 0.06, 0.72 + delay, 1],
                  outputRange: [0, 0.92 - index * 0.18, 0.22, 0],
                }),
                transform: [
                  {
                    scale: progress.interpolate({
                      extrapolate: "clamp",
                      inputRange: [0, delay, 0.78 + delay, 1],
                      outputRange: [
                        0.08,
                        0.08,
                        2.6 + index * 0.72,
                        2.9 + index * 0.78,
                      ],
                    }),
                  },
                ],
              },
            ]}
          />
        );
      })}

      {SPLASH_PARTICLES.map((particle, index) => (
        <Animated.View
          key={index}
          style={[
            styles.splashParticle,
            {
              height: particle.size * 1.35,
              left: burst.x - particle.size / 2,
              top: burst.y - particle.size / 2,
              width: particle.size,
              opacity: progress.interpolate({
                inputRange: [0, 0.08, 0.68, 1],
                outputRange: [0, 0.94, 0.48, 0],
              }),
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 0.78, 1],
                    outputRange: [0, particle.dx, particle.dx * 1.08],
                  }),
                },
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 0.78, 1],
                    outputRange: [0, particle.dy, particle.dy * 1.08],
                  }),
                },
                {
                  scale: progress.interpolate({
                    inputRange: [0, 0.18, 1],
                    outputRange: [0.3, 1, 0.6],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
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
    height: 330,
  },
  bottomWash: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    height: 330,
  },
  header: {
    minHeight: 68,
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
  headerMission: {
    width: 150,
    flexShrink: 0,
    color: ONBOARDING_THEME.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "900",
    textAlign: "right",
  },
  instructionBlock: {
    alignItems: "center",
    paddingTop: 12,
  },
  instructionText: {
    width: "100%",
    color: ONBOARDING_THEME.text,
    fontSize: 26,
    lineHeight: 33,
    fontWeight: "900",
    textAlign: "center",
    textShadowColor: "rgba(255,255,255,0.8)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  dropsRow: {
    minHeight: 112,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    marginTop: 8,
  },
  dropWrap: {
    width: 88,
    height: 104,
    alignItems: "center",
    justifyContent: "center",
  },
  dropWrapFilled: {
    shadowColor: WATER_BLUE,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.9,
    shadowRadius: 14,
  },
  dropRipple: {
    position: "absolute",
    right: 1,
    bottom: 0,
    left: 1,
    height: 22,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: "rgba(112,225,255,0.62)",
  },
  dropFillClip: {
    position: "absolute",
    top: 52,
    width: 80,
    height: 41,
    overflow: "hidden",
  },
  dropFillIcon: {
    position: "absolute",
    top: -44,
    left: 0,
  },
  flexSpacer: {
    flex: 1,
  },
  tapArea: {
    width: 162,
    height: 162,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  tapGlow: {
    position: "absolute",
    width: 142,
    height: 142,
    borderRadius: 71,
    backgroundColor: "rgba(255,205,126,0.38)",
    shadowColor: ONBOARDING_THEME.gradientStart,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 28,
  },
  tapGlass: {
    width: 154,
    height: 154,
    overflow: "hidden",
    borderRadius: 77,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.88)",
    backgroundColor: "rgba(255,244,214,0.12)",
    shadowColor: "rgba(255,179,71,0.5)",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.38,
    shadowRadius: 24,
  },
  tapGlassContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  tapGlassInnerRing: {
    position: "absolute",
    top: 5,
    right: 5,
    bottom: 5,
    left: 5,
    borderRadius: 72,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.62)",
  },
  tapText: {
    width: 120,
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "900",
    textAlign: "center",
  },
  tapBubbleLarge: {
    position: "absolute",
    top: 22,
    right: 26,
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.72)",
  },
  tapBubbleSmall: {
    position: "absolute",
    right: 47,
    bottom: 23,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.68)",
  },
  completionSpacer: {
    height: 186,
  },
  simulatorGlass: {
    position: "absolute",
    top: "24%",
    right: "-10%",
    bottom: "8%",
    left: "-10%",
    opacity: 0.86,
  },
  splashFlash: {
    backgroundColor: WATER_BLUE,
  },
  splashRing: {
    position: "absolute",
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: "rgba(221,249,255,0.92)",
    shadowColor: WATER_BLUE_DEEP,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.84,
    shadowRadius: 8,
  },
  splashParticle: {
    position: "absolute",
    borderRadius: 999,
    backgroundColor: "rgba(191,244,255,0.94)",
    shadowColor: WATER_BLUE_DEEP,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.78,
    shadowRadius: 5,
  },
  completingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(17,17,17,0.12)",
  },
  permissionSafeArea: {
    flex: 1,
    paddingHorizontal: 22,
  },
  permissionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingTop: 4,
  },
  permissionContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 22,
    paddingBottom: 80,
  },
  permissionTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 38,
    lineHeight: 45,
    fontWeight: "900",
  },
  permissionText: {
    maxWidth: 310,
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
});
