import { describe, expect, test } from "bun:test";
import { createSafeAnalytics } from "./safeAnalytics";

const baseProperties = {
  analytics_schema_version: 1,
  product: "mornix",
};

describe("safe analytics facade", () => {
  test("is a no-op when analytics is disabled", async () => {
    let guardedOperationRan = false;
    const analytics = createSafeAnalytics(
      () => null,
      baseProperties,
      () => {
        throw new Error("reporter should not be called");
      }
    );

    expect(() => analytics.capture("onboarding_started")).not.toThrow();
    expect(() =>
      analytics.guard(() => {
        guardedOperationRan = true;
      })
    ).not.toThrow();
    expect(() => analytics.screen("get_started")).not.toThrow();
    expect(() => analytics.identify("user-id")).not.toThrow();
    expect(() => analytics.reset()).not.toThrow();
    expect(analytics.getFeatureFlag("flag")).toBeUndefined();
    expect(analytics.isFeatureEnabled("flag")).toBeUndefined();
    await expect(analytics.register({ language: "en" })).resolves.toBeUndefined();
    await expect(analytics.startSessionReplay()).resolves.toBeUndefined();
    await expect(analytics.stopSessionReplay()).resolves.toBeUndefined();
    expect(guardedOperationRan).toBe(false);
  });

  test("swallows synchronous SDK failures from every operation", async () => {
    const sdkError = new Error("broken sdk");
    const errors = [];
    const client = createClient(() => {
      throw sdkError;
    });
    const analytics = createSafeAnalytics(
      () => client,
      baseProperties,
      (error) => errors.push(error)
    );

    expect(() => analytics.capture("onboarding_started")).not.toThrow();
    expect(() =>
      analytics.guard(() => {
        throw sdkError;
      })
    ).not.toThrow();
    expect(() => analytics.screen("get_started")).not.toThrow();
    expect(() => analytics.identify("user-id")).not.toThrow();
    expect(() => analytics.reset()).not.toThrow();
    expect(() => analytics.getFeatureFlag("flag")).not.toThrow();
    expect(() => analytics.isFeatureEnabled("flag")).not.toThrow();
    await expect(analytics.register({ language: "en" })).resolves.toBeUndefined();
    await expect(analytics.startSessionReplay()).resolves.toBeUndefined();
    await expect(analytics.stopSessionReplay()).resolves.toBeUndefined();

    expect(errors.length).toBeGreaterThanOrEqual(10);
    expect(errors.every((error) => error === sdkError)).toBe(true);
  });

  test("observes rejected SDK promises without unhandled failures", async () => {
    const sdkError = new Error("network rejected");
    const errors = [];
    const client = createClient(() => Promise.reject(sdkError));
    const analytics = createSafeAnalytics(
      () => client,
      baseProperties,
      (error) => errors.push(error)
    );

    analytics.capture("onboarding_started");
    analytics.screen("get_started");
    await analytics.register({ language: "en" });
    await analytics.startSessionReplay();
    await analytics.stopSessionReplay();
    await Promise.resolve();

    expect(errors.length).toBeGreaterThanOrEqual(5);
    expect(errors.every((error) => error === sdkError)).toBe(true);
  });

  test("cannot be broken by its diagnostic reporter", async () => {
    const client = createClient(() => {
      throw new Error("broken sdk");
    });
    const analytics = createSafeAnalytics(
      () => client,
      baseProperties,
      () => {
        throw new Error("broken reporter");
      }
    );

    expect(() => analytics.capture("onboarding_started")).not.toThrow();
    expect(() => analytics.reset()).not.toThrow();
    await expect(analytics.register({ language: "en" })).resolves.toBeUndefined();
  });

  test("removes undefined properties before sending", () => {
    let capturedProperties;
    const client = createClient(undefined, {
      capture: (_event, properties) => {
        capturedProperties = properties;
      },
    });
    const analytics = createSafeAnalytics(
      () => client,
      baseProperties,
      () => {}
    );

    analytics.capture("onboarding_started", {
      entry_point: "get_started",
      missing_value: undefined,
    });

    expect(capturedProperties).toEqual({ entry_point: "get_started" });
  });
});

function createClient(operation = () => undefined, overrides = {}) {
  return {
    capture: operation,
    screen: operation,
    identify: operation,
    reset: operation,
    register: operation,
    startSessionRecording: operation,
    stopSessionRecording: operation,
    getFeatureFlag: operation,
    isFeatureEnabled: () => {
      operation();
      return undefined;
    },
    ...overrides,
  };
}
