import type { AnalyticsProperties } from "./events";
import { getOnboardingStepProperties } from "./onboarding";

export type AnalyticsScreen = {
  name: string;
  properties?: AnalyticsProperties;
  replayAllowed: boolean;
};

const BLOCKED_REPLAY_PATHS = new Set([
  "/sign-in",
  "/onboarding/sign-up",
  "/alarm-ringing",
  "/settings",
]);

export function getAnalyticsScreen(
  pathname: string,
  onboardingStepId: string
): AnalyticsScreen {
  const normalizedPath = normalizePath(pathname);

  if (normalizedPath === "/onboarding") {
    return {
      name: "onboarding_step",
      properties: getOnboardingStepProperties(onboardingStepId),
      replayAllowed: true,
    };
  }

  const screenNames: Record<string, string> = {
    "/": "app_entry",
    "/get-started": "get_started",
    "/sign-in": "sign_in",
    "/onboarding/sign-up": "onboarding_sign_up",
    "/onboarding/one-time-offer": "one_time_offer",
    "/alarm-ringing": "alarm_ringing",
    "/home": "home",
    "/home/recommended-settings": "recommended_settings",
    "/alarms": "alarms",
    "/insights": "insights",
    "/settings": "settings",
  };

  return {
    name: screenNames[normalizedPath] ?? "other",
    properties:
      screenNames[normalizedPath] === undefined
        ? { route_key: normalizedPath }
        : undefined,
    replayAllowed: !BLOCKED_REPLAY_PATHS.has(normalizedPath),
  };
}

function normalizePath(pathname: string) {
  const withoutGroups = pathname.replace(/\/\([^/]+\)/g, "");
  const normalized = withoutGroups.replace(/\/+$/, "");
  return normalized || "/";
}
