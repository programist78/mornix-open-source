import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { ROUTES } from "@/const/routes";
import {
  OneTimeOfferContent,
  buildOneTimeOfferPriceCopyFromPackages,
} from "@/components/onboarding/PaywallScreens";
import { COMPLETION_STEP_ID } from "@/const/onboarding/flow";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useRevenueCatStore } from "@/store/useRevenueCatStore";
import { trackAppsFlyerSubscription } from "@/services/appsflyer";
import { requestTrackingPermissionAndSyncAttribution } from "@/services/marketingAttribution";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

const PAYWALL_STEP_ID = "step-5472080595203593357";

export default function OneTimeOfferScreen() {
  const [isLoading, setIsLoading] = useState(false);
  const updateData = useOnboardingStore((state) => state.updateData);
  const purchasePackage = useRevenueCatStore((state) => state.purchasePackage);
  const revenuePackages = useRevenueCatStore((state) => state.packages);
  const priceCopy = useMemo(
    () => buildOneTimeOfferPriceCopyFromPackages(revenuePackages),
    [revenuePackages]
  );

  const handleClose = async () => {
    analytics.capture(ANALYTICS_EVENTS.oneTimeOfferDismissed, {
      offer_type: "discounted_annual",
    });
    await requestTrackingPermissionAndSyncAttribution();
    await updateData({
      currentStepId: PAYWALL_STEP_ID,
    });
    router.replace({
      pathname: ROUTES.onboardingPaywall as any,
      params: { offerDismissed: "1" },
    });
  };

  const handleClaim = async () => {
    analytics.capture(ANALYTICS_EVENTS.paywallPlanSelected, {
      paywall_variant: "one_time_offer",
      plan_type: "ANNUAL_OFFER",
    });
    await requestTrackingPermissionAndSyncAttribution();
    await updateData({
      currentStepId: PAYWALL_STEP_ID,
      oneTimeOfferClaimAttempted: true,
      selectedPlanType: "ANNUAL_OFFER",
    });

    const result = await purchasePackage(
      "ANNUAL_OFFER",
      setIsLoading,
      null,
      async () => {
        await trackAppsFlyerSubscription("one_time_offer");
        await updateData({
          currentStepId: COMPLETION_STEP_ID,
          isOnboardingComplete: true,
        });
        router.replace(ROUTES.home as any);
      }
    );

    if (!result.success && !result.userCancelled) {
      console.warn("Discounted offer purchase did not complete");
    }
  };

  return (
    <OneTimeOfferContent
      loading={isLoading}
      priceCopy={priceCopy}
      onClose={() => {
        handleClose().catch(() => {});
      }}
      onClaim={() => {
        handleClaim().catch(() => {});
      }}
    />
  );
}
