import { KeysType, ValueByKeysType } from "@/types/routes";

export const ROUTES = {
  // main
  getStarted: "/get-started",
  home: "/home",

  // auth
  signIn: "/sign-in",

  // getStarted

  // onboarding
  onboarding: "/onboarding",
  onboardingStateGroupOne: "/onboarding/state-group-one",
  onboardingSignUp: "/onboarding/sign-up",
  onboardingContinuousGroup: "/onboarding/continuous-group",
  onboardingStateGroupFinal: "/onboarding/state-group-final",
  onboardingPaywall: "/onboarding/state-group-final",
  onboardingOneTimeOffer: "/onboarding/one-time-offer",
} as const;

export type RouteKeyType = KeysType<typeof ROUTES>;
export type RouteType = ValueByKeysType<typeof ROUTES, RouteKeyType>;
