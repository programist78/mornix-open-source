import { Platform } from "react-native";
import type {
  ConversionData,
  UnifiedDeepLinkData,
} from "react-native-appsflyer";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

let isAppsFlyerInitialized = false;
let initializePromise: Promise<void> | null = null;
let listenersRegistered = false;
let currentCustomerUserId: string | null = null;
let cachedAppsFlyerUID: string | null = null;
let appsFlyerUIDPromise: Promise<string | null> | null = null;

const IOS_ATT_TIMEOUT_SECONDS = 10;

const getAppsFlyerModule = async () => {
  if (Platform.OS !== "ios") {
    return null;
  }

  const module = await import("react-native-appsflyer");
  return module.default;
};

const getAppsFlyerConfig = () => {
  const devKey = process.env.EXPO_PUBLIC_APPSFLYER_DEV_KEY?.trim();
  const iosAppId = process.env.EXPO_PUBLIC_APPSFLYER_IOS_APP_ID?.trim();
  const debug = process.env.EXPO_PUBLIC_APPSFLYER_DEBUG === "true";

  return { devKey, iosAppId, debug };
};

const logConversionData = (payload: ConversionData) => {
  if (getAppsFlyerConfig().debug) {
    console.log("[AppsFlyer] Conversion data:", payload);
  }

  analytics.guard(() => {
    if (payload.status !== "success" || !payload.data) return;

    const attribution = normalizeConversionData(payload.data);
    void analytics.register(attribution);

    if (payload.data.is_first_launch === "true") {
      analytics.capture(
        ANALYTICS_EVENTS.appsFlyerAttributionReceived,
        attribution
      );
    }
  });
};

const logDeepLinkData = (payload: UnifiedDeepLinkData) => {
  if (getAppsFlyerConfig().debug) {
    console.log("[AppsFlyer] Deep link:", payload);
  }
};

const registerAppsFlyerListeners = async () => {
  if (listenersRegistered) {
    return;
  }

  const appsFlyer = await getAppsFlyerModule();
  if (!appsFlyer) {
    return;
  }

  appsFlyer.onInstallConversionData(logConversionData);
  appsFlyer.onDeepLink(logDeepLinkData);
  listenersRegistered = true;
};

const canInitializeAppsFlyer = () => {
  if (Platform.OS !== "ios") {
    return false;
  }

  const { devKey, iosAppId } = getAppsFlyerConfig();

  if (!devKey) {
    console.warn("[AppsFlyer] Missing EXPO_PUBLIC_APPSFLYER_DEV_KEY");
    return false;
  }

  if (!iosAppId) {
    console.warn("[AppsFlyer] Missing EXPO_PUBLIC_APPSFLYER_IOS_APP_ID for iOS");
    return false;
  }

  return true;
};

export const isAppsFlyerSdkInitialized = () => isAppsFlyerInitialized;

export const initializeAppsFlyerSdk = async () => {
  if (!canInitializeAppsFlyer()) {
    return;
  }

  if (isAppsFlyerInitialized) {
    return;
  }

  if (initializePromise) {
    return initializePromise;
  }

  initializePromise = (async () => {
    await registerAppsFlyerListeners();

    const { devKey, iosAppId, debug } = getAppsFlyerConfig();
    const appsFlyer = await getAppsFlyerModule();

    if (!appsFlyer) {
      return;
    }

    const result = await appsFlyer.initSdk({
      devKey: devKey!,
      appId: iosAppId,
      isDebug: debug,
      onInstallConversionDataListener: true,
      onDeepLinkListener: false,
      timeToWaitForATTUserAuthorization: IOS_ATT_TIMEOUT_SECONDS,
    });

    isAppsFlyerInitialized = true;

    if (debug) {
      console.log("[AppsFlyer] Initialized:", result);
    }
  })()
    .catch((error) => {
      console.warn("[AppsFlyer] Initialization failed:", error);
    })
    .finally(() => {
      initializePromise = null;
    });

  return initializePromise;
};

