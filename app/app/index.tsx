import { Redirect, usePathname } from "expo-router";
import React, { useEffect } from "react";
import loadAppData from "@/libs/loadAppData";
import getInitialRedirectUrl from "@/libs/getInitialRedirectUrl";
import { ROUTES } from "@/const/routes";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useRevenueCatStore } from "@/store/useRevenueCatStore";
import { useUserInfoStore } from "@/store/useUserInfoStore";
import { useUserStore } from "@/store/useUserStore";

const PAYWALL_STEP_ID = "step-5472080595203593357";

export default function IndexScreen() {
  const pathname = usePathname();
  const loadOnboardingData = useOnboardingStore((state) => state.loadData);
  const updateOnboardingData = useOnboardingStore((state) => state.updateData);
  const onboardingData = useOnboardingStore((state) => state.data);
  const isLoadingOnboarding = useOnboardingStore((state) => state.isLoading);
  const isLoadingUser = useUserStore((state) => state.isLoading);
  const isOnboardingInProgress = useUserStore((state) => state.isOnboardingInProgress);
  const isRegistingInProgress = useUserStore((state) => state.isRegistingInProgress);
  const user = useUserStore((state) => state.user);
  const userInfo = useUserInfoStore((state) => state.userInfo);
  const isLoadingUserInfo = useUserInfoStore((state) => state.isLoading);
  const isRevenueCatInitialized = useRevenueCatStore((state) => state.isInitialized);

  useEffect(() => {
    loadOnboardingData();
    loadAppData();
  }, [loadOnboardingData]);

  const shouldWaitForRevenueCat = Boolean(user) && !isRevenueCatInitialized;

  useEffect(() => {
    if (
      pathname !== "/" ||
      isLoadingUser ||
      isLoadingUserInfo ||
      isLoadingOnboarding ||
      shouldWaitForRevenueCat
    ) {
      return;
    }

    const redirectUrl = getInitialRedirectUrl({
      userData: user,
      userInfo,
      isOnboardingComplete: onboardingData.isOnboardingComplete,
    });

    if (
      redirectUrl === ROUTES.onboardingPaywall &&
      onboardingData.currentStepId !== PAYWALL_STEP_ID
    ) {
      updateOnboardingData({ currentStepId: PAYWALL_STEP_ID }).catch((error) => {
        console.warn("Failed to sync onboarding paywall step", error);
      });
    }
  }, [
    isLoadingOnboarding,
    isLoadingUserInfo,
    isLoadingUser,
    onboardingData.currentStepId,
    onboardingData.isOnboardingComplete,
    pathname,
    shouldWaitForRevenueCat,
    updateOnboardingData,
    user,
    userInfo,
  ]);

  if (
    pathname !== "/" ||
    isLoadingUser ||
    isLoadingUserInfo ||
    isLoadingOnboarding ||
    isOnboardingInProgress ||
    isRegistingInProgress ||
    shouldWaitForRevenueCat
  ) {
    return null;
  }

  const redirectUrl = getInitialRedirectUrl({
    userData: user,
    userInfo,
    isOnboardingComplete: onboardingData.isOnboardingComplete,
  });

  if (
    redirectUrl === ROUTES.onboardingPaywall &&
    onboardingData.currentStepId !== PAYWALL_STEP_ID
  ) {
    return null;
  }

  return <Redirect href={redirectUrl} />;
}
