import {
  Clock3,
  Gauge,
  Music2,
  Sunrise,
  Target,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AlarmInsights,
  getAlarmInsightsQuery,
} from "@/api/getAlarmInsights";
import Text from "@/components/Text";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { getScreenBlueprint } from "@/const/onboarding/screenBlueprints";
import { t } from "@/const/translations";

const CONSISTENCY_SEGMENTS = [
  { label: t("insightsVariable"), color: "rgba(239,68,68,0.78)", width: "30%" },
  { label: t("insightsImproving"), color: "rgba(255,138,61,0.86)", width: "20%" },
  { label: t("insightsRegular"), color: "rgba(56,189,248,0.82)", width: "20%" },
  { label: t("insightsConsistent"), color: "rgba(20,184,166,0.86)", width: "30%" },
] as const;

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const [insights, setInsights] = useState<AlarmInsights | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const loadInsights = async () => {
      try {
        const response = await getAlarmInsightsQuery();
        if (!isMounted) return;

        setInsights(response.data?.getAlarmInsights ?? null);
      } catch (error) {
        console.warn("Failed to load alarm insights", error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadInsights().catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const metrics = useMemo(
    () => [
      {
        id: "avgWakeTime",
        label: t("insightsAvgWakeTime"),
        value: formatWakeTime(insights?.avgWakeTimeMinutes),
        Icon: Sunrise,
      },
      {
        id: "avgResponse",
        label: t("insightsAvgResponse"),
        value: formatResponseTime(insights?.avgResponseSeconds),
        Icon: Clock3,
      },
      {
        id: "favoriteMission",
        label: t("insightsFavoriteMission"),
        value: formatMission(insights?.favoriteMission),
        Icon: Target,
      },
      {
        id: "favoriteSound",
        label: t("insightsFavoriteSound"),
        value: formatSound(insights?.favoringSound),
        Icon: Music2,
      },
    ],
    [insights]
  );
  const consistencyScore = getConsistencyScore(insights?.consistencyScore);
  const hasConsistency = typeof insights?.consistencyScore === "number";
  const scoreLabel = hasConsistency
    ? t("insightsScoreLabel", { score: Math.round(consistencyScore).toString() })
    : t("insightsNeedWakeups");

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
          <Text style={styles.headerTitle}>{t("insightsTitle")}</Text>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t("insightsStatsSection")}</Text>
            <View style={styles.metricsCard}>
              {loading ? (
                <View style={styles.loadingState}>
                  <ActivityIndicator color={ONBOARDING_THEME.iconMuted} />
                  <Text style={styles.loadingText}>{t("insightsLoading")}</Text>
                </View>
              ) : (
                metrics.map(({ id, label, value, Icon }, index) => (
                  <View
                    key={id}
                    style={[
                      styles.metricCell,
                      index % 2 === 0 && styles.metricCellLeft,
                      index < 2 && styles.metricCellTop,
                    ]}
                  >
                    <View style={styles.metricHeader}>
                      <Icon size={17} color={ONBOARDING_THEME.textSoft} />
                      <Text style={styles.metricLabel}>{label}</Text>
                    </View>
                    <Text style={styles.metricValue}>{value}</Text>
                  </View>
                ))
              )}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{t("insightsSleepSection")}</Text>
            <View style={styles.consistencyCard}>
              <View style={styles.consistencyHeader}>
                <View>
                  <Text style={styles.cardTitle}>{t("insightsConsistency")}</Text>
                  <Text style={styles.cardSubtitle}>
                    {insights ? scoreLabel : t("insightsNoData")}
                  </Text>
                </View>
                <View style={styles.scoreBadge}>
                  <Gauge size={19} color={ONBOARDING_THEME.iconMuted} />
                </View>
              </View>

              <View style={styles.consistencyScale}>
                <View style={styles.consistencySegments}>
                  {CONSISTENCY_SEGMENTS.map((segment) => (
                    <View
                      key={segment.label}
                      style={[
                        styles.consistencySegment,
                        {
                          backgroundColor: segment.color,
                          width: segment.width,
                        },
                      ]}
                    />
                  ))}
                </View>
                {hasConsistency ? (
                  <View
                    style={[
                      styles.scoreMarker,
                      { left: `${consistencyScore}%` },
                    ]}
                  />
                ) : null}
              </View>

              <View style={styles.scaleLabels}>
                <Text style={styles.scaleLabel}>0</Text>
                <Text style={styles.scaleLabel}>30</Text>
                <Text style={styles.scaleLabel}>50</Text>
                <Text style={styles.scaleLabel}>70</Text>
                <Text style={styles.scaleLabel}>100</Text>
              </View>

              <View style={styles.legendRow}>
                {CONSISTENCY_SEGMENTS.map((segment) => (
                  <View key={segment.label} style={styles.legendItem}>
                    <View
                      style={[
                        styles.legendDot,
                        { backgroundColor: segment.color },
                      ]}
                    />
                    <Text style={styles.legendText}>{segment.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function formatWakeTime(minutes?: number | null) {
  if (typeof minutes !== "number") return "--";

  const normalizedMinutes = Math.max(0, Math.round(minutes));
  const hours = Math.floor(normalizedMinutes / 60) % 24;
  const minutePart = normalizedMinutes % 60;
  const hour12 = hours % 12 || 12;
  const meridiem = hours >= 12 ? "pm" : "am";

  return `${hour12}:${minutePart.toString().padStart(2, "0")} ${meridiem}`;
}

function formatResponseTime(seconds?: number | null) {
  if (typeof seconds !== "number") return "--";

  const normalizedSeconds = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(normalizedSeconds / 60);
  const remainingSeconds = normalizedSeconds % 60;

  if (minutes === 0) return `${remainingSeconds}s`;
  if (remainingSeconds === 0) return `${minutes}m`;

  return `${minutes}m ${remainingSeconds}s`;
}

function formatMission(value?: string | null) {
  if (!value) return "--";

  const missionBlueprint = getScreenBlueprint("5472080595203593339");
  const normalizedValue = normalizeMissionValue(value);
  const mission = missionBlueprint?.missions?.find((item) => {
    return (
      normalizeMissionValue(item.id) === normalizedValue ||
      normalizeMissionValue(item.title) === normalizedValue
    );
  });

  return mission?.title ?? value;
}

function formatSound(sound?: string | null) {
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
      return sound ?? "--";
  }
}

function getConsistencyScore(score?: number | null) {
  if (typeof score !== "number" || Number.isNaN(score)) return 0;

  return Math.min(100, Math.max(0, score));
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
    paddingTop: 20,
    gap: 24,
  },
  headerTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "700",
    // marginTop: 6,
  },
  section: {
    gap: 14,
  },
  sectionLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "700",
    letterSpacing: 4.5,
    textTransform: "uppercase",
  },
  metricsCard: {
    minHeight: 210,
    overflow: "hidden",
    borderRadius: 30,
    flexDirection: "row",
    flexWrap: "wrap",
    backgroundColor: ONBOARDING_THEME.appCard,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    shadowColor: ONBOARDING_THEME.appShadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 3,
  },
  loadingState: {
    flex: 1,
    minHeight: 210,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
  },
  metricCell: {
    width: "50%",
    minHeight: 105,
    paddingHorizontal: 20,
    paddingVertical: 18,
    justifyContent: "space-between",
    gap: 16,
  },
  metricCellLeft: {
    borderRightWidth: 1,
    borderRightColor: ONBOARDING_THEME.appDivider,
  },
  metricCellTop: {
    borderBottomWidth: 1,
    borderBottomColor: ONBOARDING_THEME.appDivider,
  },
  metricHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  metricLabel: {
    flex: 1,
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "600",
  },
  metricValue: {
    color: ONBOARDING_THEME.text,
    fontSize: 21,
    lineHeight: 25,
    fontWeight: "700",
  },
  consistencyCard: {
    overflow: "hidden",
    borderRadius: 30,
    padding: 20,
    backgroundColor: ONBOARDING_THEME.appCard,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    shadowColor: ONBOARDING_THEME.appShadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 3,
  },
  consistencyHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
  },
  cardTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: "700",
  },
  cardSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    marginTop: 6,
  },
  scoreBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,248,237,0.92)",
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  consistencyScale: {
    marginTop: 34,
    height: 18,
    justifyContent: "center",
  },
  consistencySegments: {
    height: 12,
    borderRadius: 8,
    overflow: "hidden",
    flexDirection: "row",
    backgroundColor: ONBOARDING_THEME.neutralTint,
  },
  consistencySegment: {
    height: "100%",
    borderRightWidth: 1,
    borderRightColor: "rgba(255,255,255,0.86)",
  },
  scoreMarker: {
    position: "absolute",
    top: -2,
    width: 4,
    height: 22,
    marginLeft: -2,
    borderRadius: 2,
    backgroundColor: ONBOARDING_THEME.surface,
    borderWidth: 1,
    borderColor: "rgba(17,17,17,0.08)",
    shadowColor: "rgba(17,17,17,0.14)",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 6,
  },
  scaleLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  scaleLabel: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 18,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
  },
});
