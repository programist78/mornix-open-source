import { create } from "zustand";
import type { Dispatch, SetStateAction } from "react";
import { Platform } from "react-native";
import Purchases, {
  LOG_LEVEL,
  PurchasesPackage,
  CustomerInfo,
} from "react-native-purchases";
import type { RevenueUserType } from "@/types/shared";
import { PLAN } from "@/const/plan";
import { useUserStore } from "@/store/useUserStore";
import {
  findRevenueCatPackage,
  PACKAGE_KIND_BY_PLAN,
} from "@/utils/revenueCatPackages";
import {
  cacheRevenueAccess,
  readCachedRevenueAccess,
} from "@/src/storage/offlineCache";
import { markReferredAsPaidMutation } from "@/api/referralProgram";
import {
  getAppsFlyerUID,
  setAppsFlyerCustomerUserId,
} from "@/services/appsflyer";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

const revenueCatApiKey = Platform.select({
  android: process.env.EXPO_PUBLIC_REVENUE_GOOGLE_API_KEY,
  ios: process.env.EXPO_PUBLIC_REVENUE_APPLE_API_KEY,
})?.trim();

const hasManualSubscription = () =>
  useUserStore.getState().user?.isManualSubscription === true;

let revenueCatInitializationPromise: Promise<void> | null = null;
let revenueCatAttributionSyncPromise: Promise<void> | null = null;
let revenueCatAppleSearchAdsSyncPromise: Promise<void> | null = null;
let hasCollectedRevenueCatDeviceIdentifiers = false;
let lastSyncedAppleSearchAdsAttributionKey: string | null = null;
let lastSyncedAppsFlyerAttributionKey: string | null = null;

interface RevenueCatStore {
  user: RevenueUserType;
  packages: PurchasesPackage[];
  subscriptions: string[];
  isInitialized: boolean;
  initializeRevenueCat: (appUserId?: string | null) => Promise<void>;
  syncAttributionIdentifiers: (appUserId?: string | null) => Promise<void>;
  syncAppleSearchAdsAttribution: (appUserId?: string | null) => Promise<void>;
  refreshCustomerInfo: () => Promise<CustomerInfo | null>;
  refreshOfferings: () => Promise<void>;
  setRevenueIdentity: (appUserId: string) => Promise<void>;
  logoutRevenueIdentity: () => Promise<void>;
  purchasePackage: (
    packType: keyof typeof PLAN,
    setIsLoading: Dispatch<SetStateAction<boolean>>,
    back: any,
    onSuccess?: () => void | Promise<void>
  ) => Promise<{ success: boolean; userCancelled: boolean }>;
  restorePermissions: () => Promise<CustomerInfo>;
}

