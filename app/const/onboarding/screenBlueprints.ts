import {
  AlarmClock,
  Bell,
  Check,
  Clock,
  Eye,
  Moon,
  Sparkles,
  Star,
} from "lucide-react-native";
import { ComponentType } from "react";
import { ImageSourcePropType } from "react-native";
import { t } from "@/const/translations";

export type OnboardingLayoutKind =
  | "choice"
  | "energy-chart"
  | "timeline-compare"
  | "science-card"
  | "time-picker"
  | "metric-summary"
  | "quote"
  | "mission-list"
  | "alarm-preview"
  | "mission-explainer"
  | "days"
  | "sound-choice"
  | "rating"
  | "source"
  | "reminder"
  | "referral-code"
  | "commitment-empty"
  | "commitment-signed"
  | "setup-progress"
  | "morning-plan"
  | "trial-photo"
  | "trial-reminder"
  | "paywall-proof"
  | "paywall-plans";

export interface MissionItem {
  id: string;
  title: string;
  subtitle: string;
  icon: ComponentType<{ size?: number; color?: string }> | ImageSourcePropType;
}

export interface OnboardingScreenBlueprint {
  id: string;
  layout: OnboardingLayoutKind;
  title: string;
  subtitle?: string;
  options?: string[];
  continueLabel?: string;
  missions?: MissionItem[];
}

export const MISSION_ITEMS: MissionItem[] = [
  {
    id: "object-hunt",
    title: t("missionObjectHuntRuntimeTitle"),
    subtitle: t("missionObjectHuntRuntimeSubtitle"),
    icon: require("@/assets/images/object-hunt.png"),
  },
  {
    id: "math",
    title: t("missionMathRuntimeTitle"),
    subtitle: t("missionMathRuntimeSubtitle"),
    icon: require("@/assets/images/math.png"),
  },
  {
    id: "sky-photo",
    title: t("missionSkyPhotoRuntimeTitle"),
    subtitle: t("missionSkyPhotoRuntimeSubtitle"),
    icon: require("@/assets/images/sky.png"),
  },
  {
    id: "make-bed",
    title: t("missionMakeBedRuntimeTitle"),
    subtitle: t("missionMakeBedRuntimeSubtitle"),
    icon: require("@/assets/images/bed.png"),
  },
  {
    id: "routine",
    title: t("missionRoutineTitle"),
    subtitle: t("missionRoutineCatalogDescription"),
    icon: require("@/assets/images/routine.png"),
  },
  {
    id: "drink-water",
    title: t("missionDrinkWaterTitle"),
    subtitle: t("missionDrinkWaterCatalogDescription"),
    icon: require("@/assets/images/drink-water.png"),
  },
  {
    id: "stretch",
    title: t("missionStretchTitle"),
    subtitle: t("missionStretchCatalogDescription"),
    icon: require("@/assets/images/stretch.png"),
  },
  {
    id: "wash-face",
    title: t("missionWashFaceTitle"),
    subtitle: t("missionWashFaceCatalogDescription"),
    icon: require("@/assets/images/wash-face.png"),
  },
  {
    id: "prepare-breakfast",
    title: t("missionPrepareBreakfastTitle"),
    subtitle: t("missionPrepareBreakfastCatalogDescription"),
    icon: require("@/assets/images/prepare-breakfast.png"),
  },
  {
    id: "wake-the-sun",
    title: t("missionWakeTheSunRuntimeTitle"),
    subtitle: t("missionWakeTheSunRuntimeSubtitle"),
    icon: require("@/assets/images/wake-the-sun.png"),
  },
  // { id: "push-ups", title: t("missionPushUpsRuntimeTitle"), subtitle: t("missionPushUpsRuntimeSubtitle"), icon: require("@/assets/images/push-ups.png") },
  {
    id: "bible",
    title: t("missionBibleRuntimeTitle"),
    subtitle: t("missionBibleRuntimeSubtitle"),
    icon: require("@/assets/images/bible.png"),
  },
  {
    id: "affirmation",
    title: t("missionAffirmationRuntimeTitle"),
    subtitle: t("missionAffirmationRuntimeSubtitle"),
    icon: require("@/assets/images/affirmations.png"),
  },
];

