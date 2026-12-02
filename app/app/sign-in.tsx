import {
  GoogleSignin,
  isSuccessResponse,
} from "@react-native-google-signin/google-signin";
import * as AppleAuthentication from "expo-apple-authentication";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ArrowLeft, KeyRound } from "lucide-react-native";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AuthMethod } from "@/api/authThrowThirdParty";
import Text from "@/components/Text";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { ROUTES } from "@/const/routes";
import { requestTrackingPermissionAndSyncAttribution } from "@/services/marketingAttribution";
import { t } from "@/const/translations";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import {
  setIsRegistingInProgress,
  useUserStore,
} from "@/store/useUserStore";
import {
  setSubscriptions,
  useRevenueCatStore,
} from "@/store/useRevenueCatStore";
import { PlaceholderAuthProvider } from "@/types/onboarding";
import { handleSignIn } from "@/utils/authHelpers";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

const PAYWALL_STEP_ID = "step-5472080595203593357";
const TERMS_URL =
  process.env.EXPO_PUBLIC_TERMS_OF_SERVICE_URL ?? "";
const PRIVACY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL ?? "";

export default function SignInScreen() {
  const [loadingProvider, setLoadingProvider] =
    useState<PlaceholderAuthProvider | null>(null);
  const authThrowThirdParty = useUserStore((state) => state.authThrowThirdParty);
  const updateOnboardingData = useOnboardingStore((state) => state.updateData);
  const refreshCustomerInfo = useRevenueCatStore((state) => state.refreshCustomerInfo);

  const setProviderLoading = (provider: PlaceholderAuthProvider) => (isLoading: boolean) => {
    setLoadingProvider(isLoading ? provider : null);
  };

  const checkSubscriptionAndRedirect = async (
    isOnboardingCompleted: boolean,
    hasManualSubscription = false
  ) => {
    try {
      if (!isOnboardingCompleted) {
        Alert.alert(t("authFailedTitle"), t("authAccountNotRegistered"));
        return;
      }

      await updateOnboardingData({ isOnboardingComplete: true });

      if (hasManualSubscription) {
        setSubscriptions(["Pro"]);
        router.replace(ROUTES.home as any);
        return;
      }

      const customerInfo = await refreshCustomerInfo();
      const hasPro = Boolean(customerInfo?.entitlements.active["Pro"]);

      if (hasPro) {
        setSubscriptions(["Pro"]);
        router.replace(ROUTES.home as any);
        return;
      }

      setSubscriptions([]);
      await updateOnboardingData({
        currentStepId: PAYWALL_STEP_ID,
        isOnboardingComplete: true,
      });
      router.replace(ROUTES.onboardingPaywall as any);
    } catch (error) {
      console.error("Error checking subscription:", error);
      await updateOnboardingData({
        currentStepId: PAYWALL_STEP_ID,
        isOnboardingComplete: true,
      });
      router.replace(ROUTES.onboardingPaywall as any);
    } finally {
      setIsRegistingInProgress(false);
    }
  };

  const handleAuth = async (provider: PlaceholderAuthProvider) => {
    const setLoading = setProviderLoading(provider);
    const authMethod: AuthMethod = provider === "apple" ? "APPLE" : "GOOGLE";

    try {
      analytics.capture(ANALYTICS_EVENTS.authStarted, {
        auth_flow: "sign_in",
        auth_provider: provider,
        entry_point: "sign_in",
      });
      await requestTrackingPermissionAndSyncAttribution();
      setIsRegistingInProgress(true);
      setLoading(true);

      const token = await getThirdPartyToken(provider);
      if (!token) {
        analytics.capture(ANALYTICS_EVENTS.authCancelled, {
          auth_flow: "sign_in",
          auth_provider: provider,
        });
        return;
      }

      await handleSignIn({
        token,
        authMethod,
        setLoading,
        authThrowThirdParty,
        onSuccess: async (authResponse) => {
          analytics.capture(ANALYTICS_EVENTS.authSucceeded, {
            auth_flow: "sign_in",
            auth_provider: provider,
          });
          await checkSubscriptionAndRedirect(
            authResponse.authThrowThirdParty.isOnboardingCompleted,
            authResponse.authThrowThirdParty.user.isManualSubscription === true
          );
        },
      });
    } catch (error) {
      analytics.guard(() => {
        analytics.capture(
          isAuthCancellation(error)
            ? ANALYTICS_EVENTS.authCancelled
            : ANALYTICS_EVENTS.authFailed,
          {
            auth_flow: "sign_in",
            auth_provider: provider,
            failure_stage: "provider_or_backend",
          }
        );
      });
      console.error("Sign in failed", error);
      Alert.alert(t("authFailedTitle"), t("authFailedMessage"));
      setIsRegistingInProgress(false);
    } finally {
      setIsRegistingInProgress(false);
      setLoading(false);
    }
  };

  const goBack = async () => {
    await requestTrackingPermissionAndSyncAttribution();

    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace(ROUTES.getStarted as any);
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
      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("commonBack")}
            onPress={goBack}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.backButtonPressed,
            ]}
          >
            <ArrowLeft size={24} color={ONBOARDING_THEME.text} />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          <View style={styles.titleBlock}>
            <Text style={styles.title}>{t("onboardingSignInTitle")}</Text>
            <Text style={styles.subtitle}>{t("onboardingSignInSubtitle")}</Text>
          </View>

          <View style={styles.actions}>
            {Platform.OS === "ios" ? (
              <AuthButton
                label={t("onboardingSignInWithApple")}
                loading={loadingProvider === "apple"}
                disabled={Boolean(loadingProvider && loadingProvider !== "apple")}
                onPress={() => handleAuth("apple")}
              />
            ) : null}
            <AuthButton
              label={t("onboardingSignInWithGoogle")}
              loading={loadingProvider === "google"}
              disabled={Boolean(loadingProvider && loadingProvider !== "google")}
              onPress={() => handleAuth("google")}
            />
          </View>

          <Text style={styles.legalText}>
            {t("onboardingLegalPrefix")}{" "}
            <Text style={styles.legalLink} onPress={() => openLegalUrl(TERMS_URL)}>
              {t("onboardingTermsOfService")}
            </Text>{" "}
            {t("onboardingLegalAnd")}{" "}
            <Text style={styles.legalLink} onPress={() => openLegalUrl(PRIVACY_URL)}>
              {t("onboardingPrivacyPolicy")}
            </Text>
          </Text>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

