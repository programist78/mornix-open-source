import AsyncStorage from "@react-native-async-storage/async-storage";

export const OFFLINE_CACHE_KEYS = {
  userInfo: "mornix:userInfo:v1",
  // Owned by AlarmStore; keep listed here so offline cache keys stay discoverable.
  alarms: "mornix:alarms:v1",
  alarmInsights: "mornix:alarmInsights:v1",
  oneAlarmStatistic: "mornix:oneAlarmStatistic:v1",
  revenueAccess: "mornix:revenueAccess:v1",
  settings: "mornix:settings:v1",
  wakeReceipt: "mornix:wakeReceipt:v1",
} as const;

type CachedObject = Record<string, unknown>;
const REVENUE_ACCESS_OFFLINE_GRACE_MS = 72 * 60 * 60 * 1000;

export type LocalSettingsCache = {
  updatedAtISO: string;
  user?: CachedObject | null;
  userInfo?: CachedObject | null;
  missionSoundMode?: boolean | null;
};

export type CachedRevenueAccess = {
  activeSubscriptions: string[];
  appUserId?: string | null;
  entitlementIds: string[];
  expiresAtISO?: string | null;
  isActive: boolean;
  updatedAtISO: string;
};

export type CachedWakeReceipt = {
  day: number | null;
  imageUrl: string;
  updatedAtISO: string;
};

async function readJson<T>(key: string): Promise<T | null> {
  const rawValue = await AsyncStorage.getItem(key);

  if (!rawValue) return null;

  try {
    return JSON.parse(rawValue) as T;
  } catch (error) {
    console.warn(`Failed to parse offline cache for ${key}`, error);
    return null;
  }
}

async function writeJson(key: string, value: unknown) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

async function patchSettings(patch: Partial<LocalSettingsCache>) {
  const current = await readJson<LocalSettingsCache>(
    OFFLINE_CACHE_KEYS.settings
  );

  await writeJson(OFFLINE_CACHE_KEYS.settings, {
    ...(current ?? {}),
    ...patch,
    updatedAtISO: new Date().toISOString(),
  });
}

export async function readCachedUserInfo<T>() {
  const userInfo = await readJson<T>(OFFLINE_CACHE_KEYS.userInfo);

  if (userInfo) return userInfo;

  const settings = await readJson<LocalSettingsCache>(
    OFFLINE_CACHE_KEYS.settings
  );

  return (settings?.userInfo as T | undefined) ?? null;
}

export async function cacheUserInfo<T extends CachedObject>(userInfo: T) {
  await writeJson(OFFLINE_CACHE_KEYS.userInfo, userInfo);
  await patchSettings({
    userInfo,
    missionSoundMode:
      typeof userInfo.missionSoundMode === "boolean"
        ? userInfo.missionSoundMode
        : undefined,
  });
}

export async function patchCachedUserInfo<T extends CachedObject>(patch: T) {
  const current = await readCachedUserInfo<CachedObject>();
  const nextValue = {
    ...(current ?? {}),
    ...patch,
  };

  await cacheUserInfo(nextValue);
  return nextValue;
}

export async function readCachedUser<T>() {
  const settings = await readJson<LocalSettingsCache>(
    OFFLINE_CACHE_KEYS.settings
  );

  return (settings?.user as T | undefined) ?? null;
}

export async function cacheUser<T extends CachedObject>(user: T | null) {
  await patchSettings({ user });
}

export async function readCachedAlarmInsights<T>() {
  return readJson<T>(OFFLINE_CACHE_KEYS.alarmInsights);
}

export async function cacheAlarmInsights<T extends CachedObject | null>(
  insights: T
) {
  await writeJson(OFFLINE_CACHE_KEYS.alarmInsights, insights);
}

export async function readCachedWakeReceipt(day: number | null) {
  const cachedReceipt = await readJson<CachedWakeReceipt>(
    OFFLINE_CACHE_KEYS.wakeReceipt
  );

  if (cachedReceipt?.day !== day || !cachedReceipt.imageUrl) {
    return null;
  }

  return cachedReceipt;
}

export async function cacheWakeReceipt(receipt: Omit<CachedWakeReceipt, "updatedAtISO">) {
  await writeJson(OFFLINE_CACHE_KEYS.wakeReceipt, {
    ...receipt,
    updatedAtISO: new Date().toISOString(),
  });
}

export async function readCachedOneAlarmStatistic<T>() {
  return readJson<T>(OFFLINE_CACHE_KEYS.oneAlarmStatistic);
}

export async function cacheOneAlarmStatistic<T extends CachedObject | null>(
  statistic: T
) {
  await writeJson(OFFLINE_CACHE_KEYS.oneAlarmStatistic, statistic);
}

export async function readCachedSettings() {
  return readJson<LocalSettingsCache>(OFFLINE_CACHE_KEYS.settings);
}

export async function cacheSettings(patch: Partial<LocalSettingsCache>) {
  await patchSettings(patch);
}

export async function readCachedRevenueAccess(appUserId?: string | null) {
  const access = await readJson<CachedRevenueAccess>(
    OFFLINE_CACHE_KEYS.revenueAccess
  );

  if (!isCachedRevenueAccessValid(access, Date.now(), appUserId)) {
    return null;
  }

  return access;
}

export async function cacheRevenueAccess(
  access: Omit<CachedRevenueAccess, "updatedAtISO">
) {
  await writeJson(OFFLINE_CACHE_KEYS.revenueAccess, {
    ...access,
    updatedAtISO: new Date().toISOString(),
  });
}

function isCachedRevenueAccessValid(
  access: CachedRevenueAccess | null,
  nowMs = Date.now(),
  appUserId?: string | null
) {
  if (!access?.isActive) return false;
  if (!appUserId || access.appUserId !== appUserId) return false;

  const updatedAtMs = new Date(access.updatedAtISO).getTime();

  if (!Number.isFinite(updatedAtMs)) return false;
  if (nowMs - updatedAtMs > REVENUE_ACCESS_OFFLINE_GRACE_MS) return false;

  if (!access.expiresAtISO) return true;

  const expiresAtMs = new Date(access.expiresAtISO).getTime();

  return Number.isFinite(expiresAtMs) && expiresAtMs > nowMs;
}

export async function clearUserScopedOfflineCache() {
  await AsyncStorage.multiRemove([
    OFFLINE_CACHE_KEYS.userInfo,
    OFFLINE_CACHE_KEYS.alarmInsights,
    OFFLINE_CACHE_KEYS.oneAlarmStatistic,
    OFFLINE_CACHE_KEYS.revenueAccess,
    OFFLINE_CACHE_KEYS.wakeReceipt,
  ]);

  await writeJson(OFFLINE_CACHE_KEYS.settings, {
    updatedAtISO: new Date().toISOString(),
    user: null,
    userInfo: null,
    missionSoundMode: null,
  });
}
