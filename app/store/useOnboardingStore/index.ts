import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { getScreenBlueprint } from "@/const/onboarding/screenBlueprints";
import {
  OnboardingAnswer,
  OnboardingAnswerType,
  OnboardingData,
  OnboardingNotificationsStatus,
  PlaceholderAuthProvider,
  PlaceholderAuthStatus,
} from "@/types/onboarding";
import {
  COMPLETION_STEP_ID,
  FIRST_ONBOARDING_STEP_ID,
  getNextStep,
  getPreviousStep,
  getStepById,
  getStepIndex,
  ONBOARDING_STEPS,
} from "@/const/onboarding/flow";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";
import { getOnboardingStepProperties } from "@/src/analytics/onboarding";

export const STORAGE_KEY = "@wayk_onboarding";

const now = () => new Date().toISOString();
const STEP_IDS = {
  morningPerson: "step-5472080595203593321",
  ageRange: "step-5472080595203593322",
  identity: "step-5472080595203593323",
  bedBlocker: "step-5472080595203593324",
  firstThought: "step-5472080595203593325",
  alarmCount: "step-5472080595203593327",
  oneAlarm: "step-5472080595203593328",
  backToSleep: "step-5472080595203593329",
  nightFeeling: "step-5472080595203593331",
  wakeFeeling: "step-5472080595203593332",
  fullyAwake: "step-5472080595203593333",
  usualWake: "step-5472080595203593335",
  idealWake: "step-5472080595203593336",
  mission: "step-5472080595203593339",
  firstWaykTime: "step-5472080595203593343",
  wakeDays: "step-5472080595203593344",
  missionSound: "step-5472080595203593345",
  rating: "step-5472080595203593347",
  source: "step-5472080595203593348",
  reminders: "step-5472080595203593349",
  commitmentEmpty: "step-5472080595203593350",
  commitmentSigned: "step-5472080595203593351",
  setup: "step-5472080595203593352",
  morningPlan: "step-5472080595203593353",
  trialPhoto: "step-5472080595203593355",
} as const;

const createInitialData = (
  authStatus: PlaceholderAuthStatus = "anonymous",
  placeholderAuthProvider?: PlaceholderAuthProvider
): OnboardingData => ({
  currentStepId: FIRST_ONBOARDING_STEP_ID,
  completedStepIds: [],
  answers: {},
  morningPerson: undefined,
  ageRange: undefined,
  identity: undefined,
  bedBlocker: undefined,
  firstThought: undefined,
  alarmCount: undefined,
  oneAlarmWakeConfidence: undefined,
  backToSleepFrequency: undefined,
  nightAlarmFeeling: undefined,
  wakeFeeling: undefined,
  fullyAwakeDelay: undefined,
  usualWakeTime: undefined,
  idealWakeTime: undefined,
  targetWakeTime: undefined,
  firstWaykTime: undefined,
  savedMinutesPerMorning: undefined,
  savedHoursPerMonth: undefined,
  selectedMissionId: undefined,
  selectedMissionTitle: undefined,
  selectedMissionSubtitle: undefined,
  missionSettings: undefined,
  wakeDays: undefined,
  missionSoundMode: undefined,
  referralSource: undefined,
  ratingRequested: undefined,
  notificationsStatus: undefined,
  notificationsEnabled: undefined,
  referralCode: undefined,
  referralCodeValidated: undefined,
  commitmentSigned: undefined,
  commitmentSignedAt: undefined,
  setupCompleted: undefined,
  morningPlanViewed: undefined,
  paywallIntroAccepted: undefined,
  saveProgressProvider: undefined,
  signInProvider: undefined,
  selectedPlanType: undefined,
  viewedAllPlans: undefined,
  oneTimeOfferPresented: undefined,
  oneTimeOfferDismissed: undefined,
  oneTimeOfferClaimAttempted: undefined,
  authStatus,
  placeholderAuthProvider,
  isOnboardingComplete: false,
  lastUpdatedAt: now(),
});

interface OnboardingState {
  data: OnboardingData;
  isLoading: boolean;
  progress: number;
  totalSteps: number;
  loadData: () => Promise<void>;
  updateData: (updates: Partial<OnboardingData>) => Promise<void>;
  answerStep: (
    stepId: string,
    value: OnboardingAnswer["value"],
    type?: OnboardingAnswerType,
    label?: string
  ) => Promise<void>;
  startOnboarding: (stepId?: string) => Promise<void>;
  nextStep: () => Promise<string>;
  previousStep: () => Promise<string>;
  setPlaceholderAuth: (
    status: PlaceholderAuthStatus,
    provider?: PlaceholderAuthProvider
  ) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  resetOnboarding: () => Promise<void>;
}

const calculateProgress = (stepId: string, isComplete = false) => {
  if (isComplete) return 1;
  return getStepIndex(stepId) / Math.max(1, ONBOARDING_STEPS.length - 1);
};

