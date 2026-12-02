import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/Text";
import { t } from "@/const/translations";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import {
  MissionId,
  MissionLaunchContext,
} from "@/src/missions/mission.types";

export function MissionShell({
  children,
  fillContent = false,
  footer,
  launchContext = { mode: "standalone" },
  missionId,
  subtitle,
  title,
}: {
  children: React.ReactNode;
  title: string;
  subtitle: string;
  missionId: MissionId;
  fillContent?: boolean;
  footer?: React.ReactNode;
  launchContext?: MissionLaunchContext;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <Image
        contentFit="cover"
        pointerEvents="none"
        source={require("@/assets/images/mission-default-background.png")}
        style={styles.backgroundImage}
      />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Image
            source={require("@/assets/images/header-icon.png")}
            style={styles.headerIcon}
            contentFit="cover"
            contentPosition="bottom right"
          />
          <Text style={styles.headerTitle}>{t("appName")}</Text>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            fillContent && styles.contentFill,
            {
              paddingBottom: footer
                ? 22
                : Math.max(insets.bottom + 28, 54),
            },
          ]}
        >
          <View style={styles.titleBlock}>
            <RoutineMissionProgress launchContext={launchContext} />
            <Text style={styles.title}>{title}</Text>
            {/* <Text style={styles.subtitle}>{subtitle}</Text> */}
          </View>

          <BlurView
            intensity={28}
            tint="light"
            style={[styles.body, fillContent && styles.bodyFill]}
          >
            {children}
          </BlurView>
        </ScrollView>
        {footer ? (
          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            {footer}
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

export function RoutineMissionProgress({
  dark = false,
  launchContext,
}: {
  dark?: boolean;
  launchContext: MissionLaunchContext;
}) {
  if (launchContext.mode !== "routine") return null;

  return (
    <Text style={[styles.missionEyebrow, dark && styles.missionEyebrowDark]}>
      {t("missionRoutineStepProgress", {
        current: String(launchContext.missionIndex + 1),
        total: String(launchContext.totalMissions),
      })}
    </Text>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
  },
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  headerIcon: {
    width: 57,
    height: 57,
    borderRadius: 18,
  },
  headerTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 36,
    lineHeight: 46,
    fontWeight: "800",
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 36,
    gap: 22,
  },
  contentFill: {
    flexGrow: 1,
  },
  titleBlock: {
    gap: 10,
  },
  missionEyebrow: {
    color: ONBOARDING_THEME.accentStrong,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "800",
  },
  missionEyebrowDark: {
    color: ONBOARDING_THEME.gradientStart,
    textAlign: "center",
    textShadowColor: ONBOARDING_THEME.appOverlay,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 5,
  },
  title: {
    color: ONBOARDING_THEME.text,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "700",
  },
  subtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "600",
  },
  body: {
    overflow: "hidden",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
  },
  bodyFill: {
    flexGrow: 1,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
  },
});
