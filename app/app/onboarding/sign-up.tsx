import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import Text from "@/components/Text";
import AlarmOnboardingFrame from "@/components/onboarding/AlarmOnboardingFrame";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { getStepById } from "@/const/onboarding/flow";
import { t } from "@/const/translations";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import {
  setIsOnboardingInProgress,
  useUserStore,
} from "@/store/useUserStore";
import { PlaceholderAuthProvider } from "@/types/onboarding";
import { AuthMethod } from "@/api/authThrowThirdParty";
import { handleSignUp, openLegalUrl } from "@/utils/authHelpers";
import { getThirdPartyToken, isAuthCancellation } from "@/services/authProvider";
import { requestTrackingPermissionAndSyncAttribution } from "@/services/marketingAttribution";
import AuthButton from "@/components/AuthButton";
import { trackAppsFlyerRegistration } from "@/services/appsflyer";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

const step = getStepById("sign-up");
const TERMS_URL =
  process.env.EXPO_PUBLIC_TERMS_OF_SERVICE_URL ?? "";
const PRIVACY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL ?? "";

export default function OnboardingSignUpScreen() {
  const [loadingProvider, setLoadingProvider] =
    useState<PlaceholderAuthProvider | null>(null);
  const authThrowThirdParty = useUserStore((state) => state.authThrowThirdParty);
  const setPlaceholderAuth = useOnboardingStore((state) => state.setPlaceholderAuth);
  const answerStep = useOnboardingStore((state) => state.answerStep);
  const nextStep = useOnboardingStore((state) => state.nextStep);

  const setProviderLoading = (provider: PlaceholderAuthProvider) => (isLoading: boolean) => {
    setLoadingProvider(isLoading ? provider : null);
  };

  const handleAuth = async (provider: PlaceholderAuthProvider) => {
    const setLoading = setProviderLoading(provider);
    const authMethod: AuthMethod = provider === "apple" ? "APPLE" : "GOOGLE";

    try {
      analytics.capture(ANALYTICS_EVENTS.authStarted, {
        auth_flow: "sign_up",
        auth_provider: provider,
        entry_point: "onboarding",
      });
      await requestTrackingPermissionAndSyncAttribution();
      setIsOnboardingInProgress(true);
      setLoading(true);
      await setPlaceholderAuth("signing-up", provider);

      const token = await getThirdPartyToken(provider);
      if (!token) {
        analytics.capture(ANALYTICS_EVENTS.authCancelled, {
          auth_flow: "sign_up",
          auth_provider: provider,
        });
        return;
      }

      await handleSignUp({
        token,
        authMethod,
        setLoading,
        authThrowThirdParty,
        onSuccess: async (response) => {
          analytics.capture(ANALYTICS_EVENTS.authSucceeded, {
            auth_flow: "sign_up",
            auth_provider: provider,
          });
          await trackAppsFlyerRegistration(
            provider,
            response.authThrowThirdParty.user.id
          );
          await answerStep("sign-up", provider, "auth", provider);
          await setPlaceholderAuth("signed-up-placeholder", provider);
          const routeName = await nextStep();
          router.replace(routeName as any);
        },
      });
    } catch (error) {
      analytics.guard(() => {
        analytics.capture(
          isAuthCancellation(error)
            ? ANALYTICS_EVENTS.authCancelled
            : ANALYTICS_EVENTS.authFailed,
          {
            auth_flow: "sign_up",
            auth_provider: provider,
            failure_stage: "provider_or_backend",
          }
        );
      });
      console.error("Sign up failed", error);
      Alert.alert(t("authFailedTitle"), t("authFailedMessage"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlarmOnboardingFrame
      title={t("onboardingSignUpTitle") ?? step.title}
      subtitle={t("onboardingSignUpSubtitle") ?? step.subtitle}
      showBack
    >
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
    </AlarmOnboardingFrame>
  );
}

const styles = StyleSheet.create({
  actions: {
    gap: 14,
    marginTop: 76,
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