function isAuthCancellation(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  const code = String(error.code).toLowerCase();
  return code.includes("cancel");
}

function AuthButton({
  label,
  loading,
  disabled,
  onPress,
}: {
  label: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const inactive = loading || disabled;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.authButton,
        pressed && !inactive && styles.authButtonPressed,
        inactive && styles.authButtonDisabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={ONBOARDING_THEME.text} />
      ) : (
        <>
          <KeyRound size={25} color={ONBOARDING_THEME.text} />
          <Text style={styles.authButtonText}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

async function getThirdPartyToken(provider: PlaceholderAuthProvider) {
  if (provider === "apple") {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });

    if (!credential.identityToken) {
      throw new Error("Failed to get apple token");
    }

    return credential.identityToken;
  }

  await GoogleSignin.hasPlayServices();
  const response = await GoogleSignin.signIn();

  if (!isSuccessResponse(response)) {
    return null;
  }

  if (!response.data?.idToken) {
    throw new Error("Failed to get google token");
  }

  return response.data.idToken;
}

async function openLegalUrl(url: string) {
  if (!url) return;

  await requestTrackingPermissionAndSyncAttribution();

  Linking.openURL(url).catch((error) => {
    console.warn("Failed to open legal URL", error);
  });
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topWash: {
    position: "absolute",
    top: -88,
    right: -54,
    width: 280,
    height: 360,
    borderBottomLeftRadius: 180,
  },
  footerAura: {
    position: "absolute",
    left: -72,
    right: -72,
    bottom: -96,
    height: 290,
    borderTopLeftRadius: 240,
    borderTopRightRadius: 240,
    opacity: 0.74,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 28,
    paddingTop: 18,
  },
  backButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.07,
    shadowRadius: 22,
    elevation: 3,
  },
  backButtonPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 36,
    paddingTop: 64,
    paddingBottom: 36,
  },
  titleBlock: {
    gap: 18,
  },
  title: {
    color: ONBOARDING_THEME.text,
    fontSize: 33,
    lineHeight: 40,
    fontWeight: "800",
    letterSpacing: -0.8,
  },
  subtitle: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 19,
    lineHeight: 29,
    fontWeight: "700",
  },
  actions: {
    gap: 14,
    marginTop: 76,
  },
  authButton: {
    minHeight: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.borderStrong,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 2,
  },
  authButtonPressed: {
    opacity: 0.76,
    transform: [{ scale: 0.985 }],
  },
  authButtonDisabled: {
    opacity: 0.52,
  },
  authButtonText: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "700",
  },
  legalText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: 18,
  },
  legalLink: {
    color: ONBOARDING_THEME.text,
    fontWeight: "700",
  },
});
