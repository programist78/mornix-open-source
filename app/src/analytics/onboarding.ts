import {
  getStepById,
  getStepIndex,
  ONBOARDING_STEPS,
} from "@/const/onboarding/flow";
import { getScreenBlueprint } from "@/const/onboarding/screenBlueprints";
import type { AnalyticsProperties } from "./events";

export function getOnboardingStepProperties(
  stepId: string
): AnalyticsProperties {
  const step = getStepById(stepId);
  const blueprint = step.referenceId
    ? getScreenBlueprint(step.referenceId)
    : undefined;
  const stepIndex = getStepIndex(step.id);

  return {
    onboarding_step_id: step.id,
    onboarding_step_key: blueprint?.id ?? step.referenceId ?? step.id,
    onboarding_step_layout: blueprint?.layout ?? step.visualRole,
    onboarding_step_role: step.role,
    onboarding_step_index: stepIndex,
    onboarding_step_number: stepIndex + 1,
    onboarding_step_count: ONBOARDING_STEPS.length,
    onboarding_progress: Number(
      ((stepIndex + 1) / Math.max(1, ONBOARDING_STEPS.length)).toFixed(4)
    ),
  };
}
