import AsyncStorage from "@react-native-async-storage/async-storage";
import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import {
  AlarmClock,
  Clock3,
  X,
} from "lucide-react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  GestureResponderEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { changeAlarmMutation } from "@/api/changeAlarm";
import { AlarmSound } from "@/api/createAlarm";
import {
  AlarmType,
  getAlarmsQuery,
  getCachedAlarmsQuery,
} from "@/api/getAlarms";
import {
  AlarmStatistic,
  getCachedOneAlarmStatisticQuery,
  getOneAlarmStatisticQuery,
} from "@/api/getOneAlarmStatistic";
import {
  getCachedWakeReceiptQuery,
  getWakeReceiptQuery,
} from "@/api/getWakeReceipt";
import AlarmEditModal from "@/components/alarms/AlarmEditModal";
import {
  getAlarmSoundLabel,
  SoundPickerSheet,
} from "@/components/alarms/SoundPickerSheet";
import Text from "@/components/Text";
import ReferralProgramSheet from "@/components/referral/ReferralProgramSheet";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { getScreenBlueprint, MissionItem } from "@/const/onboarding/screenBlueprints";
import { t } from "@/const/translations";
import { ensureHomePermissionsRequested } from "@/services/permissions/home";
import { ensureActiveAlarmSchedulesAreCurrent } from "@/src/alarm/recoverAlarms";
import { useUserStore } from "@/store/useUserStore";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

const RECOMMENDATION_DISMISSED_STORAGE_KEY =
  "@wayk_home_recommendation_dismissed";
const REFERRAL_SHEET_SEEN_STORAGE_PREFIX =
  "@mornix_referral_sheet_seen:";

type HomeDataSnapshot = {
  alarmStatistic?: AlarmStatistic | null;
  alarms?: AlarmType[];
  receiptUrl?: string | null;
};