export const useRevenueCatStore = create<RevenueCatStore>()((set, get) => ({
  user: { cookies: 0, items: [], pro: false },
  packages: [],
  subscriptions: [],
  isInitialized: false,
  setIsInitialized: (isInitialized: boolean) => set({ isInitialized }),
  initializeRevenueCat: async (appUserId) => {
    if (revenueCatInitializationPromise) {
      await revenueCatInitializationPromise;

      if (appUserId && get().isInitialized) {
        await get().setRevenueIdentity(appUserId);
      }

      return;
    }

    revenueCatInitializationPromise = (async () => {
      try {
        if (!revenueCatApiKey) {
          await applyCachedCustomerInfo(set, get);
          set({ isInitialized: true });
          return;
        }

        if (get().isInitialized) {
          if (appUserId) {
            await get().setRevenueIdentity(appUserId);
          } else {
            await get().syncAttributionIdentifiers();
            await get().refreshCustomerInfo();
            await get().refreshOfferings();
          }
          return;
        }

        Purchases.configure({
          apiKey: revenueCatApiKey,
          appUserID: appUserId ?? undefined,
        });

        Purchases.setLogLevel(LOG_LEVEL.DEBUG);

        await get().syncAttributionIdentifiers(appUserId);
        await get().refreshCustomerInfo();
        await get().refreshOfferings();

        Purchases.addCustomerInfoUpdateListener((info) => {
          applyCustomerInfo(info, set, get);
        });

        set({ isInitialized: true });
      } catch (error) {
        console.error("RevenueCat initialization failed:", error);
        await applyCachedCustomerInfo(set, get);
        set({ isInitialized: true });
      }
    })().finally(() => {
      revenueCatInitializationPromise = null;
    });

    return revenueCatInitializationPromise;
  },
  syncAttributionIdentifiers: async (appUserId) => {
    await syncRevenueCatAttributionIdentifiers(appUserId);
  },
  syncAppleSearchAdsAttribution: async (appUserId) => {
    await syncRevenueCatAppleSearchAdsAttribution(appUserId);
  },
  refreshCustomerInfo: async () => {
    if (!revenueCatApiKey) {
      await applyCachedCustomerInfo(set, get);
      return null;
    }

    try {
      const customerInfo = await Purchases.getCustomerInfo();
      applyCustomerInfo(customerInfo, set, get);
      return customerInfo;
    } catch (error) {
      console.error("Failed to refresh RevenueCat customer info:", error);
      await applyCachedCustomerInfo(set, get);
      return null;
    }
  },
  refreshOfferings: async () => {
    if (!revenueCatApiKey) return;

    try {
      const offerings = await Purchases.getOfferings();
      if (offerings.current) {
        set({ packages: offerings.current.availablePackages });
      }
    } catch (error) {
      console.error("Failed to refresh RevenueCat offerings:", error);
    }
  },
  setRevenueIdentity: async (appUserId) => {
    if (!revenueCatApiKey) return;

    try {
      const shouldResyncAppleSearchAdsAttribution =
        lastSyncedAppleSearchAdsAttributionKey !== null;

      await Purchases.logIn(appUserId);
      await get().syncAttributionIdentifiers(appUserId);

      if (shouldResyncAppleSearchAdsAttribution) {
        await get().syncAppleSearchAdsAttribution(appUserId);
      }

      await get().refreshCustomerInfo();
      await get().refreshOfferings();
    } catch (error) {
      console.error("Failed to set RevenueCat identity:", error);
    }
  },
  logoutRevenueIdentity: async () => {
    if (!revenueCatApiKey) return;

    try {
      const shouldResyncAppleSearchAdsAttribution =
        lastSyncedAppleSearchAdsAttributionKey !== null;

      await Purchases.logOut();
      lastSyncedAppsFlyerAttributionKey = null;
      lastSyncedAppleSearchAdsAttributionKey = null;

      if (shouldResyncAppleSearchAdsAttribution) {
        await get().syncAppleSearchAdsAttribution(null);
      }

      await get().syncAttributionIdentifiers();
      set({
        subscriptions: [],
        user: {
          ...get().user,
          pro: false,
        },
      });
      await get().refreshOfferings();
    } catch (error) {
      console.error("Failed to logout RevenueCat identity:", error);
    }
  },
  purchasePackage: async (packType, setIsLoading, back: any, onSuccess) => {
    const pack = findRevenueCatPackage(
      get().packages,
      PACKAGE_KIND_BY_PLAN[packType],
    );
    // console.log('pack', pack)
    // console.log('packages', get().packages)

    // if (onSuccess) onSuccess()

    const purchaseProperties = {
      purchase_context:
        packType === "ANNUAL_OFFER" ? "one_time_offer" : "onboarding_paywall",
      plan_type: packType,
      product_id: pack?.product.identifier,
      package_id: pack?.identifier,
      billing_period:
        packType === "RC_MONTHLY" ? "monthly" : "annual",
      offer_has_trial: packType === "RC_ANNUAL",
    };

    analytics.capture(ANALYTICS_EVENTS.purchaseStarted, purchaseProperties);

    if (!pack) {
      analytics.capture(ANALYTICS_EVENTS.purchaseFailed, {
        ...purchaseProperties,
        failure_reason: "package_unavailable",
      });
      return { success: false, userCancelled: false };
    }

    try {
      setIsLoading(true);
      await get().syncAppleSearchAdsAttribution();
      await get().syncAttributionIdentifiers();
      console.log("purchasePackage", pack);

      await Purchases.purchasePackage(pack);
      analytics.capture(ANALYTICS_EVENTS.purchaseCompleted, purchaseProperties);
      const currentUser = get().user;
      await get().refreshCustomerInfo();

      try {
        await markReferredAsPaidMutation();
      } catch (error) {
        console.warn("Failed to mark referred user as paid", error);
      }

      if (pack.identifier === PLAN.RC_ANNUAL || pack.identifier === PLAN.ANNUAL_OFFER) {
        set({ user: { ...currentUser, cookies: currentUser.cookies + 5 } });
      }

      if (pack.identifier === PLAN.RC_MONTHLY) {
        set({ user: { ...currentUser, cookies: currentUser.cookies + 1 } });
      }

      if (onSuccess) await onSuccess();
      // back()
      return { success: true, userCancelled: false };
    } catch (e: any) {
      if (!e.userCancelled) console.error(e);
      analytics.capture(
        e?.userCancelled
          ? ANALYTICS_EVENTS.purchaseCancelled
          : ANALYTICS_EVENTS.purchaseFailed,
        {
          ...purchaseProperties,
          failure_reason: e?.userCancelled ? "user_cancelled" : "store_error",
          error_code:
            typeof e?.code === "string" ? e.code.slice(0, 80) : undefined,
        }
      );
      return { success: false, userCancelled: Boolean(e?.userCancelled) };
    } finally {
      setIsLoading(false);
    }
  },
  restorePermissions: async () => {
    try {
      await get().syncAppleSearchAdsAttribution();
      const customerInfo = await Purchases.restorePurchases();
      applyCustomerInfo(customerInfo, set, get);
      analytics.capture(ANALYTICS_EVENTS.purchaseRestored, {
        restore_status:
          Object.keys(customerInfo.entitlements?.active ?? {}).length > 0
            ? "access_restored"
            : "no_active_entitlement",
      });
      return customerInfo;
    } catch (error) {
      analytics.capture(ANALYTICS_EVENTS.purchaseFailed, {
        purchase_context: "restore",
        failure_reason: "restore_error",
      });
      throw error;
    }
  },
}));

