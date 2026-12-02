import type { MissionSettings } from "@/src/missions/mission.types";

export type OnboardingStepRole =
  | "loading"
  | "get-started"
  | "question"
  | "education"
  | "state-variant"
  | "combined-part"
  | "sign-up"
  | "completion";

export type OnboardingVisualRole =
  | "hero"
  | "glass-card"
  | "option-list"
  | "auth"
  | "progress"
  | "summary";

export type OnboardingAnswerType =
  | "single-choice"
  | "multi-choice"
  | "time"
  | "duration"
  | "scale"
  | "text"
  | "permission"
  | "auth"
  | "acknowledgement";

export type PlaceholderAuthProvider = "apple" | "google";
export type OnboardingNotificationsStatus =
  | "requested"
  | "granted"
  | "denied"
  | "skipped";
export type OnboardingPlanType =
  | "RC_ANNUAL"
  | "RC_MONTHLY"
  | "ANNUAL_OFFER";

export type PlaceholderAuthStatus =
  | "anonymous"
  | "signing-up"
  | "signed-up-placeholder"
  | "signing-in"
  | "signed-in-placeholder"
  | "failed"
  | "canceled";

export interface OnboardingOption {
  id: string;
  label: string;
  description?: string;
}

export interface OnboardingAnswer {
  stepId: string;
  type: OnboardingAnswerType;
  value: string | number | boolean | string[] | Record<string, unknown>;
  label?: string;
  createdAt: string;
}

export interface OnboardingStep {
  id: string;
  referenceId?: string;
  sequenceIndex: number;
  role: OnboardingStepRole;
  groupId?: string;
  groupBehavior?: "state-change" | "continuous-parts";
  routeName: string;
  title: string;
  subtitle?: string;
  alarmContext: string;
  visualRole: OnboardingVisualRole;
  answerType?: OnboardingAnswerType;
  options?: OnboardingOption[];
  requiresAction: boolean;
  nextStepId?: string;
  placeholderAssetId?: string;
}

export interface OnboardingData {
  currentStepId: string;
  completedStepIds: string[];
  answers: Record<string, OnboardingAnswer>;
  morningPerson?: string;
  ageRange?: string;
  identity?: string;
  bedBlocker?: string;
  firstThought?: string;
  alarmCount?: string;
  oneAlarmWakeConfidence?: string;
  backToSleepFrequency?: string;
  nightAlarmFeeling?: string;
  wakeFeeling?: string;
  fullyAwakeDelay?: string;
  usualWakeTime?: string;
  idealWakeTime?: string;
  targetWakeTime?: string;
  firstWaykTime?: string;
  savedMinutesPerMorning?: number;
  savedHoursPerMonth?: number;
  selectedMissionId?: string;
  selectedMissionTitle?: string;
  selectedMissionSubtitle?: string;
  missionSettings?: MissionSettings;
  wakeDays?: string[];
  missionSoundMode?: string;
  referralSource?: string;
  ratingRequested?: boolean;
  notificationsStatus?: OnboardingNotificationsStatus;
  notificationsEnabled?: boolean;
  referralCode?: string;
  referralCodeValidated?: boolean;
  commitmentSigned?: boolean;
  commitmentSignedAt?: string;
  setupCompleted?: boolean;
  morningPlanViewed?: boolean;
  paywallIntroAccepted?: boolean;
  saveProgressProvider?: PlaceholderAuthProvider;
  signInProvider?: PlaceholderAuthProvider;
  selectedPlanType?: OnboardingPlanType;
  viewedAllPlans?: boolean;
  oneTimeOfferPresented?: boolean;
  oneTimeOfferDismissed?: boolean;
  oneTimeOfferClaimAttempted?: boolean;
  authStatus: PlaceholderAuthStatus;
  placeholderAuthProvider?: PlaceholderAuthProvider;
  isOnboardingComplete: boolean;
  lastUpdatedAt: string;
}
