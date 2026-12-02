import { OnboardingOption } from "@/types/onboarding";
import { getScreenBlueprint } from "./screenBlueprints";

export const ONBOARDING_CONTENT: Record<
  string,
  {
    title: string;
    subtitle: string;
    options?: OnboardingOption[];
    continueLabel?: string;
  }
> = {
  loading: {
    title: "Warming up Mornix",
    subtitle: "Preparing a calmer alarm experience.",
  },
  "sign-up": {
    title: "Save your progress",
    subtitle: "Sign in to save your personalized plan and track your journey",
  },
};

export const getReferenceContent = (referenceId: string, _index: number) => {
  const blueprint = getScreenBlueprint(referenceId);

  if (!blueprint) {
    throw new Error(`Missing onboarding screen blueprint for reference ${referenceId}`);
  }

  return {
    title: blueprint.title,
    subtitle: blueprint.subtitle,
    options: (blueprint.options ?? []).map((label, optionIndex) => ({
      id: `${blueprint.id}-${optionIndex}`,
      label,
    })),
    continueLabel: blueprint.continueLabel,
  };
};