export const setRevenueUser = (user: RevenueUserType) =>
  useRevenueCatStore.setState({ user });
export const setPackages = (packages: PurchasesPackage[]) =>
  useRevenueCatStore.setState({ packages });
export const setSubscriptions = (subscriptions: string[]) =>
  useRevenueCatStore.setState({ subscriptions });

async function syncRevenueCatAttributionIdentifiers(appUserId?: string | null) {
  if (!revenueCatApiKey) {
    return;
  }

  if (revenueCatAttributionSyncPromise) {
    return revenueCatAttributionSyncPromise;
  }

  revenueCatAttributionSyncPromise = (async () => {
    if (!hasCollectedRevenueCatDeviceIdentifiers) {
      try {
        await Purchases.collectDeviceIdentifiers();
        hasCollectedRevenueCatDeviceIdentifiers = true;
      } catch (error) {
        console.warn(
          "Failed to collect RevenueCat attribution identifiers:",
          error
        );
      }
    }

    const currentAppUserId = appUserId ?? useUserStore.getState().user?.id;
    if (currentAppUserId) {
      await setAppsFlyerCustomerUserId(currentAppUserId);
    }

    const appsFlyerID = await getAppsFlyerUID();
    const revenueCatIdentityKey = currentAppUserId ?? "anonymous";
    const appsFlyerAttributionKey = `${revenueCatIdentityKey}:${appsFlyerID}`;
    if (
      !appsFlyerID ||
      appsFlyerAttributionKey === lastSyncedAppsFlyerAttributionKey
    ) {
      return;
    }

    try {
      await Purchases.setAppsflyerID(appsFlyerID);
      await Purchases.setAttributes({
        appsflyer_uid: appsFlyerID,
      });
      lastSyncedAppsFlyerAttributionKey = appsFlyerAttributionKey;
    } catch (error) {
      console.warn("Failed to sync AppsFlyer ID to RevenueCat:", error);
    }
  })().finally(() => {
    revenueCatAttributionSyncPromise = null;
  });

  return revenueCatAttributionSyncPromise;
}

