import { Sentry } from "@/src/observability/sentry";
import { Stack, usePathname } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { LocaleProvider } from "@/contexts/LocaleContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { bootstrapMarketingAttribution } from "@/services/marketingAttribution";
import { AlarmRuntime } from "@/src/alarm/AlarmRuntime";
import { useUserStore } from "@/store/useUserStore";
import { AnalyticsRuntime } from "@/src/analytics/AnalyticsRuntime";

function RootLayout() {
  const pathname = usePathname();
  const [startupAlarmRoute, setStartupAlarmRoute] = useState<
    "checking" | "alarm" | "regular"
  >("checking");
  const handleAlarmStartupResolved = useCallback((didOpenAlarm: boolean) => {
    setStartupAlarmRoute(didOpenAlarm ? "alarm" : "regular");
  }, []);

  useEffect(() => {
    if (startupAlarmRoute === "alarm" && pathname === "/alarm-ringing") {
      setStartupAlarmRoute("regular");
    }
  }, [pathname, startupAlarmRoute]);

  const isWaitingForAlarmRoute =
    startupAlarmRoute === "checking" ||
    (startupAlarmRoute === "alarm" && pathname !== "/alarm-ringing");

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <LocaleProvider>
        <ThemeProvider>
          <View style={styles.root}>
            <AnalyticsRuntime />
            <AlarmRuntime onStartupResolved={handleAlarmStartupResolved} />
            <MarketingSdkHandler />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="get-started" />
              <Stack.Screen name="sign-in" />
              <Stack.Screen name="alarm-ringing" options={{ animation: "none" }} />
              <Stack.Screen name="onboarding" options={{ animation: "fade" }} />
              <Stack.Screen name="(tabs)" />
            </Stack>
            {isWaitingForAlarmRoute ? (
              <View pointerEvents="auto" style={styles.startupGate} />
            ) : null}
          </View>
        </ThemeProvider>
      </LocaleProvider>
    </GestureHandlerRootView>
  );
}

function MarketingSdkHandler() {
  const userId = useUserStore((state) => state.user?.id);

  useEffect(() => {
    bootstrapMarketingAttribution(userId ?? null).catch((error) => {
      console.warn("[MarketingAttribution] Startup failed:", error);
    });
  }, [userId]);

  return null;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
  },
  startupGate: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
  },
});

export default Sentry.wrap(RootLayout);
