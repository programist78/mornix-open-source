import { OnboardingStep } from "@/types/onboarding";
import { getReferenceContent, ONBOARDING_CONTENT } from "./content";
import { SCREEN_BLUEPRINTS, getScreenBlueprint } from "./screenBlueprints";

export const FIRST_ONBOARDING_STEP_ID = "step-5472080595203593321";
export const TRIAL_PHOTO_STEP_ID = "step-5472080595203593355";
export const REFERRAL_STEP_ID = "referral-code";
export const SIGN_UP_STEP_ID = "sign-up";
export const COMPLETION_STEP_ID = "onboarding-complete";

const getOrderedOnboardingReferenceIds = () => {
  const sortedReferenceIds = Object.keys(SCREEN_BLUEPRINTS)
    .filter((referenceId) => Number.isFinite(Number(referenceId)))
    .sort((left, right) => Number(left) - Number(right));
  const usualWakeIndex = sortedReferenceIds.indexOf("5472080595203593335");
  const idealWakeIndex = sortedReferenceIds.indexOf("5472080595203593336");

  if (usualWakeIndex === -1 || idealWakeIndex === -1) {
    return sortedReferenceIds;
  }

  const withoutWakeTimePair = sortedReferenceIds.filter(
    (referenceId) =>
      referenceId !== "5472080595203593335" &&
      referenceId !== "5472080595203593336"
  );

  withoutWakeTimePair.splice(usualWakeIndex, 0, "5472080595203593336", "5472080595203593335");

  return withoutWakeTimePair;
};

const removedReferenceIds = new Set([
  "5472080595203593340",
  "5472080595203593341",
  "5472080595203593342",
  "5472080595203593351",
  "5472080595203593354",
  "5472080595203593356",
  "5472080595203593358",
]);

const onboardingReferenceIds = getOrderedOnboardingReferenceIds().filter(
  (referenceId) => !removedReferenceIds.has(referenceId)
);

const stepAliases: Record<string, string> = {
  "step-5472080595203593340": "step-5472080595203593339",
  "step-5472080595203593341": "step-5472080595203593343",
  "step-5472080595203593342": "step-5472080595203593343",
  "step-5472080595203593351": "step-5472080595203593350",
  "step-5472080595203593354": "step-5472080595203593353",
  "step-5472080595203593356": "step-5472080595203593357",
  "step-5472080595203593358": "step-5472080595203593357",
};

const makeStep = (referenceId: string, index: number): OnboardingStep => {
  const content = getReferenceContent(referenceId, index);
  const blueprint = getScreenBlueprint(referenceId);
  const isQuestion =
    blueprint?.layout === "choice" ||
    blueprint?.layout === "source" ||
    blueprint?.layout === "mission-list" ||
    blueprint?.layout === "sound-choice";
  const isTimePicker = blueprint?.layout === "time-picker";

  return {
    id: `step-${referenceId}`,
    referenceId,
    sequenceIndex: index,
    role: isQuestion ? "question" : "education",
    routeName: "/onboarding",
    title: content.title,
    subtitle: content.subtitle,
    alarmContext: `Mornix alarm setup reference ${referenceId}`,
    visualRole: isQuestion ? "option-list" : "glass-card",
    answerType: isQuestion ? "single-choice" : isTimePicker ? "time" : "acknowledgement",
    options: isQuestion ? content.options : undefined,
    requiresAction: isQuestion,
  };
};

const makeReferralStep = (sequenceIndex: number): OnboardingStep => {
  const blueprint = getScreenBlueprint(REFERRAL_STEP_ID);

  return {
    id: REFERRAL_STEP_ID,
    referenceId: REFERRAL_STEP_ID,
    sequenceIndex,
    role: "question",
    routeName: "/onboarding",
    title: blueprint?.title ?? "",
    subtitle: blueprint?.subtitle,
    alarmContext: "Optional onboarding referral code",
    visualRole: "glass-card",
    answerType: "text",
    requiresAction: true,
  };
};

export const ONBOARDING_STEPS: OnboardingStep[] = [
  ...onboardingReferenceIds.flatMap((referenceId, index) => {
    const step = makeStep(referenceId, index);

    if (referenceId === "5472080595203593350") {
      step.groupId = "state-group-one";
      step.groupBehavior = "state-change";
      step.routeName = "/onboarding/state-group-one";
      step.role = "state-variant";
      step.visualRole = "progress";
    }

    if (referenceId === "5472080595203593353") {
      step.groupId = "continuous-group";
      step.groupBehavior = "continuous-parts";
      step.routeName = "/onboarding/continuous-group";
      step.role = "combined-part";
      step.visualRole = "glass-card";
    }

    if (referenceId === "5472080595203593357") {
      step.groupId = "state-group-final";
      step.groupBehavior = "state-change";
      step.routeName = "/onboarding/state-group-final";
      step.role = "state-variant";
      step.visualRole = "summary";
    }

    if (referenceId === "5472080595203593350") {
      return [
        step,
        {
          id: SIGN_UP_STEP_ID,
          sequenceIndex: index + 0.5,
          role: "sign-up",
          routeName: "/onboarding/sign-up",
          title: ONBOARDING_CONTENT["sign-up"].title,
          subtitle: ONBOARDING_CONTENT["sign-up"].subtitle,
          alarmContext: "Save onboarding progress with auth",
          visualRole: "auth",
          answerType: "auth",
          requiresAction: true,
        } satisfies OnboardingStep,
      ];
    }

    if (referenceId === "5472080595203593348") {
      return [step, makeReferralStep(index + 0.5)];
    }

    return [step];
  }),
];

export const getStepById = (stepId: string) =>
  ONBOARDING_STEPS.find((step) => step.id === (stepAliases[stepId] ?? stepId)) ??
  ONBOARDING_STEPS.find((step) => step.id === FIRST_ONBOARDING_STEP_ID) ??
  ONBOARDING_STEPS[0];

export const getStepIndex = (stepId: string) =>
  Math.max(
    0,
    ONBOARDING_STEPS.findIndex((step) => step.id === stepId)
  );

export const getNextStep = (stepId: string) =>
  ONBOARDING_STEPS[Math.min(getStepIndex(stepId) + 1, ONBOARDING_STEPS.length - 1)];

export const getPreviousStep = (stepId: string) =>
  ONBOARDING_STEPS[Math.max(getStepIndex(stepId) - 1, 0)];

export const getReferenceCoverage = () => ({
  expected: onboardingReferenceIds.length,
  represented: ONBOARDING_STEPS.filter((step) =>
    onboardingReferenceIds.includes(step.referenceId ?? "")
  ).length,
});
