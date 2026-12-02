import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { BlurView } from "expo-blur";
import { AlarmClock, BarChart3, Home, Settings } from "lucide-react-native";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/Text";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { t } from "@/const/translations";

export default function WaykTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const focusedRoute = state.routes[state.index];
  const focusedNestedRoute = getFocusedNestedRouteName(focusedRoute);

  if (focusedNestedRoute === "recommended-settings") {
    return null;
  }

  const tabConfig = {
    home: {
      label: t("tabHome"),
      Icon: Home,
    },
    alarms: {
      label: t("tabAlarms"),
      Icon: AlarmClock,
    },
    insights: {
      label: t("tabInsights"),
      Icon: BarChart3,
    },
    settings: {
      label: t("tabSettings"),
      Icon: Settings,
    },
  } as const;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <BlurView intensity={42} tint="light" style={styles.shell}>
          <View style={styles.inner}>
            {state.routes.map((route, index) => {
              const tab = tabConfig[route.name as keyof typeof tabConfig];

              if (!tab) {
                return null;
              }

              const focused = state.index === index;
              const { Icon, label } = tab;

              return (
                <Pressable
                  key={route.key}
                  onPress={() => navigation.navigate(route.name)}
                  style={[styles.tab, focused && styles.tabActive]}
                >
                  <Icon
                    size={22}
                    color={focused ? ONBOARDING_THEME.accentStrong : ONBOARDING_THEME.iconMuted}
                    strokeWidth={2.25}
                  />
                  <Text style={[styles.label, focused && styles.labelActive]}>{label}</Text>
                  {focused ? <View style={styles.activeDot} /> : null}
                </Pressable>
              );
            })}
          </View>
        </BlurView>
      </View>
    </View>
  );
}

function getFocusedNestedRouteName(route: BottomTabBarProps["state"]["routes"][number]) {
  const nestedState = route.state;

  if (!nestedState || !("routes" in nestedState)) {
    return route.name;
  }

  const nestedIndex = nestedState.index ?? 0;
  return nestedState.routes[nestedIndex]?.name ?? route.name;
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 0,
  },
  shell: {
    borderRadius: 34,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    shadowColor: ONBOARDING_THEME.appShadowStrong,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 8,
  },
  inner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 7,
    gap: 6,
  },
  tab: {
    flex: 1,
    minHeight: 60,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingBottom: 6,
  },
  tabActive: {
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: "rgba(255,188,89,0.18)",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
  },
  label: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 9,
    lineHeight: 12,
    fontWeight: "600",
  },
  labelActive: {
    color: ONBOARDING_THEME.accentStrong,
    fontWeight: "700",
  },
  activeDot: {
    position: "absolute",
    bottom: 3,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.accentStrong,
  },
});
