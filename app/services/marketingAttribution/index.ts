import { Platform } from "react-native";
import {
  getTrackingPermissionsAsync,
  requestTrackingPermissionsAsync,
} from "expo-tracking-transparency";
import {
  initializeAppsFlyerSdk,
  setAppsFlyerCustomerUserId,
} from "@/services/appsflyer";
import { useRevenueCatStore } from "@/store/useRevenueCatStore";
import { useUserStore } from "@/store/useUserStore";

const hasAttributionConfiguration = Boolean(
  (process.env.EXPO_PUBLIC_APPSFLYER_DEV_KEY?.trim() &&
    process.env.EXPO_PUBLIC_APPSFLYER_IOS_APP_ID?.trim()) ||
    process.env.EXPO_PUBLIC_REVENUE_APPLE_API_KEY?.trim()
);

let bootstrapPermissionPromise:
  | ReturnType<typeof getTrackingPermissionsAsync>
  | null = null;
let trackingPermissionRequestPromise: Promise<void> | null = null;
let attributionSyncPromise: Promise<void> | null = null;
let pendingSyncAppUserId: string | null = null;
let hasPendingAttributionSync = false;

const getCurrentAppUserId = (appUserId?: string | null) =>
  appUserId ?? useUserStore.getState().user?.id ?? null;

const syncAppsFlyerIdentity = async (appUserId: string | null) => {
  await initializeAppsFlyerSdk();

  if (appUserId) {
    await setAppsFlyerCustomerUserId(appUserId);
  }
};

const syncRevenueCatAppleSearchAdsAttribution = async (
  appUserId: string | null
) => {
  const revenueCat = useRevenueCatStore.getState();

  if (!revenueCat.isInitialized) {
    await revenueCat.initializeRevenueCat(appUserId);
  }

  await useRevenueCatStore
    .getState()
    .syncAppleSearchAdsAttribution(appUserId);
};

const runMarketingAttributionSync = async (appUserId: string | null) => {
  await syncRevenueCatAppleSearchAdsAttribution(appUserId);
  await syncAppsFlyerIdentity(appUserId);
};

const scheduleMarketingAttributionSync = (appUserId?: string | null) => {
  if (Platform.OS !== "ios") {
    return;
  }

  pendingSyncAppUserId = getCurrentAppUserId(appUserId);
  hasPendingAttributionSync = true;

  if (attributionSyncPromise) {
    return;
  }

  attributionSyncPromise = (async () => {
    while (hasPendingAttributionSync) {
      const currentAppUserId = pendingSyncAppUserId;
      hasPendingAttributionSync = false;

      try {
        await runMarketingAttributionSync(currentAppUserId);
      } catch (error) {
        console.warn("[MarketingAttribution] Attribution sync failed:", error);
      }
    }
  })().finally(() => {
    attributionSyncPromise = null;
  });
};

const getBootstrappedTrackingPermission = () => {
  if (bootstrapPermissionPromise) {
    return bootstrapPermissionPromise;
  }

  bootstrapPermissionPromise = getTrackingPermissionsAsync().finally(() => {
    bootstrapPermissionPromise = null;
  });

  return bootstrapPermissionPromise;
};

export const bootstrapMarketingAttribution = async (
  appUserId?: string | null
) => {
  if (Platform.OS !== "ios" || !hasAttributionConfiguration) {
    return;
  }

  try {
    const trackingPermission = await getBootstrappedTrackingPermission();

    if (trackingPermission.status === "undetermined") {
      return;
    }

    scheduleMarketingAttributionSync(appUserId);
  } catch (error) {
    console.warn("[MarketingAttribution] Bootstrap failed:", error);
  }
};

const requestTrackingPermissionIfNeeded = async () => {
  if (trackingPermissionRequestPromise) {
    return trackingPermissionRequestPromise;
  }

  trackingPermissionRequestPromise = (async () => {
    try {
      const currentPermission = await getTrackingPermissionsAsync();

      if (currentPermission.status === "undetermined") {
        await requestTrackingPermissionsAsync();
      }
    } catch (error) {
      console.warn(
        "[MarketingAttribution] Tracking permission request failed:",
        error
      );
    }
  })().finally(() => {
    trackingPermissionRequestPromise = null;
  });

  return trackingPermissionRequestPromise;
};

export const requestTrackingPermissionAndSyncAttribution = async (
  appUserId?: string | null
) => {
  if (Platform.OS !== "ios" || !hasAttributionConfiguration) {
    return;
  }

  await requestTrackingPermissionIfNeeded();
  scheduleMarketingAttributionSync(appUserId);
};
