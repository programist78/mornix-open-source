export const ANALYTICS_EVENTS = {
  onboardingStarted: "onboarding_started",
  onboardingStepViewed: "onboarding_step_viewed",
  onboardingStepCompleted: "onboarding_step_completed",
  onboardingStepBack: "onboarding_step_back",
  onboardingCompleted: "onboarding_completed",
  authStarted: "auth_started",
  authSucceeded: "auth_succeeded",
  authCancelled: "auth_cancelled",
  authFailed: "auth_failed",
  notificationPermissionResolved: "notification_permission_resolved",
  referralSubmitted: "referral_submitted",
  paywallViewed: "paywall_viewed",
  paywallPlanSelected: "paywall_plan_selected",
  purchaseStarted: "purchase_started",
  purchaseCompleted: "purchase_completed",
  purchaseCancelled: "purchase_cancelled",
  purchaseFailed: "purchase_failed",
  purchaseRestored: "purchase_restored",
  oneTimeOfferViewed: "one_time_offer_viewed",
  oneTimeOfferDismissed: "one_time_offer_dismissed",
  alarmCreated: "alarm_created",
  alarmUpdated: "alarm_updated",
  alarmToggled: "alarm_toggled",
  alarmDeleted: "alarm_deleted",
  alarmRang: "alarm_rang",
  missionStarted: "mission_started",
  missionCompleted: "mission_completed",
  missionAttemptFailed: "mission_attempt_failed",
  feedbackSubmitted: "feedback_submitted",
  accountDeleted: "account_deleted",
  userLoggedOut: "user_logged_out",
  appsFlyerAttributionReceived: "appsflyer_attribution_received",
} as const;

export type AnalyticsEvent =
  (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

export type AnalyticsPropertyValue =
  | string
  | number
  | boolean
  | null
  | string[]
  | number[];

export type AnalyticsProperties = Record<
  string,
  AnalyticsPropertyValue | undefined
>;
