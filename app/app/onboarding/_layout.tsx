import { Stack } from "expo-router";

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="state-group-one" />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="continuous-group" />
      <Stack.Screen name="state-group-final" options={{ gestureEnabled: false }} />
      <Stack.Screen name="one-time-offer" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
