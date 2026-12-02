import { Platform } from "react-native";
import PostHog from "posthog-react-native";
import type { AnalyticsProperties } from "./events";
import {
  createSafeAnalytics,
  type AnalyticsSdkClient,
} from "./safeAnalytics";

const apiKey = process.env.EXPO_PUBLIC_POSTHOG_API_KEY?.trim();
const host =
  process.env.EXPO_PUBLIC_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com";
const explicitlyDisabled =
  process.env.EXPO_PUBLIC_POSTHOG_ENABLED?.trim().toLowerCase() === "false";
const replaySampleRate = parseSampleRate(
  process.env.EXPO_PUBLIC_POSTHOG_REPLAY_SAMPLE_RATE
);

const baseProperties: AnalyticsProperties = {
  analytics_schema_version: 1,
  product: "mornix",
  app_environment:
    typeof __DEV__ !== "undefined" && __DEV__
      ? "development"
      : "production",
  platform: Platform.OS,
};

const posthogClient = createPostHogClient();

export const isPostHogEnabled = posthogClient !== null;

export const analytics = createSafeAnalytics(
  () => posthogClient as AnalyticsSdkClient | null,
  baseProperties,
  reportAnalyticsError
);

void analytics.register(baseProperties);

function createPostHogClient() {
  if (!apiKey || explicitlyDisabled) return null;

  try {
    return new PostHog(apiKey, {
      host,
      captureAppLifecycleEvents: true,
      defaultOptIn: true,
      enableSessionReplay: true,
      enablePersistSessionIdAcrossRestart: false,
      errorTracking: { autocapture: false },
      sessionReplayConfig: {
        maskAllTextInputs: true,
        maskAllImages: true,
        maskAllSandboxedViews: true,
        captureLog: false,
        captureNetworkTelemetry: true,
        sampleRate: replaySampleRate,
        throttleDelayMs: 1000,
      },
    });
  } catch (error) {
    reportAnalyticsError(error);
    return null;
  }
}

function parseSampleRate(value?: string) {
  const parsed = Number(value ?? "0.05");
  if (!Number.isFinite(parsed)) return 0.05;
  return Math.min(1, Math.max(0, parsed));
}

export function reportAnalyticsError(error: unknown) {
  if (typeof __DEV__ !== "undefined" && __DEV__) {
    try {
      console.warn("[Analytics] PostHog operation failed", error);
    } catch {
      // Even diagnostics must remain fail-open.
    }
  }
}
