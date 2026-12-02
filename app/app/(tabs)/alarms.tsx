import { Image } from "expo-image";
import {
  AlarmClock,
  CalendarDays,
  Clock3,
  Music2,
  Plus,
} from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Alert,
  Easing,
  GestureResponderEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { changeAlarmMutation } from "@/api/changeAlarm";
import { AlarmType, getAlarmsQuery } from "@/api/getAlarms";
import AlarmEditModal from "@/components/alarms/AlarmEditModal";
import Text from "@/components/Text";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import {
  getScreenBlueprint,
  MissionItem,
} from "@/const/onboarding/screenBlueprints";
import { t } from "@/const/translations";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

const WEEK_DAYS = [
  { letter: "S", value: "SUNDAY" },
  { letter: "M", value: "MONDAY" },
  { letter: "T", value: "TUESDAY" },
  { letter: "W", value: "WEDNESDAY" },
  { letter: "T", value: "THURSDAY" },
  { letter: "F", value: "FRIDAY" },
  { letter: "S", value: "SATURDAY" },
] as const;

export default function AlarmsScreen() {
  const insets = useSafeAreaInsets();
  const [alarms, setAlarms] = useState<AlarmType[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAlarm, setSelectedAlarm] = useState<AlarmType | null>(null);
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadAlarms = async () => {
      try {
        const response = await getAlarmsQuery();
        if (!isMounted) return;

        setAlarms(response.data?.getAlarms ?? []);
      } catch (error) {
        console.warn("Failed to load alarms", error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadAlarms().catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const openAddAlarm = () => {
    setIsCreateModalVisible(true);
  };

  const handleSavedAlarm = (savedAlarm: AlarmType) => {
    setAlarms((current) => {
      const hasAlarm = current.some((alarm) => alarm.id === savedAlarm.id);

      if (hasAlarm) {
        return current.map((alarm) =>
          alarm.id === savedAlarm.id ? savedAlarm : alarm
        );
      }

      return [savedAlarm, ...current];
    });
    setSelectedAlarm(null);
    setIsCreateModalVisible(false);
  };

  const handleDeletedAlarm = (alarmId: string) => {
    setAlarms((current) => current.filter((alarm) => alarm.id !== alarmId));
    setSelectedAlarm(null);
  };

  const handleToggleAlarm = async (alarm: AlarmType, nextEnabled: boolean) => {
    const previousAlarms = alarms;

    setAlarms((current) =>
      current.map((item) =>
        item.id === alarm.id ? { ...item, enabled: nextEnabled } : item
      )
    );

    try {
      const savedAlarm = (
        await changeAlarmMutation({
          input: {
            id: alarm.id,
            enabled: nextEnabled,
          },
        })
      ).data?.changeAlarm;

      if (!savedAlarm) {
        throw new Error("Alarm update returned no alarm");
      }

      setAlarms((current) =>
        current.map((item) => (item.id === savedAlarm.id ? savedAlarm : item))
      );
      analytics.capture(ANALYTICS_EVENTS.alarmToggled, {
        alarm_source: "alarms_list",
        enabled: savedAlarm.enabled,
        alarm_type: savedAlarm.type,
        mission_type: savedAlarm.selectedMissionIds?.[0],
      });
    } catch (error) {
      console.warn("Failed to toggle alarm", error);
      setAlarms(previousAlarms);
      Alert.alert(t("alarmsToggleFailedTitle"), t("alarmsToggleFailedMessage"));
    }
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
            { paddingBottom: Math.max(insets.bottom + 156, 182) },
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>{t("alarmsTitle")}</Text>
          </View>

          {loading ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
              <Text style={styles.loadingText}>{t("homeAlarmLoading")}</Text>
            </View>
          ) : alarms.length > 0 ? (
            <View style={styles.alarmList}>
              {alarms.map((alarm) => (
                <AlarmCard
                  key={alarm.id}
                  alarm={alarm}
                  onPress={() => setSelectedAlarm(alarm)}
                  onToggleEnabled={(nextEnabled) =>
                    handleToggleAlarm(alarm, nextEnabled)
                  }
                />
              ))}
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <AlarmClock size={32} color={ONBOARDING_THEME.accentStrong} />
              </View>
              <Text style={styles.emptyTitle}>{t("alarmsNoAlarmsTitle")}</Text>
              <Text style={styles.emptySubtitle}>
                {t("alarmsNoAlarmsSubtitle")}
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>

      <Pressable
        accessibilityLabel={t("alarmsAddAlarm")}
        onPress={openAddAlarm}
        style={({ pressed }) => [
          styles.floatingAddButton,
          { bottom: Math.max(insets.bottom + 96, 118) },
          pressed && styles.floatingAddButtonPressed,
        ]}
      >
        <Plus size={30} color={ONBOARDING_THEME.surface} strokeWidth={2.25} />
      </Pressable>

      <AlarmEditModal
        alarm={selectedAlarm}
        mode="edit"
        visible={Boolean(selectedAlarm)}
        onClose={() => setSelectedAlarm(null)}
        onDeleted={handleDeletedAlarm}
        onSaved={handleSavedAlarm}
      />
      <AlarmEditModal
        alarm={null}
        mode="create"
        visible={isCreateModalVisible}
        onClose={() => setIsCreateModalVisible(false)}
        onSaved={handleSavedAlarm}
      />
    </View>
  );
}

function AlarmCard({
  alarm,
  onPress,
  onToggleEnabled,
}: {
  alarm: AlarmType;
  onPress: () => void;
  onToggleEnabled: (nextEnabled: boolean) => void;
}) {
  const enabled = alarm.enabled;
  const toggleProgress = useRef(new Animated.Value(alarm.enabled ? 1 : 0)).current;
  const mission = getMissionByAlarm(alarm);
  const triggerDate = enabled ? getAlarmTriggerDate(alarm) : null;
  const countdownLabel = triggerDate
    ? formatCountdown(triggerDate.getTime() - Date.now())
    : null;

  useEffect(() => {
    Animated.timing(toggleProgress, {
      toValue: enabled ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [enabled, toggleProgress]);

  const toggleTrackColor = toggleProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ["rgba(156,163,175,0.24)", "rgba(34,197,94,0.92)"],
  });
  const toggleKnobTranslate = toggleProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 28],
  });
  const toggleAlarm = (event: GestureResponderEvent) => {
    event.stopPropagation();
    onToggleEnabled(!alarm.enabled);
  };

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.alarmCard,
        pressed && styles.alarmCardPressed,
      ]}
    >
      <Pressable onPress={toggleAlarm} style={styles.togglePressable}>
        <Animated.View
          style={[styles.toggleTrack, { backgroundColor: toggleTrackColor }]}
        >
          <Animated.View
            style={[
              styles.toggleKnob,
              { transform: [{ translateX: toggleKnobTranslate }] },
            ]}
          />
        </Animated.View>
      </Pressable>

      <View style={styles.alarmTimeRow}>
        <Text style={styles.alarmTime}>{formatAlarmTime(alarm)}</Text>
        <Text style={styles.alarmMeridiem}>{getMeridiem(alarm)}</Text>
      </View>

      <View style={styles.alarmDetails}>
        <View style={styles.alarmDetailPill}>
          {renderMissionIcon(mission, 20)}
          <Text style={styles.alarmDetailText}>
            {mission?.title ?? t("homeNotSet")}
          </Text>
        </View>
        <View style={styles.alarmDetailPill}>
          <Music2 size={16} color={ONBOARDING_THEME.iconMuted} />
          <Text style={styles.alarmDetailText}>{getSoundLabel(alarm.sound)}</Text>
        </View>
      </View>

      <View style={styles.alarmFooter}>
        <View style={styles.alarmMeta}>
          <CalendarDays size={16} color={ONBOARDING_THEME.textSoft} />
          <Text style={styles.alarmMetaText}>{formatWakeDays(alarm)}</Text>
        </View>
        <View style={styles.alarmMeta}>
          <Clock3 size={16} color={ONBOARDING_THEME.textSoft} />
          <Text style={styles.alarmMetaText}>
            {countdownLabel
              ? t("alarmsRingIn", { time: countdownLabel })
              : getAlarmTypeLabel(alarm)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function getMissionByAlarm(alarm: AlarmType) {
  const missionId = alarm.selectedMissionIds?.[0];
  return getMissionByValue(missionId);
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

function renderMissionIcon(mission?: MissionItem, size = 20) {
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

function getSoundLabel(sound: AlarmType["sound"]) {
  switch (sound) {
    case "CLASSIC":
      return t("homeSoundClassic");
    case "SOFT_MORNING":
      return t("homeSoundSoftMorning");
    case "HAPPY_WAKE":
      return t("homeSoundHappyWake");
    case "GET_UP":
      return t("homeSoundGetUp");
    case "EMERGENCY_SIREN":
      return t("homeSoundEmergencySiren");
    case "MISSION_START":
      return t("homeSoundMissionStart");
    default:
      return t("homeNotSet");
  }
}

function getAlarmTypeLabel(alarm: AlarmType) {
  return alarm.type === "ONE_TIME" ? t("alarmsOneTime") : t("alarmsScheduled");
}

function formatWakeDays(alarm: AlarmType) {
  const days = alarm.wakeDays;

  if (!days.length) return t("alarmsNoDays");
  if (days.length === 7) return t("alarmsEveryDay");

  const weekdays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];
  const weekends = ["SATURDAY", "SUNDAY"];

  if (weekdays.every((day) => days.includes(day as AlarmType["wakeDays"][number]))) {
    return t("alarmsWeekdays");
  }

  if (
    days.length === 2 &&
    weekends.every((day) => days.includes(day as AlarmType["wakeDays"][number]))
  ) {
    return t("alarmsWeekends");
  }

  return WEEK_DAYS.filter((day) => days.includes(day.value))
    .map((day) => day.letter)
    .join(" ");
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
    candidate.setHours(alarm.targetWakeTimeHours, alarm.targetWakeTimeMinutes, 0, 0);

    const wakeDay = Object.entries(dayIndexByWakeDay).find(
      ([, index]) => index === candidate.getDay()
    )?.[0];

    if (!wakeDay || !activeDays.has(wakeDay as AlarmType["wakeDays"][number])) continue;
    if (candidate.getTime() <= now.getTime()) continue;

    return candidate;
  }

  return null;
}

function formatCountdown(diffMs: number) {
  if (diffMs <= 0) return "0m";

  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}

function normalizeMissionValue(value: string) {
  return value.trim().toLowerCase().replace(/[\s_]+/g, "-");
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
    gap: 16,
  },
  headerRow: {
    marginTop: 10,
    marginBottom: 2,
  },
  headerTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "700",
  },
  loadingCard: {
    minHeight: 148,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: ONBOARDING_THEME.appCard,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  loadingText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
  },
  alarmList: {
    gap: 12,
  },
  alarmCard: {
    overflow: "hidden",
    borderRadius: 28,
    paddingHorizontal: 18,
    paddingVertical: 16,
    backgroundColor: ONBOARDING_THEME.appCard,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    shadowColor: ONBOARDING_THEME.appShadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 3,
  },
  alarmCardPressed: {
    transform: [{ scale: 0.992 }],
    opacity: 0.96,
  },
  togglePressable: {
    position: "absolute",
    top: 14,
    right: 14,
    zIndex: 2,
    padding: 4,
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
  alarmTimeRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    marginTop: 0,
    paddingRight: 88,
  },
  alarmTime: {
    color: ONBOARDING_THEME.text,
    fontSize: 46,
    lineHeight: 50,
    fontWeight: "600",
    letterSpacing: -1.1,
  },
  alarmMeridiem: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "600",
    paddingBottom: 6,
  },
  alarmDetails: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  alarmDetailPill: {
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 16,
    paddingHorizontal: 10,
    backgroundColor: "rgba(255,248,237,0.78)",
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  alarmDetailText: {
    color: ONBOARDING_THEME.text,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
  },
  alarmFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 14,
  },
  alarmMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  alarmMetaText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
  },
  emptyCard: {
    minHeight: 188,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: ONBOARDING_THEME.appCard,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    shadowColor: ONBOARDING_THEME.appShadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 3,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,248,237,0.96)",
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    marginBottom: 14,
  },
  emptyTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "700",
    textAlign: "center",
  },
  emptySubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 6,
  },
  floatingAddButton: {
    position: "absolute",
    right: 24,
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.accentStrong,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.68)",
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 10,
  },
  floatingAddButtonPressed: {
    transform: [{ scale: 0.94 }],
    backgroundColor: ONBOARDING_THEME.accent,
  },
});
