import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import React, { ReactNode, useEffect, useMemo, useRef } from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Text from "@/components/Text";
import ProgressBar from "@/components/ProgressBar";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { t } from "@/const/translations";
import { requestTrackingPermissionAndSyncAttribution } from "@/services/marketingAttribution";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import LiquidGlassSurface from "./LiquidGlassSurface";

interface AlarmOnboardingFrameProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  continueLabel?: string;
  onContinue?: () => void;
  continueDisabled?: boolean;
  secondaryContinueLabel?: string;
  onSecondaryContinue?: () => void;
  showBack?: boolean;
  showProgress?: boolean;
  showTitle?: boolean;
  backTarget?: string;
  scrollEnabled?: boolean;
}

export default function AlarmOnboardingFrame({
  title,
  subtitle,
  children,
  continueLabel = t("onboardingContinue") ?? "",
  onContinue,
  continueDisabled = false,
  secondaryContinueLabel,
  onSecondaryContinue,
  showBack = true,
  showProgress = true,
  showTitle = true,
  backTarget,
  scrollEnabled = true,
}: AlarmOnboardingFrameProps) {
  const progress = useOnboardingStore((state) => state.progress);
  const previousStep = useOnboardingStore((state) => state.previousStep);
  const contentEntrance = useRef(new Animated.Value(0)).current;
  const footerEntrance = useRef(new Animated.Value(0)).current;

  const progressValue = useMemo(() => Math.max(0.02, progress), [progress]);

  useEffect(() => {
    contentEntrance.stopAnimation();
    footerEntrance.stopAnimation();
    contentEntrance.setValue(0);
    footerEntrance.setValue(0);

    Animated.parallel([
      Animated.timing(contentEntrance, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(footerEntrance, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [contentEntrance, footerEntrance, title, subtitle]);

  const contentAnimatedStyle = {
    opacity: contentEntrance,
    transform: [
      {
        translateY: contentEntrance.interpolate({
          inputRange: [0, 1],
          outputRange: [10, 0],
        }),
      },
    ],
  };

  const footerAnimatedStyle = {
    opacity: footerEntrance,
    transform: [
      {
        translateY: footerEntrance.interpolate({
          inputRange: [0, 1],
          outputRange: [8, 0],
        }),
      },
    ],
  };

  const handleBack = async () => {
    await requestTrackingPermissionAndSyncAttribution();

    if (backTarget) {
      router.replace(backTarget as any);
      return;
    }

    const routeName = await previousStep();
    router.replace(routeName as any);
  };

  return (
    <LinearGradient
      colors={[
        ONBOARDING_THEME.background,
        ONBOARDING_THEME.backgroundSoft,
        ONBOARDING_THEME.surfaceStrong,
      ]}
      locations={[0, 0.62, 1]}
      style={styles.container}
    >
      <LinearGradient
        colors={[
          ONBOARDING_THEME.glassTint,
          ONBOARDING_THEME.accentSoftest,
          ONBOARDING_THEME.surfaceMuted,
        ]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.topWash}
      />
      <LinearGradient
        colors={[
          ONBOARDING_THEME.accentSoftest,
          ONBOARDING_THEME.backgroundAccent,
          ONBOARDING_THEME.surfaceStrong,
        ]}
        locations={[0, 0.5, 1]}
        style={styles.footerAura}
      />
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        {(showBack || showProgress) && (
          <View style={styles.header}>
            {showBack ? (
              <Pressable onPress={handleBack} style={styles.backButton}>
                <LiquidGlassSurface
                  intensity="subtle"
                  interactive
                  style={styles.backGlass}
                  contentStyle={styles.backContent}
                >
                  <ArrowLeft size={22} color={ONBOARDING_THEME.text} />
                </LiquidGlassSurface>
              </Pressable>
            ) : null}
            {showProgress ? (
              <View style={styles.progressContainer}>
                <ProgressBar progress={progressValue} height={7} />
              </View>
            ) : null}
          </View>
        )}

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, !scrollEnabled && styles.contentLocked]}
          showsVerticalScrollIndicator={false}
          scrollEnabled={scrollEnabled}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View
            style={[
              styles.contentInner,
              !scrollEnabled && styles.contentInnerLocked,
              contentAnimatedStyle,
            ]}
          >
            {showTitle ? (
              <View style={styles.titleBlock}>
                <Text style={styles.title}>{title}</Text>
                {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
              </View>
            ) : null}
            {children}
          </Animated.View>
        </ScrollView>
      </SafeAreaView>

      {onContinue ? (
        <SafeAreaView style={styles.footer} edges={["bottom"]}>
          <Animated.View style={footerAnimatedStyle}>
            <OnboardingContinueButton
              label={continueLabel}
              onPress={onContinue}
              disabled={continueDisabled}
            />
            {onSecondaryContinue ? (
              <Pressable
                onPress={onSecondaryContinue}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.secondaryPressed,
                ]}
              >
                <Text style={styles.secondaryText}>
                  {secondaryContinueLabel ?? t("onboardingNotNow")}
                </Text>
              </Pressable>
            ) : null}
          </Animated.View>
        </SafeAreaView>
      ) : null}
    </LinearGradient>
  );
}

function OnboardingContinueButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.continueButton,
        pressed && !disabled && styles.continuePressed,
        disabled && styles.continueDisabled,
      ]}
    >
      <View style={styles.continueGlow} />
      <LiquidGlassSurface
        intensity="prominent"
        interactive
        style={styles.continueGlass}
        contentStyle={styles.continueContent}
      >
        <LinearGradient
          colors={[
            ONBOARDING_THEME.gradientStart,
            ONBOARDING_THEME.gradientMiddle,
            ONBOARDING_THEME.gradientEnd,
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.continueHighlight} />
        <Text style={styles.continueText}>{label}</Text>
      </LiquidGlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topWash: {
    position: "absolute",
    top: 0,
    right: 0,
    width: "46%",
    height: 168,
    borderBottomLeftRadius: 116,
    opacity: 0.82,
  },
  footerAura: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 226,
    borderTopLeftRadius: 150,
    borderTopRightRadius: 150,
    opacity: 0.9,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 24,
    paddingTop: 14,
  },
  backButton: {
    width: 56,
    height: 56,
  },
  backGlass: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  backContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  progressContainer: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 32,
    paddingTop: 36,
    paddingBottom: 180,
  },
  contentLocked: {
    flexGrow: 1,
    paddingBottom: 0,
  },
  contentInner: {
    gap: 34,
  },
  contentInnerLocked: {
    flex: 1,
  },
  titleBlock: {
    gap: 14,
  },
  title: {
    color: ONBOARDING_THEME.text,
    fontSize: 29,
    lineHeight: 36,
    fontWeight: "700",
  },
  subtitle: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "700",
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 32,
    paddingTop: 16,
    paddingBottom: 16,
  },
  secondaryButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  secondaryPressed: {
    opacity: 0.62,
    transform: [{ scale: 0.99 }],
  },
  secondaryText: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  continueButton: {
    width: "100%",
    minHeight: 68,
    borderRadius: 34,
    shadowColor: ONBOARDING_THEME.accentStrong,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.28,
    shadowRadius: 32,
    elevation: 8,
  },
  continuePressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.94,
  },
  continueDisabled: {
    opacity: 0.52,
  },
  continueGlow: {
    position: "absolute",
    left: 22,
    right: 22,
    bottom: -14,
    height: 30,
    borderRadius: 30,
    backgroundColor: ONBOARDING_THEME.glow,
    opacity: 0.72,
  },
  continueGlass: {
    minHeight: 68,
    borderRadius: 34,
    backgroundColor: ONBOARDING_THEME.gradientMiddle,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  continueContent: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  continueHighlight: {
    position: "absolute",
    top: 7,
    left: 22,
    right: 22,
    height: 18,
    borderRadius: 20,
    backgroundColor: ONBOARDING_THEME.glassFill,
    opacity: 0.36,
  },
  continueText: {
    color: ONBOARDING_THEME.darkButtonText,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
    letterSpacing: 0,
  },
});