type HomeDataSource = "cache" | "backend";

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useUserStore((state) => state.user);
  const [alarms, setAlarms] = useState<AlarmType[]>([]);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [alarmStatistic, setAlarmStatistic] = useState<AlarmStatistic | null>(
    null,
  );
  const [isAlarmEnabled, setIsAlarmEnabled] = useState(true);
  const [selectedAlarm, setSelectedAlarm] = useState<AlarmType | null>(null);
  const [isSoundPickerVisible, setIsSoundPickerVisible] = useState(false);
  const [isQuickSettingSaving, setIsQuickSettingSaving] = useState(false);
  const [isRecommendationDismissed, setIsRecommendationDismissed] =
    useState(false);
  const [isReferralSheetVisible, setIsReferralSheetVisible] = useState(false);
  const toggleProgress = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(toggleProgress, {
      toValue: isAlarmEnabled ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [isAlarmEnabled, toggleProgress]);

  useEffect(() => {
    ensureHomePermissionsRequested().catch((error) => {
      console.warn("Failed to ensure home permissions", error);
    });
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(RECOMMENDATION_DISMISSED_STORAGE_KEY)
      .then((storedValue) => {
        setIsRecommendationDismissed(storedValue === "true");
      })
      .catch((error) => {
        console.warn("Failed to load recommendation card state", error);
      });
  }, []);

  useEffect(() => {
    if (!user?.id) return;

    let isMounted = true;
    let openTimer: ReturnType<typeof setTimeout> | undefined;
    const storageKey = `${REFERRAL_SHEET_SEEN_STORAGE_PREFIX}${user.id}`;

    AsyncStorage.getItem(storageKey)
      .then((storedValue) => {
        if (!isMounted || storedValue === "true") return;

        openTimer = setTimeout(() => {
          if (!isMounted) return;

          setIsReferralSheetVisible(true);
          AsyncStorage.setItem(storageKey, "true").catch((error) => {
            console.warn("Failed to persist referral sheet state", error);
          });
        }, 650);
      })
      .catch((error) => {
        console.warn("Failed to load referral sheet state", error);
      });

    return () => {
      isMounted = false;
      if (openTimer) clearTimeout(openTimer);
    };
  }, [user?.id]);

  useFocusEffect(
    React.useCallback(() => {
      let isMounted = true;
      let currentAlarms: AlarmType[] = [];

      const applyHomeSnapshot = (snapshot: HomeDataSnapshot) => {
        if (snapshot.alarms) {
          currentAlarms = snapshot.alarms;
          const nextPrimaryAlarm = getPrimaryAlarm(currentAlarms);

          setAlarms(currentAlarms);
          setIsAlarmEnabled(nextPrimaryAlarm?.enabled ?? true);
        }

        if (snapshot.receiptUrl !== undefined) {
          setReceiptUrl(snapshot.receiptUrl);
        }

        if (snapshot.alarmStatistic !== undefined) {
          setAlarmStatistic(snapshot.alarmStatistic);
        }
      };

      const loadHome = async () => {
        const cachedSnapshot = await loadHomeDataSnapshot("cache", currentAlarms);

        if (!isMounted) return;
        applyHomeSnapshot(cachedSnapshot);

        await ensureActiveAlarmSchedulesAreCurrent().catch((error) => {
          console.warn("Failed to refresh alarm schedules on home focus", error);
        });

        if (!isMounted) return;

        const refreshedAlarms = await getCachedAlarmsQuery().catch((error) => {
          console.warn("Failed to reload refreshed home alarms", error);
          return null;
        });

        if (!isMounted) return;
        if (refreshedAlarms) {
          applyHomeSnapshot({
            alarms: refreshedAlarms.data?.getAlarms ?? [],
          });
        }

        const backendSnapshot = await loadHomeDataSnapshot("backend", currentAlarms);

        if (!isMounted) return;
        applyHomeSnapshot(backendSnapshot);
      };

      loadHome().catch((error) => {
        console.warn("Failed to load home data", error);
      });

      return () => {
        isMounted = false;
      };
    }, []),
  );

  const primaryAlarm = useMemo(
    () => getPrimaryAlarm(alarms),
    [alarms],
  );
  const nextTrigger =
    primaryAlarm?.enabled ? getAlarmTriggerDate(primaryAlarm) : null;
  const mission = getMissionByAlarm(primaryAlarm);
  const statisticMission = getMissionByStatistic(alarmStatistic);
  const soundLabel = primaryAlarm
    ? getAlarmSoundLabel(primaryAlarm.sound)
    : t("homeNotSet");
  const timeLabel = primaryAlarm ? formatAlarmTime(primaryAlarm) : "--:--";
  const meridiemLabel = primaryAlarm ? getMeridiem(primaryAlarm) : "";
  const dayLabel = nextTrigger ? getAlarmDayLabel(nextTrigger) : t("homeToday");
  const countdownLabel = nextTrigger
    ? formatCountdown(nextTrigger.getTime() - Date.now())
    : null;
  const weekDays = ["M", "T", "W", "T", "F", "S", "S"];
  const currentWeekDay = new Date().getDay();
  const toggleTrackColor = toggleProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ["rgba(156,163,175,0.24)", "rgba(34,197,94,0.92)"],
  });
  const toggleKnobTranslate = toggleProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 28],
  });
  const dismissRecommendation = () => {
    setIsRecommendationDismissed(true);
    AsyncStorage.setItem(RECOMMENDATION_DISMISSED_STORAGE_KEY, "true").catch(
      (error) => {
        console.warn("Failed to persist recommendation card state", error);
      },
    );
  };
  const openRecommendedSettings = () => {
    router.push("/(tabs)/home/recommended-settings");
  };
  const dismissRecommendationFromButton = (event: GestureResponderEvent) => {
    event.stopPropagation();
    dismissRecommendation();
  };
  const togglePrimaryAlarm = (event: GestureResponderEvent) => {
    event.stopPropagation();

    if (!primaryAlarm || isQuickSettingSaving) return;

    updatePrimaryAlarm({ enabled: !primaryAlarm.enabled }).catch((error) => {
      console.warn("Failed to toggle primary alarm", error);
    });
  };
  const updatePrimaryAlarm = async (
    patch: Partial<Pick<AlarmType, "enabled" | "sound">>,
  ) => {
    if (!primaryAlarm || isQuickSettingSaving) return false;

    try {
      setIsQuickSettingSaving(true);

      const response = await changeAlarmMutation({
        input: {
          id: primaryAlarm.id,
          ...patch,
        },
      });

      const savedAlarm = response.data?.changeAlarm;
      if (!savedAlarm) {
        throw new Error("changeAlarm returned no alarm");
      }

      setAlarms((current) =>
        current.map((alarm) => (alarm.id === savedAlarm.id ? savedAlarm : alarm)),
      );
      setIsAlarmEnabled(savedAlarm.enabled);
      analytics.capture(
        patch.enabled === undefined
          ? ANALYTICS_EVENTS.alarmUpdated
          : ANALYTICS_EVENTS.alarmToggled,
        {
          alarm_source: "home_quick_settings",
          enabled: savedAlarm.enabled,
          alarm_type: savedAlarm.type,
          mission_type: savedAlarm.selectedMissionIds?.[0],
          changed_setting:
            patch.enabled !== undefined ? "enabled" : "sound",
        }
      );
      return true;
    } catch (error) {
      console.warn("Failed to update alarm quick setting", error);
      Alert.alert(t("alarmsSaveFailedTitle"), t("alarmsSaveFailedMessage"));
      return false;
    } finally {
      setIsQuickSettingSaving(false);
    }
  };
  const selectSound = async (sound: AlarmSound) => {
    await updatePrimaryAlarm({ sound });
  };

  return (
    <View style={styles.container}>
      <View style={styles.topWash} />
      <View style={styles.footerGlow} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 132, 156) },
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>{t("appName")}</Text>
            <Image
                  source={require("@/assets/images/header-icon.png")}
                  style={styles.headerIcon}
                  contentFit="cover"
                  contentPosition="bottom right"
                />
          </View>

          <View style={styles.weekStrip}>
            {weekDays.map((day, index) => {
              const isCurrent = index + 1 === currentWeekDay;

              return (
                <View key={`${day}-${index}`} style={styles.weekDayColumn}>
                  <Text
                    style={[
                      styles.weekDayLabel,
                      isCurrent && styles.weekDayLabelActive,
                    ]}
                  >
                    {day}
                  </Text>
                  <View
                    style={[styles.weekOrb, isCurrent && styles.weekOrbActive]}
                  >
                    {isCurrent ? <View style={styles.weekOrbCore} /> : null}
                  </View>
                </View>
              );
            })}
          </View>

          {!isRecommendationDismissed ? (
            <View style={styles.recommendationPressable}>
              <Pressable
                onPress={openRecommendedSettings}
                style={({ pressed }) => [
                  styles.recommendationCard,
                  pressed && styles.recommendationCardPressed,
                ]}
              >
                <Image
                  source={require("@/assets/images/card-1.png")}
                  style={styles.cardBackgroundImage}
                  contentFit="cover"
                  contentPosition="bottom right"
                />
                <View style={styles.cardBackgroundVeil} />
                <View style={styles.recommendationIconWrap}>
                  <AlarmClock size={28} color={ONBOARDING_THEME.accentStrong} />
                </View>
                <View style={styles.recommendationCopy}>
                  <Text style={styles.recommendationTitle}>
                    {t("homeRecommendedTitle")}
                  </Text>
                  <Text style={styles.recommendationSubtitle}>
                    {t("homeRecommendedSubtitle")}
                  </Text>
                </View>
                <View style={styles.recommendationActions}>
                  <Pressable
                    hitSlop={10}
                    onPress={dismissRecommendationFromButton}
                    style={({ pressed }) => [
                      styles.dismissButton,
                      pressed && styles.dismissButtonPressed,
                    ]}
                  >
                    <X size={13} color={ONBOARDING_THEME.textSoft} />
                  </Pressable>
                </View>
              </Pressable>
            </View>
          ) : null}

          <View style={[styles.section, styles.nextWakeSection]}>
            <Text style={styles.sectionTitle}>{t("homeNextWakeUp")}</Text>
            <Pressable
              disabled={!primaryAlarm}
              onPress={() => {
                if (primaryAlarm) setSelectedAlarm(primaryAlarm);
              }}
              style={({ pressed }) => [
                styles.wakeCard,
                pressed && primaryAlarm && styles.wakeCardPressed,
              ]}
            >
              <Image
                source={require("@/assets/images/card-2.png")}
                style={styles.cardBackgroundImage}
                contentFit="cover"
                contentPosition="bottom right"
              />
              <View style={styles.cardBackgroundVeil} />
              {primaryAlarm ? (
                <>
                  <View style={styles.wakeCardTopRow}>
                    <View style={styles.wakeCopy}>
                      <Text style={styles.timeMeridiem}>{dayLabel}</Text>
                      <View style={styles.timeRow}>
                        <Text style={styles.timeValue}>{timeLabel}</Text>
                        <Text style={styles.timeMeridiem}>{meridiemLabel}</Text>
                      </View>
                    </View>
                    <Pressable
                      disabled={isQuickSettingSaving}
                      onPress={togglePrimaryAlarm}
                      style={styles.togglePressable}
                    >
                      <Animated.View
                        style={[
                          styles.toggleTrack,
                          { backgroundColor: toggleTrackColor },
                        ]}
                      >
                        <Animated.View
                          style={[
                            styles.toggleKnob,
                            {
                              transform: [{ translateX: toggleKnobTranslate }],
                            },
                          ]}
                        />
                      </Animated.View>
                    </Pressable>
                  </View>

                  <View style={styles.wakeMetaRow}>
                    <Clock3 size={18} color={ONBOARDING_THEME.textSoft} />
                    <Text style={styles.wakeMetaText}>
                      {countdownLabel
                        ? t("homeRingsIn", { time: countdownLabel })
                        : t("homeNotSet")}
                    </Text>
                  </View>
                </>
              ) : (
                <View style={styles.emptyState}>
                  <AlarmClock size={30} color={ONBOARDING_THEME.accentStrong} />
                  <Text style={styles.emptyTitle}>{t("homeNoAlarmTitle")}</Text>
                  <Text style={styles.emptySubtitle}>
                    {t("homeNoAlarmSubtitle")}
                  </Text>
                </View>
              )}
            </Pressable>

            <View style={styles.quickGrid}>
              <Pressable
                disabled={!primaryAlarm || isQuickSettingSaving}
                onPress={() => {
                  if (primaryAlarm) setSelectedAlarm(primaryAlarm);
                }}
                style={({ pressed }) => [
                  styles.quickCard,
                  pressed && styles.quickCardPressed,
                ]}
              >
                <Image
                  source={require("@/assets/images/card-3.png")}
                  style={styles.cardBackgroundImage}
                  contentFit="cover"
                  contentPosition="bottom right"
                />
                <View style={styles.cardBackgroundVeil} />
                <View style={styles.quickCardContent}>
                  <Text style={styles.quickValue}>
                    {mission?.title ?? t("homeNotSet")}
                  </Text>
                  <Text style={styles.quickLabel}>
                    {t("homeMissionLabel")}
                  </Text>
                  <View style={[styles.quickBadge, styles.quickBadgePlain]}>
                    {renderMissionIcon(mission, 40)}
                  </View>
                </View>
              </Pressable>

              <Pressable
                disabled={!primaryAlarm || isQuickSettingSaving}
                onPress={() => setIsSoundPickerVisible(true)}
                style={({ pressed }) => [
                  styles.quickCard,
                  pressed && styles.quickCardPressed,
                ]}
              >
                <Image
                  source={require("@/assets/images/card-4.png")}
                  style={styles.cardBackgroundImage}
                  contentFit="cover"
                  contentPosition="bottom right"
                />
                <View style={styles.cardBackgroundVeil} />
                <View style={styles.quickCardContent}>
                  <Text style={styles.quickValue}>{soundLabel}</Text>
                  <Text style={styles.quickLabel}>
                    {t("homeSoundLabel")}
                  </Text>
                  <View
                    style={[styles.quickBadge, styles.quickBadgeNeutral]}
                  >
                    <Image
                      source={require("@/assets/images/notifications.png")}
                      style={{ width: 40, height: 40 }}
                      contentFit="contain"
                    />
                  </View>
                </View>
              </Pressable>
            </View>
          </View>

          <View style={[styles.section, styles.todayWakeupSection]}>
            <Text style={styles.sectionTitle}>{t("homeTodaysWakeup")}</Text>
            <View style={styles.receiptCard}>
              {receiptUrl ? (
                <Image
                  source={{ uri: receiptUrl }}
                  style={styles.receiptImage}
                  cachePolicy="disk"
                  contentFit="cover"
                />
              ) : (
                <View style={styles.receiptPlaceholder}>
                  <Text style={styles.receiptPlaceholderText}>
                    {t("homeWakeReceiptFallback")}
                  </Text>
                </View>
              )}
              <BlurView
                intensity={36}
                tint="light"
                style={styles.receiptOverlay}
              >
                {alarmStatistic ? (
                  <View style={styles.receiptStatRow}>
                    <View style={styles.receiptStatCopy}>
                      <Text style={styles.receiptStatTime}>
                        {formatWakeTime(alarmStatistic.wakeTimeMinutes)}
                      </Text>
                      <Text style={styles.receiptResponseText}>
                        {t("homeWakeResponseTime", {
                          time: formatResponseSeconds(
                            alarmStatistic.responseSeconds,
                          ),
                        })}
                      </Text>
                    </View>
                    <View style={styles.receiptMissionBadge}>
                      {renderMissionIcon(statisticMission, 40)}
                    </View>
                  </View>
                ) : (
                  <Text style={styles.receiptEmptyText}>
                    {t("homeWakeStatisticEmpty")}
                  </Text>
                )}
              </BlurView>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
      <AlarmEditModal
        alarm={selectedAlarm}
        mode="edit"
        visible={Boolean(selectedAlarm)}
        onClose={() => setSelectedAlarm(null)}
        onDeleted={(alarmId) => {
          const nextAlarms = alarms.filter((alarm) => alarm.id !== alarmId);
          const nextPrimaryAlarm = getPrimaryAlarm(nextAlarms);

          setAlarms(nextAlarms);
          setIsAlarmEnabled(nextPrimaryAlarm?.enabled ?? true);
          setSelectedAlarm(null);
        }}
        onSaved={(savedAlarm) => {
          setAlarms((current) =>
            current.map((alarm) =>
              alarm.id === savedAlarm.id ? savedAlarm : alarm,
            ),
          );
          setIsAlarmEnabled(savedAlarm.enabled);
          setSelectedAlarm(null);
        }}
      />
      <SoundPickerSheet
        selectedSound={primaryAlarm?.sound ?? "CLASSIC"}
        visible={isSoundPickerVisible}
        isSaving={isQuickSettingSaving}
        onClose={() => {
          if (!isQuickSettingSaving) setIsSoundPickerVisible(false);
        }}
        onSelect={selectSound}
      />
      <ReferralProgramSheet
        visible={isReferralSheetVisible}
        onClose={() => setIsReferralSheetVisible(false)}
      />
    </View>
  );
}

