import { usePathname } from "expo-router";
import React, { Component, PropsWithChildren, useEffect, useRef } from "react";
import { useLocale } from "@/contexts/LocaleContext";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useRevenueCatStore } from "@/store/useRevenueCatStore";
import { useUserStore } from "@/store/useUserStore";
import { ANALYTICS_EVENTS } from "./events";
import { getAnalyticsScreen } from "./screens";
import {
  analytics,
  isPostHogEnabled,
  reportAnalyticsError,
} from "./posthog";

export function AnalyticsRuntime() {
  if (!isPostHogEnabled) return null;

  return (
    <AnalyticsRuntimeBoundary>
      <AnalyticsRuntimeInner />
    </AnalyticsRuntimeBoundary>
  );
}

function AnalyticsRuntimeInner() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const onboardingStepId = useOnboardingStore(
    (state) => state.data.currentStepId
  );
  const user = useUserStore((state) => state.user);
  const hasPro = useRevenueCatStore((state) => state.user.pro);
  const subscriptions = useRevenueCatStore((state) => state.subscriptions);
  const previousUserId = useRef<string | null | undefined>(undefined);
  const lastScreenKey = useRef<string | null>(null);

  useEffect(() => {
    void analytics.register({
      language: locale,
      subscription_status: hasPro ? "active" : "inactive",
      active_product_ids: subscriptions,
    });
  }, [hasPro, locale, subscriptions]);

  useEffect(() => {
    try {
      const userId = user?.id ?? null;

      if (userId) {
        analytics.identify(userId, {
          language: locale,
          subscription_status: hasPro ? "active" : "inactive",
          is_manual_subscription: user?.isManualSubscription === true,
        });
      } else if (previousUserId.current) {
        analytics.reset();
      }

      previousUserId.current = userId;
    } catch (error) {
      reportAnalyticsError(error);
    }
  }, [hasPro, locale, user]);

  useEffect(() => {
    try {
      const screen = getAnalyticsScreen(pathname, onboardingStepId);
      const screenKey = `${pathname}:${
        screen.name === "onboarding_step" ? onboardingStepId : ""
      }`;

      if (lastScreenKey.current !== screenKey) {
        analytics.screen(screen.name, screen.properties);

        if (screen.name === "onboarding_step") {
          analytics.capture(
            ANALYTICS_EVENTS.onboardingStepViewed,
            screen.properties
          );

          const layout = screen.properties?.onboarding_step_layout;
          if (layout === "paywall-proof" || layout === "paywall-plans") {
            analytics.capture(ANALYTICS_EVENTS.paywallViewed, {
              paywall_variant: layout,
            });
          }
        }

        if (screen.name === "one_time_offer") {
          analytics.capture(ANALYTICS_EVENTS.oneTimeOfferViewed, {
            offer_type: "discounted_annual",
          });
        }

        lastScreenKey.current = screenKey;
      }

      if (screen.replayAllowed) {
        void analytics.startSessionReplay();
      } else {
        void analytics.stopSessionReplay();
      }
    } catch (error) {
      reportAnalyticsError(error);
    }
  }, [onboardingStepId, pathname]);

  return null;
}

type AnalyticsRuntimeBoundaryState = {
  failed: boolean;
};

class AnalyticsRuntimeBoundary extends Component<
  PropsWithChildren,
  AnalyticsRuntimeBoundaryState
> {
  state: AnalyticsRuntimeBoundaryState = { failed: false };

  static getDerivedStateFromError(): AnalyticsRuntimeBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    reportAnalyticsError(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
