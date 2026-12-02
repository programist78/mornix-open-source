import { BlurView } from "expo-blur";
import { useRouter } from "expo-router";
import {
  AlarmClock,
  EyeOff,
  Settings,
  SlidersHorizontal,
  ToggleLeft,
  Volume2,
  X,
} from "lucide-react-native";
import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/Text";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { t } from "@/const/translations";

type StepRow = {
  Icon: typeof Settings;
  text: string;
};

type RecommendationStep = {
  rows: StepRow[];
  subtitle?: string;
  title: string;
};

const SETTINGS_STEPS: RecommendationStep[] = [
  {
    title: t("recommendedSettingsStep1Title"),
    rows: [
      { Icon: Settings, text: t("recommendedSettingsStep1Action1") },
      { Icon: Volume2, text: t("recommendedSettingsStep1Action2") },
      { Icon: SlidersHorizontal, text: t("recommendedSettingsStep1Action3") },
    ],
  },
  {
    title: t("recommendedSettingsStep2Title"),
    subtitle: t("recommendedSettingsStep2Subtitle"),
    rows: [
      { Icon: Settings, text: t("recommendedSettingsStep2Action1") },
      { Icon: Volume2, text: t("recommendedSettingsStep2Action2") },
      { Icon: ToggleLeft, text: t("recommendedSettingsStep2Action3") },
    ],
  },
  {
    title: t("recommendedSettingsStep3Title"),
    subtitle: t("recommendedSettingsStep3Subtitle"),
    rows: [
      { Icon: Settings, text: t("recommendedSettingsStep3Action1") },
      { Icon: EyeOff, text: t("recommendedSettingsStep3Action2") },
      { Icon: EyeOff, text: t("recommendedSettingsStep3Action3") },
    ],
  },
];

export default function RecommendedSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <View style={styles.topWash} />
      <View style={styles.footerGlow} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 34, 56) },
          ]}
        >
          <Pressable
            hitSlop={10}
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.closeButton,
              pressed && styles.closeButtonPressed,
            ]}
          >
            <X size={22} color={ONBOARDING_THEME.textMuted} strokeWidth={2.1} />
          </Pressable>

          <View style={styles.hero}>
            <BlurView intensity={34} tint="light" style={styles.heroIconWrap}>
              <AlarmClock size={28} color={ONBOARDING_THEME.iconMuted} />
            </BlurView>
            <Text style={styles.title}>{t("recommendedSettingsTitle")}</Text>
            <Text style={styles.subtitle}>{t("recommendedSettingsSubtitle")}</Text>
          </View>

          <View style={styles.steps}>
            {SETTINGS_STEPS.map((step, index) => (
              <View key={step.title} style={styles.stepCard}>
                <View style={styles.stepHeader}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{index + 1}</Text>
                  </View>
                  <View style={styles.stepTitleWrap}>
                    <Text style={styles.stepTitle}>{step.title}</Text>
                    {step.subtitle ? (
                      <Text style={styles.stepSubtitle}>{step.subtitle}</Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.stepRows}>
                  {step.rows.map(({ Icon, text }) => (
                    <View key={text} style={styles.stepRow}>
                      <Icon
                        size={17}
                        color={ONBOARDING_THEME.textSoft}
                        strokeWidth={2}
                      />
                      <Text style={styles.stepRowText}>{text}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
  },
  topWash: {
    position: "absolute",
    top: -72,
    right: -44,
    width: 230,
    height: 360,
    borderTopLeftRadius: 160,
    borderBottomLeftRadius: 130,
    backgroundColor: ONBOARDING_THEME.appWashTop,
    opacity: 0.82,
  },
  footerGlow: {
    position: "absolute",
    left: -60,
    right: -60,
    bottom: -90,
    height: 190,
    borderTopLeftRadius: 180,
    borderTopRightRadius: 180,
    backgroundColor: ONBOARDING_THEME.appWashBottom,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 6,
    gap: 16,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: "rgba(255,192,101,0.08)",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 4,
  },
  closeButtonPressed: {
    transform: [{ scale: 0.96 }],
    backgroundColor: ONBOARDING_THEME.surfaceStrong,
  },
  hero: {
    alignItems: "center",
    gap: 9,
    paddingTop: 0,
    paddingHorizontal: 12,
  },
  heroIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 20,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,248,237,0.88)",
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  title: {
    color: ONBOARDING_THEME.text,
    fontSize: 27,
    lineHeight: 32,
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "500",
    textAlign: "center",
    maxWidth: 300,
  },
  steps: {
    gap: 12,
  },
  stepCard: {
    overflow: "hidden",
    borderRadius: 26,
    padding: 16,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    shadowColor: ONBOARDING_THEME.appShadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 18,
    elevation: 4,
  },
  stepHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  stepNumber: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  stepNumberText: {
    color: ONBOARDING_THEME.gradientMiddle,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "700",
  },
  stepTitleWrap: {
    flex: 1,
    paddingTop: 2,
  },
  stepTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "700",
  },
  stepSubtitle: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    marginTop: 1,
  },
  stepRows: {
    gap: 10,
    marginTop: 14,
    paddingLeft: 44,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stepRowText: {
    flex: 1,
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "500",
  },
});