async function loadHomeDataSnapshot(
  source: HomeDataSource,
  fallbackAlarms: AlarmType[],
): Promise<HomeDataSnapshot> {
  const now = new Date();
  const snapshot: HomeDataSnapshot = {};

  try {
    const alarmsResponse =
      source === "cache" ? await getCachedAlarmsQuery() : await getAlarmsQuery();
    snapshot.alarms = alarmsResponse.data?.getAlarms ?? [];
  } catch (error) {
    console.warn(`Failed to load ${source} home alarms`, error);
  }

  const nextAlarms = snapshot.alarms ?? fallbackAlarms;
  const primaryAlarm = getPrimaryAlarm(nextAlarms);
  const statisticVariables = {
    createdAt: now.toISOString(),
    timezone: getCurrentTimezone(primaryAlarm),
  };
  const receiptVariables = {
    input: {
      day: now.getDate(),
    },
  };
  const [receiptResult, statisticResult] = await Promise.allSettled([
    source === "cache"
      ? getCachedWakeReceiptQuery(receiptVariables)
      : getWakeReceiptQuery(receiptVariables),
    source === "cache"
      ? getCachedOneAlarmStatisticQuery(statisticVariables)
      : getOneAlarmStatisticQuery(statisticVariables),
  ]);

  if (receiptResult.status === "fulfilled") {
    snapshot.receiptUrl =
      receiptResult.value.data?.getWakeReceipt?.imageUrl ?? null;
  } else {
    console.warn(`Failed to load ${source} wake receipt`, receiptResult.reason);
  }

  if (statisticResult.status === "fulfilled") {
    snapshot.alarmStatistic =
      statisticResult.value.data?.getOneAlarmStatistic ?? null;
  } else {
    console.warn(
      `Failed to load ${source} wake statistic`,
      statisticResult.reason,
    );
  }

  return snapshot;
}

