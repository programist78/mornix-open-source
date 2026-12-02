import { router, useLocalSearchParams, usePathname } from "expo-router";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight } from "lucide-react-native";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/Text";
import LiquidGlassSurface from "@/components/onboarding/LiquidGlassSurface";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import {
  FIRST_ONBOARDING_STEP_ID,
} from "@/const/onboarding/flow";
import { ROUTES } from "@/const/routes";
import getInitialRedirectUrl from "@/libs/getInitialRedirectUrl";
import { requestTrackingPermissionAndSyncAttribution } from "@/services/marketingAttribution";
import { t } from "@/const/translations";
import { useLocale } from "@/contexts/LocaleContext";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useRevenueCatStore } from "@/store/useRevenueCatStore";
import { useUserInfoStore } from "@/store/useUserInfoStore";
import { useUserStore } from "@/store/useUserStore";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

export default function GetStartedScreen() {
  const params = useLocalSearchParams<{ forceStay?: string }>();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const { locale, setLocale } = useLocale();
  const startOnboarding = useOnboardingStore((state) => state.startOnboarding);
  const onboardingData = useOnboardingStore((state) => state.data);
  const user = useUserStore((state) => state.user);
  const isLoadingUser = useUserStore((state) => state.isLoading);
  const userInfo = useUserInfoStore((state) => state.userInfo);
  const isRevenueCatInitialized = useRevenueCatStore((state) => state.isInitialized);
  const shouldForceStay = params.forceStay === "1";
  const isCompact = height < 820;
  const horizontalPadding = Math.max(30, Math.min(48, width * 0.12));
  const shimmerProgress = useRef(new Animated.Value(0)).current;
  const pressBloom = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerProgress, {
          toValue: 1,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(shimmerProgress, {
          toValue: 0,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [shimmerProgress]);

  useEffect(() => {
    if (locale === "en") return;
    setLocale("en").catch(() => {});
  }, [locale, setLocale]);

  useEffect(() => {
    if (
      pathname !== ROUTES.getStarted ||
      shouldForceStay ||
      !user ||
      isLoadingUser ||
      !isRevenueCatInitialized
    ) {
      return;
    }

    const redirectUrl = getInitialRedirectUrl({
      userData: user,
      userInfo,
      isOnboardingComplete: onboardingData.isOnboardingComplete,
    });

    if (redirectUrl !== ROUTES.getStarted) {
      router.replace(redirectUrl as any);
    }
  }, [
    isLoadingUser,
    isRevenueCatInitialized,
    onboardingData.isOnboardingComplete,
    pathname,
    shouldForceStay,
    user,
    userInfo,
  ]);

  const handleStart = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    analytics.capture(ANALYTICS_EVENTS.onboardingStarted, {
      entry_point: "get_started",
    });
    await requestTrackingPermissionAndSyncAttribution(user?.id ?? null);
    await startOnboarding();
    router.replace({
      pathname: "/onboarding",
      params: { step: FIRST_ONBOARDING_STEP_ID, fresh: "1" },
    });
  };

  const handleSignInPress = async () => {
    analytics.capture(ANALYTICS_EVENTS.authStarted, {
      auth_flow: "sign_in",
      entry_point: "get_started",
    });
    await requestTrackingPermissionAndSyncAttribution(user?.id ?? null);
    router.push("/sign-in");
  };

  const handleCtaPressIn = () => {
    pressBloom.stopAnimation();
    pressBloom.setValue(0);
    Animated.timing(pressBloom, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const handleCtaPressOut = () => {
    Animated.timing(pressBloom, {
      toValue: 0,
      duration: 520,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  const shimmerTranslateX = shimmerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-width * 0.9, width * 0.9],
  });
  const bloomOpacity = pressBloom.interpolate({
    inputRange: [0, 0.54, 1],
    outputRange: [0, 0.46, 0.28],
  });
  const bloomScale = pressBloom.interpolate({
    inputRange: [0, 1],
    outputRange: [0.58, 1.46],
  });

  return (
    <LinearGradient
      colors={[
        ONBOARDING_THEME.background,
        ONBOARDING_THEME.backgroundSoft,
        ONBOARDING_THEME.surfaceStrong,
      ]}
      locations={[0, 0.58, 1]}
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
        locations={[0, 0.48, 1]}
        style={styles.footerAura}
      />
      <View
        style={[
          styles.safeArea,
          {
            paddingTop: insets.top + (Platform.OS === "ios" ? 12 : 18),
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        <View style={[styles.header, { paddingHorizontal: horizontalPadding }]} />

        <View
          style={[
            styles.content,
            {
              paddingHorizontal: horizontalPadding,
              paddingTop: isCompact ? 72 : 86,
            },
          ]}
        >
          <View style={styles.copy}>
            <Text style={[styles.title, isCompact && styles.titleCompact]}>
              {t("getStartedTitle")}
            </Text>
            <Text style={[styles.subtitle, isCompact && styles.subtitleCompact]}>
              {t("getStartedSubtitle")}
            </Text>
          </View>

          <View style={styles.laurelRow}>
            <Image source={require("@/assets/images/five-stars.png")}
            style={styles.fiveStars}
                resizeMode="contain"
            />
          </View>
        </View>

        <View style={[styles.footer, { paddingHorizontal: horizontalPadding }]}>
          <Pressable
            onPress={handleStart}
            onPressIn={handleCtaPressIn}
            onPressOut={handleCtaPressOut}
            accessibilityRole="button"
            style={({ pressed }) => [styles.ctaButton, pressed && styles.pressedCta]}
          >
            <View style={styles.ctaGlow} />
            <LiquidGlassSurface
              intensity="prominent"
              interactive
              style={styles.ctaGlass}
              contentStyle={styles.ctaGlassContent}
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
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.ctaPressBloom,
                  {
                    opacity: bloomOpacity,
                    transform: [{ scaleX: bloomScale }, { scaleY: bloomScale }],
                  },
                ]}
              >
                <LinearGradient
                  colors={[
                    ONBOARDING_THEME.glassStroke,
                    ONBOARDING_THEME.gradientStart,
                    ONBOARDING_THEME.gradientEnd,
                  ]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.ctaShimmer,
                  { transform: [{ translateX: shimmerTranslateX }, { rotate: "12deg" }] },
                ]}
              >
                <LinearGradient
                  colors={[
                    ONBOARDING_THEME.glassFill,
                    ONBOARDING_THEME.glassStroke,
                    ONBOARDING_THEME.glassFill,
                  ]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
              <View style={styles.ctaHighlight} />
              <Text style={styles.ctaText}>{t("getStartedCta")}</Text>
              <ArrowRight
                size={31}
                strokeWidth={2.5}
                color={ONBOARDING_THEME.darkButtonText}
              />
            </LiquidGlassSurface>
          </Pressable>
          <Text style={styles.socialProof}>{t("getStartedSocialProof")}</Text>
          <Pressable onPress={handleSignInPress} style={styles.signInLink}>
            <Text style={styles.signInText}>
              {t("getStartedAlreadyHaveAccount")}{" "}
              <Text style={styles.signInStrong}>{t("signIn")}</Text>
            </Text>
          </Pressable>
        </View>
      </View>

    </LinearGradient>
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
    width: "48%",
    height: 170,
    borderBottomLeftRadius: 120,
    opacity: 0.9,
  },
  footerAura: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 230,
    borderTopLeftRadius: 150,
    borderTopRightRadius: 150,
    opacity: 0.92,
  },
  fiveStars: {
    width: 200,
    height: 130,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    alignItems: "flex-end",
    minHeight: 70,
  },
  languageButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 5,
  },
  languageGlass: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
  },
  languageGlassContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  pressedLanguageButton: {
    opacity: 0.72,
    transform: [{ scale: 0.97 }],
  },
  languageFlag: {
    fontSize: 25,
    lineHeight: 31,
  },
  content: {
    flex: 1,
    justifyContent: "flex-start",
    gap: 38,
  },
  copy: {
    gap: 26,
  },
  title: {
    color: ONBOARDING_THEME.text,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "700",
    letterSpacing: 0,
  },
  titleCompact: {
    fontSize: 29,
    lineHeight: 35,
  },
  subtitle: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    letterSpacing: 0,
  },
  subtitleCompact: {
    fontSize: 15,
    lineHeight: 21,
  },
  laurelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 7,
    paddingLeft: 4,
  },
  stars: {
    color: ONBOARDING_THEME.gradientStart,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
    letterSpacing: -2,
  },
  starsCompact: {
    fontSize: 19,
    lineHeight: 26,
  },
  footer: {
    gap: 14,
    alignItems: "center",
    paddingBottom: 2,
  },
  ctaButton: {
    width: "100%",
    minHeight: 70,
    borderRadius: 35,
    shadowColor: ONBOARDING_THEME.accentStrong,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.28,
    shadowRadius: 32,
    elevation: 8,
  },
  ctaGlow: {
    position: "absolute",
    left: 22,
    right: 22,
    bottom: -14,
    height: 30,
    borderRadius: 30,
    backgroundColor: ONBOARDING_THEME.glow,
    opacity: 0.78,
  },
  ctaGlass: {
    minHeight: 70,
    borderRadius: 35,
    backgroundColor: ONBOARDING_THEME.gradientMiddle,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  ctaGlassContent: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 11,
    overflow: "hidden",
  },
  ctaHighlight: {
    position: "absolute",
    top: 6,
    left: 20,
    right: 20,
    height: 18,
    borderRadius: 20,
    backgroundColor: ONBOARDING_THEME.glassFill,
    opacity: 0.38,
  },
  ctaPressBloom: {
    position: "absolute",
    left: 48,
    right: 48,
    top: -14,
    height: 98,
    borderRadius: 49,
    overflow: "hidden",
  },
  ctaShimmer: {
    position: "absolute",
    top: -36,
    bottom: -36,
    width: 92,
    opacity: 0.34,
  },
  pressedCta: {
    transform: [{ scale: 0.985 }],
    opacity: 0.92,
  },
  ctaText: {
    color: ONBOARDING_THEME.darkButtonText,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    letterSpacing: 0,
  },
  socialProof: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    letterSpacing: 0,
    textAlign: "center",
  },
  signInLink: {
    alignItems: "center",
    paddingTop: 1,
    paddingBottom: 8,
  },
  signInText: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    letterSpacing: 0,
    textAlign: "center",
  },
  signInStrong: {
    color: ONBOARDING_THEME.accentStrong,
    fontWeight: "700",
  },
});