export const setAppsFlyerCustomerUserId = async (userId: string) => {
  const normalizedUserId = userId.trim();

  if (!normalizedUserId || normalizedUserId === currentCustomerUserId) {
    return;
  }

  try {
    await initializeAppsFlyerSdk();

    if (!isAppsFlyerInitialized) {
      return;
    }

    const appsFlyer = await getAppsFlyerModule();
    if (!appsFlyer) {
      return;
    }

    appsFlyer.setCustomerUserId(normalizedUserId);
    currentCustomerUserId = normalizedUserId;
  } catch (error) {
    console.warn("[AppsFlyer] Failed to set customer user ID:", error);
  }
};

export const getAppsFlyerUID = async () => {
  try {
    await initializeAppsFlyerSdk();

    if (!isAppsFlyerInitialized) {
      return null;
    }

    if (cachedAppsFlyerUID) {
      return cachedAppsFlyerUID;
    }

    if (appsFlyerUIDPromise) {
      return appsFlyerUIDPromise;
    }

    const appsFlyer = await getAppsFlyerModule();
    if (!appsFlyer) {
      return null;
    }

    appsFlyerUIDPromise = new Promise<string | null>((resolve) => {
      appsFlyer.getAppsFlyerUID((error, uid) => {
        if (error) {
          console.warn("[AppsFlyer] Failed to get AppsFlyer UID:", error);
          resolve(null);
          return;
        }

        const normalizedUID = typeof uid === "string" ? uid.trim() : "";
        cachedAppsFlyerUID = normalizedUID || null;
        resolve(cachedAppsFlyerUID);
      });
    }).finally(() => {
      appsFlyerUIDPromise = null;
    });

    return appsFlyerUIDPromise;
  } catch (error) {
    console.warn("[AppsFlyer] Failed to resolve AppsFlyer UID:", error);
    return null;
  }
};

export const trackAppsFlyerEvent = async (
  eventName: string,
  eventValues: Record<string, string | number | boolean> = {}
) => {
  try {
    await initializeAppsFlyerSdk();

    if (!isAppsFlyerInitialized) {
      return;
    }

    const appsFlyer = await getAppsFlyerModule();
    if (!appsFlyer) {
      return;
    }

    const result = await appsFlyer.logEvent(eventName, eventValues);

    if (getAppsFlyerConfig().debug) {
      console.log(`[AppsFlyer] Event sent: ${eventName}`, result);
    }
  } catch (error) {
    console.warn(`[AppsFlyer] Failed to track ${eventName}:`, error);
  }
};

export const trackAppsFlyerRegistration = async (
  method: "google" | "apple",
  customerUserId?: string
) => {
  if (customerUserId) {
    await setAppsFlyerCustomerUserId(customerUserId);
  }

  await trackAppsFlyerEvent("af_complete_registration", {
    af_registration_method: method,
  });
};

export const trackAppsFlyerStartTrial = async (source: string) => {
  await trackAppsFlyerEvent("af_start_trial", {
    source,
  });
};

export const trackAppsFlyerSubscription = async (source: string) => {
  await trackAppsFlyerEvent("af_subscribe", {
    source,
  });
};

function normalizeConversionData(data: ConversionData["data"]) {
  return {
    appsflyer_media_source: normalizeAttributionValue(data.media_source),
    appsflyer_campaign: normalizeAttributionValue(data.campaign),
    appsflyer_adset: normalizeAttributionValue(data.af_adset),
    appsflyer_ad: normalizeAttributionValue(data.af_ad),
    appsflyer_channel: normalizeAttributionValue(data.af_channel),
    appsflyer_status: normalizeAttributionValue(data.af_status),
  };
}

function normalizeAttributionValue(value: unknown) {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim();
  return normalized ? normalized.slice(0, 200) : undefined;
}