function getPrimaryAlarm(alarms: AlarmType[]) {
  return alarms.find((alarm) => alarm.enabled) ?? alarms[0] ?? null;
}

function getMissionByAlarm(alarm: AlarmType | null) {
  const missionId = alarm?.selectedMissionIds?.[0];
  return getMissionByValue(missionId);
}

function getMissionByStatistic(statistic: AlarmStatistic | null) {
  return getMissionByValue(statistic?.mission);
}

function getMissionByValue(value?: string | null) {
  if (!value) return undefined;

  const missionBlueprint = getScreenBlueprint("5472080595203593339");
  const normalizedValue = normalizeMissionValue(value);

  return missionBlueprint?.missions?.find((item) => {
    return (
      normalizeMissionValue(item.id) === normalizedValue ||
      normalizeMissionValue(item.title) === normalizedValue
    );
  });
}

function renderMissionIcon(mission?: MissionItem, size = 22) {
  if (!mission) {
    return <AlarmClock size={size} color={ONBOARDING_THEME.missionAccent} />;
  }

  if (typeof mission.icon === "function") {
    const Icon = mission.icon;
    return <Icon size={size} color={ONBOARDING_THEME.missionAccent} />;
  }

  return (
    <Image
      source={mission.icon}
      style={{ width: size, height: size }}
      contentFit="contain"
    />
  );
}

