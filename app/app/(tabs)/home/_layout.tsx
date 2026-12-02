import { Stack } from "expo-router";
import React from "react";
import { t } from "@/const/translations";

export default function HomeLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerBackTitle: t("back"),
        animation: "slide_from_right",
        gestureEnabled: true,
        gestureDirection: "horizontal",
        fullScreenGestureEnabled: true,
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen
        name="recommended-settings"
        options={{
          animation: "slide_from_bottom",
          presentation: "formSheet",
          gestureDirection: "vertical",
        }}
      />
    </Stack>
  );
}