async function syncRevenueCatAppleSearchAdsAttribution(
  appUserId?: string | null
) {
  if (!revenueCatApiKey || Platform.OS !== "ios") {
    return;
  }

  const currentAppUserId =
    appUserId === undefined ? useUserStore.getState().user?.id : appUserId;
  const appleSearchAdsAttributionKey = currentAppUserId ?? "anonymous";

  if (
    appleSearchAdsAttributionKey === lastSyncedAppleSearchAdsAttributionKey
  ) {
    return;
  }

  if (revenueCatAppleSearchAdsSyncPromise) {
    await revenueCatAppleSearchAdsSyncPromise;

    if (
      appleSearchAdsAttributionKey === lastSyncedAppleSearchAdsAttributionKey
    ) {
      return;
    }
  }

  revenueCatAppleSearchAdsSyncPromise = (async () => {
    try {
      await Purchases.enableAdServicesAttributionTokenCollection();
      lastSyncedAppleSearchAdsAttributionKey =
        appleSearchAdsAttributionKey;
    } catch (error) {
      console.warn(
        "Failed to sync Apple Search Ads attribution token to RevenueCat:",
        error
      );
    }
  })().finally(() => {
    revenueCatAppleSearchAdsSyncPromise = null;
  });

  return revenueCatAppleSearchAdsSyncPromise;
}

function applyCustomerInfo(
  customerInfo: CustomerInfo,
  set: (partial: Partial<RevenueCatStore>) => void,
  get: () => RevenueCatStore
) {
  const revenueUser = get().user;
  const revenueAccess = getRevenueAccessFromCustomerInfo(customerInfo);
  const hasPro = revenueAccess.isActive || hasManualSubscription();
  const subscriptions =
    hasPro || hasManualSubscription()
      ? revenueAccess.activeSubscriptions.length > 0
        ? revenueAccess.activeSubscriptions
        : ["Pro"]
      : [];

  set({
    user: {
      cookies: revenueUser.cookies,
      items: revenueUser.items,
      pro: hasPro,
    },
    subscriptions,
  });

  cacheRevenueAccess(revenueAccess).catch((error) => {
    console.warn("Failed to cache RevenueCat access", error);
  });
}

async function applyCachedCustomerInfo(
  set: (partial: Partial<RevenueCatStore>) => void,
  get: () => RevenueCatStore
) {
  const currentAppUserId = useUserStore.getState().user?.id ?? null;
  const cachedAccess = await readCachedRevenueAccess(currentAppUserId);
  const revenueUser = get().user;
  const hasPro = Boolean(cachedAccess) || hasManualSubscription();

  set({
    user: {
      cookies: revenueUser.cookies,
      items: revenueUser.items,
      pro: hasPro,
    },
    subscriptions: hasPro
      ? cachedAccess?.activeSubscriptions.length
        ? cachedAccess.activeSubscriptions
        : ["Pro"]
      : [],
  });
}

function getRevenueAccessFromCustomerInfo(customerInfo: CustomerInfo) {
  const activeEntitlements = customerInfo?.entitlements?.active ?? {};
  const entitlementIds = Object.keys(activeEntitlements);
  const activeSubscriptions = customerInfo?.activeSubscriptions ?? [];
  const isActive = entitlementIds.length > 0 || activeSubscriptions.length > 0;
  const expiresAtISO = getLatestExpirationDate(activeEntitlements);
  const currentAppUserId =
    useUserStore.getState().user?.id ?? customerInfo?.originalAppUserId ?? null;

  return {
    activeSubscriptions,
    appUserId: currentAppUserId,
    entitlementIds,
    expiresAtISO,
    isActive,
  };
}

function getLatestExpirationDate(
  entitlements: CustomerInfo["entitlements"]["active"]
) {
  const expirationDates = Object.values(entitlements)
    .map((entitlement) => entitlement.expirationDate)
    .filter((value): value is string => typeof value === "string");

  if (expirationDates.length === 0) return null;

  return expirationDates.reduce((latestDate, currentDate) => {
    return new Date(currentDate).getTime() > new Date(latestDate).getTime()
      ? currentDate
      : latestDate;
  });
}
