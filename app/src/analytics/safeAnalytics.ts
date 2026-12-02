import type {
  AnalyticsEvent,
  AnalyticsProperties,
  AnalyticsPropertyValue,
} from "./events";

export type AnalyticsSdkClient = {
  capture: (event: string, properties: Record<string, unknown>) => unknown;
  screen: (name: string, properties: Record<string, unknown>) => unknown;
  identify: (userId: string, properties: Record<string, unknown>) => unknown;
  reset: () => unknown;
  register: (properties: Record<string, unknown>) => unknown;
  startSessionRecording: (resumeCurrent: boolean) => unknown;
  stopSessionRecording: () => unknown;
  getFeatureFlag: (key: string) => unknown;
  isFeatureEnabled: (key: string) => boolean | undefined;
};

type AnalyticsErrorReporter = (error: unknown) => void;

export function createSafeAnalytics(
  getClient: () => AnalyticsSdkClient | null,
  baseProperties: AnalyticsProperties,
  reportError: AnalyticsErrorReporter
) {
  const call = (operation: (client: AnalyticsSdkClient) => unknown) => {
    try {
      const client = getClient();
      if (!client) return;
      observePromise(operation(client), reportError);
    } catch (error) {
      reportSafely(reportError, error);
    }
  };

  const callAsync = async (
    operation: (client: AnalyticsSdkClient) => unknown
  ) => {
    try {
      const client = getClient();
      if (!client) return;
      await operation(client);
    } catch (error) {
      reportSafely(reportError, error);
    }
  };

  const query = <T>(
    operation: (client: AnalyticsSdkClient) => T,
    fallback: T
  ) => {
    try {
      const client = getClient();
      return client ? operation(client) : fallback;
    } catch (error) {
      reportSafely(reportError, error);
      return fallback;
    }
  };

  const analytics = {
    guard(operation: () => unknown) {
      call(() => operation());
    },

    capture(event: AnalyticsEvent, properties: AnalyticsProperties = {}) {
      call((client) =>
        client.capture(event, sanitizeProperties(properties))
      );
    },

    screen(name: string, properties: AnalyticsProperties = {}) {
      call((client) => client.screen(name, sanitizeProperties(properties)));
    },

    identify(userId: string, properties: AnalyticsProperties = {}) {
      if (typeof userId !== "string") return;
      const normalizedUserId = userId.trim();
      if (!normalizedUserId) return;

      call((client) =>
        client.identify(normalizedUserId, sanitizeProperties(properties))
      );
    },

    reset() {
      call((client) => client.reset());
      void analytics.register(baseProperties);
    },

    async register(properties: AnalyticsProperties) {
      await callAsync((client) =>
        client.register(sanitizeProperties(properties))
      );
    },

    async startSessionReplay() {
      await callAsync((client) => client.startSessionRecording(true));
    },

    async stopSessionReplay() {
      await callAsync((client) => client.stopSessionRecording());
    },

    getFeatureFlag(key: string) {
      return query<unknown>((client) => client.getFeatureFlag(key), undefined);
    },

    isFeatureEnabled(key: string) {
      return query<boolean | undefined>(
        (client) => client.isFeatureEnabled(key),
        undefined
      );
    },
  };

  return analytics;
}

function sanitizeProperties(properties: AnalyticsProperties) {
  return Object.fromEntries(
    Object.entries(properties).filter(
      (entry): entry is [string, AnalyticsPropertyValue] =>
        entry[1] !== undefined
    )
  );
}

function observePromise(value: unknown, reportError: AnalyticsErrorReporter) {
  if (!isPromiseLike(value)) return;

  void Promise.resolve(value).catch((error) => {
    reportSafely(reportError, error);
  });
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return (
    (typeof value === "object" || typeof value === "function") &&
    value !== null &&
    "then" in value &&
    typeof value.then === "function"
  );
}

function reportSafely(reportError: AnalyticsErrorReporter, error: unknown) {
  try {
    reportError(error);
  } catch {
    // Analytics diagnostics must never escape into product code.
  }
}
