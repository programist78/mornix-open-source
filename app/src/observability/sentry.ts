import * as Sentry from "@sentry/react-native";

const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
const sentryEnvironment =
  process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT ??
  (__DEV__ ? "development" : "production");
const tracesSampleRate = getSampleRate(
  process.env.EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE,
  __DEV__ ? 1 : 0.1,
);
const expoRouterIntegration = (
  Sentry as typeof Sentry & {
    expoRouterIntegration?: () => unknown;
  }
).expoRouterIntegration;
const sentryIntegrations = expoRouterIntegration
  ? ([expoRouterIntegration()] as Parameters<typeof Sentry.init>[0]["integrations"])
  : undefined;

Sentry.init({
  dsn: sentryDsn,
  enabled: Boolean(sentryDsn),
  debug: __DEV__,
  environment: sentryEnvironment,
  tracesSampleRate,
  sendDefaultPii: false,
  integrations: sentryIntegrations,
  beforeSend(event) {
    const headers = event.request?.headers;

    if (headers) {
      delete headers.authorization;
      delete headers.Authorization;
    }

    return event;
  },
});

function getSampleRate(value: string | undefined, fallback: number) {
  const parsedValue = Number(value);

  if (!Number.isFinite(parsedValue)) return fallback;

  return Math.min(1, Math.max(0, parsedValue));
}

export { Sentry };
