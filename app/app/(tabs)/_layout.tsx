import { Tabs } from "expo-router";
import WaykTabBar from "@/components/navigation/WaykTabBar";
import { t } from "@/const/translations";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
      }}
      tabBar={(props) => <WaykTabBar {...props} />}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t("tabHome"),
        }}
      />
      <Tabs.Screen
        name="alarms"
        options={{
          title: t("tabAlarms"),
        }}
      />
      <Tabs.Screen
        name="insights"
        options={{
          title: t("tabInsights"),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t("tabSettings"),
        }}
      />
    </Tabs>
  );
}