const persist = async (data: OnboardingData) => {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

const parseClockTime = (value?: OnboardingAnswer["value"]) => {
  if (typeof value !== "string") return undefined;

  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return undefined;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return undefined;

  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
};

const addMinutes = (value: Date, minutes: number) => {
  const nextValue = new Date(value);
  nextValue.setMinutes(nextValue.getMinutes() + minutes);
  return nextValue;
};

const getMinutesSinceMidnight = (value: Date) =>
  value.getHours() * 60 + value.getMinutes();

const getStringAnswer = (
  answers: Record<string, OnboardingAnswer>,
  stepId: string
) => {
  const value = answers[stepId]?.value;
  return typeof value === "string" ? value : undefined;
};

const getStringArrayAnswer = (
  answers: Record<string, OnboardingAnswer>,
  stepId: string
) => {
  const value = answers[stepId]?.value;
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : undefined;
};

const getReminderStatusFromAnswer = (
  answer?: OnboardingAnswer,
  currentStatus?: OnboardingNotificationsStatus
): OnboardingNotificationsStatus | undefined => {
  if (!answer) return currentStatus;
  if (currentStatus === "granted" || currentStatus === "denied") return currentStatus;
  return answer.label === "Skipped" ? "skipped" : "requested";
};

const getMissionSnapshot = (missionId?: string) => {
  if (!missionId) return {};

  const missionBlueprint = getScreenBlueprint("5472080595203593339");
  const mission = missionBlueprint?.missions?.find((item) => item.id === missionId);

  return {
    selectedMissionId: missionId,
    selectedMissionTitle: mission?.title,
    selectedMissionSubtitle: mission?.subtitle,
  };
};

const deriveStructuredOnboardingData = (
  answers: Record<string, OnboardingAnswer>,
  currentData: OnboardingData
): Partial<OnboardingData> => {
  const idealWakeTime = getStringAnswer(answers, STEP_IDS.idealWake);
  const usualWakeTimeAnswer = getStringAnswer(answers, STEP_IDS.usualWake);
  const firstWaykTimeAnswer = getStringAnswer(answers, STEP_IDS.firstWaykTime);
  const missionId = getStringAnswer(answers, STEP_IDS.mission);
  const effectiveIdealWake = parseClockTime(idealWakeTime);
  const effectiveUsualWake =
    parseClockTime(usualWakeTimeAnswer) ??
    (effectiveIdealWake ? addMinutes(effectiveIdealWake, 30) : undefined);
  const savedMinutesPerMorning =
    effectiveIdealWake && effectiveUsualWake
      ? Math.max(
          30,
          getMinutesSinceMidnight(effectiveUsualWake) -
            getMinutesSinceMidnight(effectiveIdealWake)
        )
      : undefined;

  return {
    morningPerson: getStringAnswer(answers, STEP_IDS.morningPerson),
    ageRange: getStringAnswer(answers, STEP_IDS.ageRange),
    identity: getStringAnswer(answers, STEP_IDS.identity),
    bedBlocker: getStringAnswer(answers, STEP_IDS.bedBlocker),
    firstThought: getStringAnswer(answers, STEP_IDS.firstThought),
    alarmCount: getStringAnswer(answers, STEP_IDS.alarmCount),
    oneAlarmWakeConfidence: getStringAnswer(answers, STEP_IDS.oneAlarm),
    backToSleepFrequency: getStringAnswer(answers, STEP_IDS.backToSleep),
    nightAlarmFeeling: getStringAnswer(answers, STEP_IDS.nightFeeling),
    wakeFeeling: getStringAnswer(answers, STEP_IDS.wakeFeeling),
    fullyAwakeDelay: getStringAnswer(answers, STEP_IDS.fullyAwake),
    usualWakeTime: usualWakeTimeAnswer,
    idealWakeTime,
    targetWakeTime: idealWakeTime,
    firstWaykTime: firstWaykTimeAnswer ?? idealWakeTime,
    savedMinutesPerMorning,
    savedHoursPerMonth:
      savedMinutesPerMorning !== undefined
        ? Math.round((savedMinutesPerMorning * 30) / 60)
        : undefined,
    ...getMissionSnapshot(missionId),
    wakeDays: getStringArrayAnswer(answers, STEP_IDS.wakeDays),
    missionSoundMode: getStringAnswer(answers, STEP_IDS.missionSound),
    referralSource: getStringAnswer(answers, STEP_IDS.source),
    ratingRequested: Boolean(answers[STEP_IDS.rating]),
    notificationsStatus: getReminderStatusFromAnswer(
      answers[STEP_IDS.reminders],
      currentData.notificationsStatus
    ),
    notificationsEnabled:
      currentData.notificationsEnabled ??
      (answers[STEP_IDS.reminders]?.label === "Enabled" ? true : undefined),
    commitmentSigned:
      Boolean(answers[STEP_IDS.commitmentEmpty]) ||
      Boolean(answers[STEP_IDS.commitmentSigned]),
    commitmentSignedAt:
      answers[STEP_IDS.commitmentEmpty]?.createdAt ??
      answers[STEP_IDS.commitmentSigned]?.createdAt ??
      currentData.commitmentSignedAt,
    setupCompleted: Boolean(answers[STEP_IDS.setup]),
    morningPlanViewed: Boolean(answers[STEP_IDS.morningPlan]),
    paywallIntroAccepted: Boolean(answers[STEP_IDS.trialPhoto]),
  };
};

export const useOnboardingStore = create<OnboardingState>((set, get) => ({
  data: createInitialData(),
  isLoading: true,
  progress: 0,
  totalSteps: ONBOARDING_STEPS.length,

  loadData: async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (!stored) {
        set({ data: createInitialData(), isLoading: false, progress: 0 });
        return;
      }

      const parsed = {
        ...createInitialData(),
        ...JSON.parse(stored),
      } as OnboardingData;
      const currentStep = getStepById(parsed.currentStepId);
      const derivedData = deriveStructuredOnboardingData(parsed.answers ?? {}, parsed);
      const normalized = {
        ...parsed,
        ...derivedData,
        currentStepId: currentStep.id,
        completedStepIds: parsed.completedStepIds ?? [],
        answers: parsed.answers ?? {},
      };

      set({
        data: normalized,
        isLoading: false,
        progress: calculateProgress(
          normalized.currentStepId,
          normalized.isOnboardingComplete
        ),
        totalSteps: ONBOARDING_STEPS.length,
      });
    } catch (error) {
      console.error("Failed to load onboarding data:", error);
      set({ data: createInitialData(), isLoading: false, progress: 0 });
    }
  },

  updateData: async (updates) => {
    const nextData = { ...get().data, ...updates, lastUpdatedAt: now() };
    set({
      data: nextData,
      isLoading: false,
      progress: calculateProgress(nextData.currentStepId, nextData.isOnboardingComplete),
      totalSteps: ONBOARDING_STEPS.length,
    });
    await persist(nextData);
  },

  answerStep: async (stepId, value, type = "single-choice", label) => {
    const answer: OnboardingAnswer = {
      stepId,
      type,
      value,
      label,
      createdAt: now(),
    };
    const nextAnswers = {
      ...get().data.answers,
      [stepId]: answer,
    };
    const derivedData = deriveStructuredOnboardingData(nextAnswers, get().data);

    await get().updateData({
      answers: nextAnswers,
      ...derivedData,
    });

    analytics.guard(() => {
      analytics.capture(ANALYTICS_EVENTS.onboardingStepCompleted, {
        ...getOnboardingStepProperties(stepId),
        answer_type: type,
        answer_count: Array.isArray(value) ? value.length : 1,
        has_answer: value !== undefined && value !== null && value !== "",
      });
    });
  },

  startOnboarding: async (stepId) => {
    const { authStatus, placeholderAuthProvider } = get().data;
    const startingStep = getStepById(stepId ?? FIRST_ONBOARDING_STEP_ID);

    await get().updateData({
      ...createInitialData(authStatus, placeholderAuthProvider),
      currentStepId: startingStep.id,
    });
  },

  nextStep: async () => {
    const { data, updateData } = get();
    const currentStep = getStepById(data.currentStepId);
    const nextStep = getNextStep(currentStep.id);
    const completedStepIds = Array.from(
      new Set([...data.completedStepIds, currentStep.id])
    );

    await updateData({
      currentStepId: nextStep.id,
      completedStepIds,
    });

    return nextStep.routeName;
  },

  previousStep: async () => {
    const currentStepId = get().data.currentStepId;
    const previousStep = getPreviousStep(currentStepId);
    analytics.guard(() => {
      analytics.capture(ANALYTICS_EVENTS.onboardingStepBack, {
        ...getOnboardingStepProperties(currentStepId),
        destination_step_id: previousStep.id,
      });
    });
    await get().updateData({ currentStepId: previousStep.id });
    return previousStep.routeName;
  },

  setPlaceholderAuth: async (authStatus, placeholderAuthProvider) => {
    await get().updateData({
      authStatus,
      placeholderAuthProvider,
      saveProgressProvider:
        authStatus === "signed-up-placeholder"
          ? placeholderAuthProvider
          : get().data.saveProgressProvider,
      signInProvider:
        authStatus === "signed-in-placeholder"
          ? placeholderAuthProvider
          : get().data.signInProvider,
    });
  },

  completeOnboarding: async () => {
    await get().updateData({
      currentStepId: COMPLETION_STEP_ID,
      isOnboardingComplete: true,
      completedStepIds: ONBOARDING_STEPS.map((step) => step.id),
    });
  },

  resetOnboarding: async () => {
    const resetData = createInitialData();
    await persist(resetData);
    set({
      data: resetData,
      progress: 0,
      totalSteps: ONBOARDING_STEPS.length,
      isLoading: false,
    });
  },
}));
