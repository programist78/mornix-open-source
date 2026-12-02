import { useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";
import AlarmStepScreen from "@/components/onboarding/AlarmStepScreen";
import {
  FIRST_ONBOARDING_STEP_ID,
  getStepById,
} from "@/const/onboarding/flow";
import { useOnboardingStore } from "@/store/useOnboardingStore";

export default function OnboardingIndexScreen() {
  const data = useOnboardingStore((state) => state.data);
  const isLoading = useOnboardingStore((state) => state.isLoading);
  const loadData = useOnboardingStore((state) => state.loadData);
  const startOnboarding = useOnboardingStore((state) => state.startOnboarding);
  const params = useLocalSearchParams<{ fresh?: string; step?: string }>();

  useEffect(() => {
    if (params.fresh === "1") return;
    loadData();
  }, [loadData, params.fresh]);

  useEffect(() => {
    if (params.fresh !== "1") return;

    const resetFreshOnboarding = async () => {
      await startOnboarding(params.step ?? FIRST_ONBOARDING_STEP_ID);
      router.replace("/onboarding");
    };

    resetFreshOnboarding();
  }, [params.fresh, params.step, startOnboarding]);

  useEffect(() => {
    if (params.fresh === "1") return;
    if (isLoading) return;


    const step = getStepById(data.currentStepId);
    if (step.routeName !== "/onboarding") {
      router.replace(step.routeName as any);
    }
  }, [
    data.completedStepIds.length,
    data.currentStepId,
    data.isOnboardingComplete,
    isLoading,
    params.fresh,
  ]);

  return <AlarmStepScreen />;
}