function formatAlarmTime(alarm: AlarmType) {
  const hour12 = alarm.targetWakeTimeHours % 12 || 12;
  const minutes = alarm.targetWakeTimeMinutes.toString().padStart(2, "0");
  return `${hour12}:${minutes}`;
}

function getMeridiem(alarm: AlarmType) {
  return alarm.targetWakeTimeHours >= 12 ? "pm" : "am";
}

function getAlarmTriggerDate(alarm: AlarmType) {
  if (alarm.nextTriggerAtUtc) {
    const parsed = new Date(alarm.nextTriggerAtUtc);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  const activeDays = new Set(alarm.wakeDays);
  const now = new Date();
  const dayIndexByWakeDay = {
    SUNDAY: 0,
    MONDAY: 1,
    TUESDAY: 2,
    WEDNESDAY: 3,
    THURSDAY: 4,
    FRIDAY: 5,
    SATURDAY: 6,
  } as const;

  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = new Date(now);
    candidate.setDate(now.getDate() + offset);
    candidate.setHours(
      alarm.targetWakeTimeHours,
      alarm.targetWakeTimeMinutes,
      0,
      0,
    );

    const wakeDay = Object.entries(dayIndexByWakeDay).find(
      ([, index]) => index === candidate.getDay(),
    )?.[0];

    if (!wakeDay || !activeDays.has(wakeDay as AlarmType["wakeDays"][number]))
      continue;
    if (candidate.getTime() <= now.getTime()) continue;

    return candidate;
  }

  return null;
}