export const SCREEN_BLUEPRINTS: Record<string, OnboardingScreenBlueprint> = {
  "5472080595203593321": {
    id: "morning-person",
    layout: "choice",
    title: t("onboardingMorningPersonTitle"),
    options: [
      t("onboardingMorningPersonYes"),
      t("onboardingMorningPersonNotYet"),
    ],
    continueLabel: t("onboardingContinue"),
  },
  "5472080595203593322": {
    id: "age-range",
    layout: "choice",
    title: "What's your age range?",
    options: ["13-17", "18-24", "25-34", "35-44", "45-54", "55+"],
  },
  "5472080595203593323": {
    id: "identity",
    layout: "choice",
    title: "What best describes you?",
    options: ["Male", "Female", "Other"],
  },
  "5472080595203593324": {
    id: "bed-blocker",
    layout: "choice",
    title: "What keeps you in bed after the alarm?",
    options: [
      "Phone scrolling",
      "Snooze loop",
      "Sleep through alarms",
      "I wake up but stay in bed",
    ],
  },
  "5472080595203593325": {
    id: "first-thought",
    layout: "choice",
    title: "First thought when the alarm goes off?",
    options: [
      "I'm up",
      "Just 5 more minutes",
      "I'll set another alarm",
      "Why did I do this?",
    ],
  },
  "5472080595203593326": {
    id: "energy-levels",
    layout: "energy-chart",
    title: "Mornix gets you out of bed",
    // subtitle: "Avoid the groggy zone. Mornix launches you straight into alertness.",
  },
  "5472080595203593327": {
    id: "alarm-count",
    layout: "choice",
    title: "How many alarms do you set?",
    options: ["One", "2-3", "4+"],
  },
  "5472080595203593328": {
    id: "one-alarm",
    layout: "choice",
    title: "If you set one alarm, would you wake up?",
    options: ["Yes", "Sometimes", "No"],
  },
  "5472080595203593329": {
    id: "back-to-sleep",
    layout: "choice",
    title: "Do you ever turn off the alarm and go back to sleep?",
    options: ["Often", "Sometimes", "Rarely", "Never"],
  },
  "5472080595203593330": {
    id: "one-mission",
    layout: "timeline-compare",
    title: "One alarm. One mission.",
  },
  "5472080595203593331": {
    id: "night-feeling",
    layout: "choice",
    title: "How do you feel setting your alarm at night?",
    options: ["Motivated", "Anxious about sleep", "Defeated", "Neutral"],
  },
  "5472080595203593332": {
    id: "wake-feeling",
    layout: "choice",
    title: "How do you feel right after waking up?",
    options: ["Ready to go", "Groggy", "Anxious or stressed", "Neutral"],
  },
  "5472080595203593333": {
    id: "fully-awake",
    layout: "choice",
    title: "How long until you feel fully awake?",
    options: ["Instantly", "10 minutes", "20 minutes", "30 minutes or more"],
  },
  "5472080595203593334": {
    id: "biology",
    layout: "science-card",
    title: "Biology, Not Laziness",
    subtitle:
      "When the alarm rings, your prefrontal cortex is still asleep. This is sleep inertia.",
  },
  "5472080595203593335": {
    id: "usual-wake",
    layout: "time-picker",
    title: "What time do you usually get out of bed?",
    subtitle: "This helps us set a realistic first target.",
  },
  "5472080595203593336": {
    id: "ideal-wake",
    layout: "time-picker",
    title: "What time do you want to be up?",
    subtitle: "Your ideal daily wake up time.",
  },
  "5472080595203593337": {
    id: "target",
    layout: "metric-summary",
    title: "Waking up at 06:05 is your target.",
    subtitle: "+100 minutes every morning\n+50 hours this month",
  },
  "5472080595203593338": {
    id: "quote",
    layout: "quote",
    title: "If you win the morning, you win the day.",
    subtitle: "Tim Ferriss",
  },
  "5472080595203593339": {
    id: "mission-short",
    layout: "mission-list",
    title: "Choose your wake up mission",
    subtitle: "You'll do this to turn off your alarm.",
    missions: MISSION_ITEMS,
  },
  "5472080595203593341": {
    id: "alarm-preview",
    layout: "alarm-preview",
    title: "Your Alarm Preview",
    subtitle: "Tomorrow you will find an object to turn off your alarm.",
  },
  "5472080595203593342": {
    id: "object-science",
    layout: "mission-explainer",
    title: "Why finding a random object wakes you up",
    subtitle:
      "Active scanning gets you moving and forces visual engagement with your space.",
  },
  "5472080595203593343": {
    id: "first-wayk-time",
    layout: "time-picker",
    title: "Set your first Mornix time",
    subtitle: "We'll wake you at 6:05 AM with your mission.",
    continueLabel: "Set alarm for 6:05 AM",
  },
  "5472080595203593344": {
    id: "days",
    layout: "days",
    title: "Which days should Mornix ring?",
    subtitle: "Pick the days you want to lock in.",
  },
  "5472080595203593345": {
    id: "mission-sound",
    layout: "sound-choice",
    title: "Play your alarm during the mission?",
    subtitle: "You can change this later in settings.",
  },
  "5472080595203593346": {
    id: "five-x",
    layout: "metric-summary",
    title: "Mornix users get out of bed 5x faster",
    subtitle: "Before Mornix: 1x\nAfter Mornix: 5x\nvs. waking up on your own",
  },
  "5472080595203593347": {
    id: "rating",
    layout: "rating",
    title: "Mornix was made for people like you",
    subtitle: "Give us a rating",
  },
  "5472080595203593348": {
    id: "source",
    layout: "source",
    title: "Where did you hear about us?",
    options: [
      "TikTok",
      "Instagram",
      "YouTube",
      "Snapchat",
      "Friends or family",
      "Twitter",
    ],
  },
  "5472080595203593349": {
    id: "reminders",
    layout: "reminder",
    title: "Stay on track with reminders",
    subtitle: "We'll send a gentle nudge so you never miss your wake-up time.",
    continueLabel: "Enable",
  },
  "referral-code": {
    id: "referral-code",
    layout: "referral-code",
    title: t("onboardingReferralTitle"),
    subtitle: t("onboardingReferralSubtitle"),
    continueLabel: t("onboardingReferralNext"),
  },
  "5472080595203593350": {
    id: "commitment-empty",
    layout: "commitment-empty",
    title: "Lock in your commitment",
    subtitle: "Sign below to get out of bed at 6:05 AM. Feet on the floor.",
    continueLabel: "I Commit",
  },
  "5472080595203593351": {
    id: "commitment-signed",
    layout: "commitment-signed",
    title: "Lock in your commitment",
    subtitle: "Sign below to get out of bed at 6:05 AM. Feet on the floor.",
    continueLabel: "I Commit",
  },
  "5472080595203593352": {
    id: "setup",
    layout: "setup-progress",
    title: t("onboardingSetupTitle"),
    subtitle: t("onboardingSetupSeedPercent"),
  },
  "5472080595203593353": {
    id: "plan-top",
    layout: "morning-plan",
    title: "Your Morning Plan",
    subtitle: "Here's what tomorrow looks like at 6:05 AM",
  },
  "5472080595203593354": {
    id: "plan-receipt",
    layout: "morning-plan",
    title: "Your Morning Plan",
    subtitle: "Rise and repeat. Build the streak.",
  },
  "5472080595203593355": {
    id: "trial-photo",
    layout: "trial-photo",
    title: t("onboardingTrialPaywallTitle"),
    subtitle: "",
    continueLabel: t("onboardingTrialPaywallCta"),
  },
  "5472080595203593356": {
    id: "trial-reminder",
    layout: "trial-reminder",
    title: "We'll send you a reminder before your free trial ends",
    subtitle: "No payment due now. Just 129,99 PLN per year.",
  },
  "5472080595203593357": {
    id: "paywall-proof",
    layout: "paywall-proof",
    title: t("onboardingProofPaywallTitle"),
    subtitle: t("onboardingProofPaywallSubtitle"),
    continueLabel: t("onboardingProofPaywallCta"),
  },
  "5472080595203593358": {
    id: "paywall-plans",
    layout: "paywall-plans",
    title: "3 Days for Free",
    subtitle: "then 10,83 PLN / month\n(129,99 PLN billed yearly after trial)",
    continueLabel: "Start your FREE trial",
  },
};

export const getScreenBlueprint = (referenceId?: string) =>
  referenceId ? SCREEN_BLUEPRINTS[referenceId] : undefined;

export const DEFAULT_BLUEPRINT_ICONS = {
  alarm: AlarmClock,
  bell: Bell,
  check: Check,
  clock: Clock,
  eye: Eye,
  moon: Moon,
  sparkle: Sparkles,
  star: Star,
};