function getAlarmDayLabel(date: Date) {
  const now = new Date();
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const target = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return t("homeToday");
  if (diffDays === 1) return t("homeTomorrow");

  return date.toLocaleDateString("en-US", { weekday: "long" });
}

function formatCountdown(diffMs: number) {
  if (diffMs <= 0) return "0m";

  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}

function formatWakeTime(wakeTimeMinutes: number) {
  const normalizedMinutes = Math.max(0, wakeTimeMinutes);
  const hours = Math.floor(normalizedMinutes / 60) % 24;
  const minutes = normalizedMinutes % 60;
  const hour12 = hours % 12 || 12;
  const meridiem = hours >= 12 ? "pm" : "am";

  return `${hour12}:${minutes.toString().padStart(2, "0")} ${meridiem}`;
}

function formatResponseSeconds(responseSeconds: number) {
  const totalSeconds = Math.max(0, Math.round(responseSeconds));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, "0")}m`;
  }

  if (minutes > 0) {
    return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
  }

  return `${seconds}s`;
}

function getCurrentTimezone(alarm: AlarmType | null) {
  return (
    alarm?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC"
  );
}

function normalizeMissionValue(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-");
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
  },
  topWash: {
    position: "absolute",
    top: -54,
    right: -18,
    width: 196,
    height: 318,
    borderTopLeftRadius: 140,
    borderBottomLeftRadius: 110,
    backgroundColor: ONBOARDING_THEME.appWashTop,
    opacity: 0.7,
  },
  footerGlow: {
    position: "absolute",
    left: -48,
    right: -48,
    bottom: -72,
    height: 160,
    borderTopLeftRadius: 160,
    borderTopRightRadius: 160,
    backgroundColor: ONBOARDING_THEME.appWashBottom,
    opacity: 0.44,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 8,
    gap: 12,
  },
  headerRow: {
    paddingTop: 10,
    alignItems: "center",
    flexDirection: "row",
    gap: 6
  },
  headerTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "700",
  },
  headerIcon: {
    width: 50,
    height: 50,
  },
  weekStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 4,
    marginTop: 2,
    marginBottom: 6,
  },
  weekDayColumn: {
    alignItems: "center",
    gap: 12,
  },
  weekDayLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 12,
    lineHeight: 15,
    fontWeight: "600",
  },
  weekDayLabelActive: {
    color: ONBOARDING_THEME.text,
    fontWeight: "700",
  },
  weekOrb: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(241,232,219,0.92)",
    backgroundColor: "rgba(255,255,255,0.66)",
    shadowColor: "rgba(17,17,17,0.03)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 1,
  },
  weekOrbActive: {
    alignItems: "center",
    justifyContent: "center",
    borderColor: "rgba(255,241,210,0.98)",
    backgroundColor: "rgba(255,248,234,0.88)",
    shadowColor: "rgba(255,190,78,0.18)",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 1,
    shadowRadius: 14,
    elevation: 3,
  },
  weekOrbCore: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#F8C96A",
  },
  recommendationPressable: {
    marginTop: 0,
  },
  recommendationCard: {
    overflow: "hidden",
    borderRadius: 28,
    flexDirection: "row",
    alignItems: "center",
    minHeight: 70,
    paddingVertical: 9,
    paddingHorizontal: 13,
    gap: 10,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: "rgba(241,232,219,0.98)",
    shadowColor: "rgba(255,194,103,0.06)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 14,
    elevation: 3,
  },
  recommendationCardPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.94,
  },
  cardBackgroundImage: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.68,
  },
  cardBackgroundVeil: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.34)",
  },
  recommendationIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.84)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.7)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "rgba(255,188,89,0.08)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 2,
  },
  recommendationCopy: {
    flex: 1,
    gap: 2,
  },
  recommendationTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "600",
  },
  recommendationSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
  },
  recommendationActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  dismissButton: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    alignItems: "center",
    justifyContent: "center",
  },
  dismissButtonPressed: {
    backgroundColor: ONBOARDING_THEME.surfaceStrong,
    transform: [{ scale: 0.94 }],
  },
  section: {
    gap: 10,
  },
  nextWakeSection: {
    marginTop: 16,
  },
  todayWakeupSection: {
    marginTop: 12,
  },
  sectionTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 28,
    fontWeight: "700",
  },
  wakeCard: {
    overflow: "hidden",
    minHeight: 132,
    borderRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: "rgba(241,232,219,0.98)",
    shadowColor: "rgba(255,192,101,0.06)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 3,
  },
  wakeCardPressed: {
    transform: [{ scale: 0.992 }],
    opacity: 0.96,
  },
  wakeCardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  wakeCopy: {
    flex: 1,
    gap: 2,
  },
  wakeDayLabel: {
    color: ONBOARDING_THEME.accent,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "600",
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  timeValue: {
    color: ONBOARDING_THEME.text,
    fontSize: 44,
    lineHeight: 46,
    fontWeight: "700",
  },
  timeMeridiem: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 16,
    lineHeight: 19,
    fontWeight: "500",
    paddingBottom: 5,
  },
  togglePressable: {
    padding: 6,
    marginRight: -6,
  },
  toggleTrack: {
    width: 64,
    height: 34,
    borderRadius: 17,
    paddingHorizontal: 2,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  toggleKnob: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: ONBOARDING_THEME.surface,
    shadowColor: "rgba(15,23,42,0.18)",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 4,
  },
  wakeMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  wakeMetaText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "600",
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  emptyTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "800",
    textAlign: "center",
  },
  emptySubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  quickGrid: {
    flexDirection: "row",
    gap: 12,
  },
  quickCard: {
    flex: 1,
    overflow: "hidden",
    minHeight: 96,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: "rgba(241,232,219,0.98)",
    shadowColor: "rgba(255,192,101,0.06)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 14,
    elevation: 3,
  },
  quickCardPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.94,
  },
  quickCardContent: {
    flex: 1,
    padding: 12,
  },
  quickValue: {
    color: ONBOARDING_THEME.text,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "700",
    maxWidth: "80%",
  },
  quickLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    marginTop: 3,
  },
  quickBadge: {
    position: "absolute",
    right: 12,
    bottom: 10,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.74)",
  },
  quickBadgeMint: {
    backgroundColor: "rgba(220,247,239,0.92)",
  },
  quickBadgePlain: {
    backgroundColor: "transparent",
    borderColor: "transparent",
  },
  quickBadgeNeutral: {
    backgroundColor: ONBOARDING_THEME.soundAccentSoft,
  },
  receiptCard: {
    minHeight: 176,
    overflow: "hidden",
    borderRadius: 30,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: "rgba(241,232,219,0.98)",
    shadowColor: "rgba(255,192,101,0.06)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 14,
    elevation: 3,
  },
  receiptImage: {
    width: "100%",
    height: 176,
  },
  receiptPlaceholder: {
    minHeight: 176,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: "rgba(255,252,247,0.94)",
  },
  receiptPlaceholderText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 17,
    textAlign: "center",
    fontWeight: "500",
  },
  receiptOverlay: {
    position: "absolute",
    left: 10,
    right: 10,
    bottom: 10,
    minHeight: 58,
    overflow: "hidden",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    backgroundColor: "rgba(255,255,255,0.58)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: "center",
  },
  receiptStatRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  receiptStatCopy: {
    flex: 1,
    gap: 3,
  },
  receiptStatLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600",
  },
  receiptStatTime: {
    color: ONBOARDING_THEME.text,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: "700",
  },
  receiptResponseText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
  },
  receiptMissionBadge: {
    width: 40,
    height: 40,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 0.5,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  receiptEmptyText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "600",
    textAlign: "center",
  },
  pickerOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: ONBOARDING_THEME.appOverlaySoft,
  },
  pickerSheet: {
    height: "78%",
    overflow: "hidden",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  soundPickerSheet: {
    height: "66%",
    overflow: "hidden",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    backgroundColor: ONBOARDING_THEME.background,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  pickerSafeArea: {
    flex: 1,
  },
  pickerHeader: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  pickerCloseButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.appShadowStrong,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 3,
  },
  pickerCloseButtonPressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.86,
  },
  pickerHeaderSpacer: {
    width: 54,
    height: 54,
  },
  pickerTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 23,
    lineHeight: 29,
    fontWeight: "700",
    textAlign: "center",
  },
  missionGrid: {
    paddingHorizontal: 24,
    paddingTop: 4,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  missionOptionCard: {
    width: "48.2%",
    minHeight: 176,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 16,
    backgroundColor: ONBOARDING_THEME.appCard,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  pickerOptionSelected: {
    borderColor: ONBOARDING_THEME.borderStrong,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
  },
  pickerOptionPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.9,
  },
  missionOptionIcon: {
    width: 66,
    height: 66,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  missionOptionTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  missionOptionSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 4,
  },
  pickerCheck: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.accentStrong,
  },
  soundOptionList: {
    paddingHorizontal: 24,
    paddingTop: 4,
    gap: 10,
  },
  soundOptionRow: {
    minHeight: 64,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  soundOptionIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.soundAccentSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  soundOptionText: {
    flex: 1,
    color: ONBOARDING_THEME.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "600",
  },
  soundPreviewButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.soundAccentSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  soundPreviewButtonActive: {
    backgroundColor: ONBOARDING_THEME.accentStrong,
    borderColor: ONBOARDING_THEME.accentStrong,
  },
  soundPreviewButtonPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.88,
  },
});
