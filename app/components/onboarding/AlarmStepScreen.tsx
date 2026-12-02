import { Image } from "expo-image";
import { router, useLocalSearchParams, useRootNavigationState } from "expo-router";
import * as Notifications from "expo-notifications";
import * as StoreReview from "expo-store-review";
import {
  Bell,
  Camera,
  ChevronDown,
  Check,
  Clock,
  Flame,
  Gift,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from "lucide-react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  PanResponder,
  Pressable,
  TextInput,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import ProgressBar from "@/components/ProgressBar";
import Text from "@/components/Text";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { PLAN } from "@/const/plan";
import {
  COMPLETION_STEP_ID,
  FIRST_ONBOARDING_STEP_ID,
  getStepById,
} from "@/const/onboarding/flow";
import { ROUTES } from "@/const/routes";
import {
  DEFAULT_BLUEPRINT_ICONS,
  MissionItem,
  getScreenBlueprint,
} from "@/const/onboarding/screenBlueprints";
import { t } from "@/const/translations";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useNotificationStore } from "@/store/useNotificationStore";
import { useRevenueCatStore } from "@/store/useRevenueCatStore";
import { setUserInfo, useUserInfoStore } from "@/store/useUserInfoStore";
import { setIsOnboardingInProgress, useUserStore } from "@/store/useUserStore";
import { OnboardingStep } from "@/types/onboarding";
import { saveUserInfoMutation } from "@/api/saveUserInfo";
import { createAlarmMutation } from "@/api/createAlarm";
import { getAlarmsQuery } from "@/api/getAlarms";
import {
  checkRefferalCodeQuery,
  markAsReferredMutation,
} from "@/api/referralProgram";
import { requestTrackingPermissionAndSyncAttribution } from "@/services/marketingAttribution";
import {
  mapOnboardingDataToCreateAlarm,
  mapOnboardingDataToUserInfo,
} from "@/utils/onboardingMapper";
import {
  trackAppsFlyerStartTrial,
  trackAppsFlyerSubscription,
} from "@/services/appsflyer";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";
import AlarmOnboardingFrame from "./AlarmOnboardingFrame";
import AlarmOptionCard from "./AlarmOptionCard";
import LiquidGlassSurface from "./LiquidGlassSurface";
import {
  PaywallProofScreen,
  TrialPhotoPaywall,
  buildPaywallPriceCopyFromPackages,
  type PaywallPlanChoice,
} from "./PaywallScreens";
import { styles } from "./steps/AlarmStepStyles";
import {
  DaysList,
  MissionList,
  QuoteCard,
  SoundChoice,
} from "./steps/SelectableStepBlocks";
import {
  addMinutes,
  createTimeValue,
  FIRST_WAYK_TIME_STEP_ID,
  formatClockTime,
  getFirstWaykTimeLabel,
  getMinutesSinceMidnight,
  IDEAL_WAKE_STEP_ID,
  parseClockTime,
  TimePickerStep,
  USUAL_WAKE_STEP_ID,
} from "./steps/TimePickerStep";

const MORNING_PLAN_RECEIPT_IMAGE_URL =
  process.env.EXPO_PUBLIC_WAKE_RECEIPT_PREVIEW_URL;
const MORNING_PLAN_STEP_ID = "step-5472080595203593353";
const MISSION_STEP_ID = "step-5472080595203593339";
const WAKE_DAYS_STEP_ID = "step-5472080595203593344";
const MISSION_SOUND_STEP_ID = "step-5472080595203593345";

const WAKE_DAY_ID_BY_ENUM = {
  MONDAY: "monday",
  TUESDAY: "tuesday",
  WEDNESDAY: "wednesday",
  THURSDAY: "thursday",
  FRIDAY: "friday",
  SATURDAY: "saturday",
  SUNDAY: "sunday",
} as const;

function hasMorningPlanStoreData(data: ReturnType<typeof useOnboardingStore.getState>["data"]) {
  return Boolean(
    data.selectedMissionId &&
      (data.firstWaykTime || data.idealWakeTime) &&
      data.wakeDays?.length
  );
}

function buildMorningPlanAnswers(
  userInfo: NonNullable<ReturnType<typeof useUserInfoStore.getState>["userInfo"]>
) {
  const createdAt = new Date().toISOString();
  const wakeDays = userInfo.wakeDays
    .map((day) => WAKE_DAY_ID_BY_ENUM[day as keyof typeof WAKE_DAY_ID_BY_ENUM])
    .filter(Boolean);

  return {
    [MISSION_STEP_ID]: {
      stepId: MISSION_STEP_ID,
      type: "single-choice" as const,
      value: userInfo.selectedMissionId,
      label: userInfo.selectedMissionTitle,
      createdAt,
    },
    [IDEAL_WAKE_STEP_ID]: {
      stepId: IDEAL_WAKE_STEP_ID,
      type: "time" as const,
      value: userInfo.idealWakeTime,
      createdAt,
    },
    [USUAL_WAKE_STEP_ID]: {
      stepId: USUAL_WAKE_STEP_ID,
      type: "time" as const,
      value: userInfo.usualWakeTime,
      createdAt,
    },
    [FIRST_WAYK_TIME_STEP_ID]: {
      stepId: FIRST_WAYK_TIME_STEP_ID,
      type: "time" as const,
      value: userInfo.firstWaykTime,
      createdAt,
    },
    [WAKE_DAYS_STEP_ID]: {
      stepId: WAKE_DAYS_STEP_ID,
      type: "multi-choice" as const,
      value: wakeDays,
      createdAt,
    },
    [MISSION_SOUND_STEP_ID]: {
      stepId: MISSION_SOUND_STEP_ID,
      type: "single-choice" as const,
      value: userInfo.missionSoundMode
        ? "ring-during-mission"
        : "pause-unless-left-app",
      createdAt,
    },
  };
}

async function requestStoreRating() {
  try {
    const isAvailable = await StoreReview.isAvailableAsync();

    if (isAvailable) {
      await StoreReview.requestReview();
    }
  } catch (error) {
    console.warn("Store review request failed", error);
  }
}

async function requestNotificationPermission() {
  try {
    const response = await Notifications.requestPermissionsAsync();
    return response.granted;
  } catch (error) {
    console.warn("Notification permission request failed", error);
    return undefined;
  }
}

async function syncOnboardingNotification(notificationsEnabled?: boolean) {
  const isActive = notificationsEnabled === true;
  let token: string | null = null;

  try {
    token = isActive
      ? await useNotificationStore.getState().getPushToken()
      : null;

    await useNotificationStore.getState().changeNotification({
      expirationTime: null,
      token: token || null,
      isActive: Boolean(token && isActive),
      lastRequestedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.warn("Failed to sync notification settings", error);
  }
}

function hasCompletedAccess() {
  const revenueState = useRevenueCatStore.getState();
  return (
    revenueState.subscriptions.length > 0 ||
    revenueState.user.pro ||
    useUserStore.getState().user?.isManualSubscription === true
  );
}

interface AlarmStepScreenProps {
  groupId?: string;
  groupedSteps?: OnboardingStep[];
}

export default function AlarmStepScreen({
  groupId,
  groupedSteps,
}: AlarmStepScreenProps) {
  const params = useLocalSearchParams<{ offerDismissed?: string }>();
  const data = useOnboardingStore((state) => state.data);
  const answerStep = useOnboardingStore((state) => state.answerStep);
  const nextStep = useOnboardingStore((state) => state.nextStep);
  const resetOnboarding = useOnboardingStore((state) => state.resetOnboarding);
  const updateOnboardingData = useOnboardingStore((state) => state.updateData);
  const rootNavigationState = useRootNavigationState();
  const logout = useUserStore((state) => state.logout);
  const purchasePackage = useRevenueCatStore((state) => state.purchasePackage);
  const restorePermissions = useRevenueCatStore((state) => state.restorePermissions);
  const revenuePackages = useRevenueCatStore((state) => state.packages);
  const userInfo = useUserInfoStore((state) => state.userInfo);
  const getUserInfo = useUserInfoStore((state) => state.getUserInfo);
  const hasRevenueAccess = useRevenueCatStore(
    (state) => state.subscriptions.length > 0 || state.user.pro
  );
  const hasDismissedOneTimeOffer = params.offerDismissed === "1";
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [isPaywallLoading, setIsPaywallLoading] = useState(false);
  const [isPlansSheetVisible, setIsPlansSheetVisible] = useState(false);
  const [selectedPaywallPlan, setSelectedPaywallPlan] =
    useState<PaywallPlanChoice>("yearly");
  const [referralCodeInput, setReferralCodeInput] = useState(
    data.referralCode ?? ""
  );
  const [referralCodeError, setReferralCodeError] = useState<string | null>(null);
  const [isReferralCodeChecking, setIsReferralCodeChecking] = useState(false);

  const currentStep = getStepById(data.currentStepId);
  const step = useMemo(() => {
    if (!groupId) return currentStep;
    return currentStep.groupId === groupId ? currentStep : groupedSteps?.[0] ?? currentStep;
  }, [currentStep, groupId, groupedSteps]);
  const blueprint = getScreenBlueprint(step.referenceId);
  const missionBlueprint = getScreenBlueprint("5472080595203593339");
  const selectedMissionId = data.answers["step-5472080595203593339"]?.value;
  const selectedMission = missionBlueprint?.missions?.find(
    (mission) => mission.id === selectedMissionId
  ) ?? missionBlueprint?.missions?.[0];

  const selectedAnswer = data.answers[step.id];
  const selectedValue =
    typeof selectedAnswer?.value === "string"
      ? selectedAnswer.value
      : undefined;
  const selectedDayIds =
    Array.isArray(selectedAnswer?.value) &&
    selectedAnswer.value.some((item) => typeof item === "string")
      ? selectedAnswer.value.filter((item): item is string => typeof item === "string")
      : undefined;
  const isChoiceStep = step.requiresAction && step.options?.length;
  const isMissionStep = blueprint?.layout === "mission-list";
  const isDaysStep = blueprint?.layout === "days";
  const isSoundChoiceStep = blueprint?.layout === "sound-choice";
  const isSetupProgressStep = blueprint?.layout === "setup-progress";
  const isCommitmentStep =
    blueprint?.layout === "commitment-empty" ||
    blueprint?.layout === "commitment-signed";
  const [hasSignature, setHasSignature] = useState(false);
  const continueDisabled =
    Boolean(
      ((isChoiceStep || isMissionStep || isSoundChoiceStep) && !selectedValue) ||
        (isDaysStep && (!selectedDayIds || selectedDayIds.length === 0))
    ) ||
    (isCommitmentStep && !hasSignature) ||
    isAdvancing;
  const usesCustomTitle = blueprint?.id === "target" || blueprint?.layout === "quote";
  const firstWaykTimeLabel = getFirstWaykTimeLabel(
    data.answers[FIRST_WAYK_TIME_STEP_ID]?.value,
    data.answers[IDEAL_WAKE_STEP_ID]?.value
  );
  const dynamicTimeLabel = getFirstWaykTimeLabel(data.answers[step.id]?.value, data.answers[IDEAL_WAKE_STEP_ID]?.value);
  const frameSubtitle =
    step.id === FIRST_WAYK_TIME_STEP_ID
      ? t("onboardingFirstWaykSubtitle", { time: dynamicTimeLabel })
      : isCommitmentStep
        ? t("onboardingCommitmentSubtitle", { time: firstWaykTimeLabel })
      : blueprint?.layout === "morning-plan"
        ? t("onboardingMorningPlanSubtitle", { time: firstWaykTimeLabel })
      : blueprint?.id === "five-x"
        ? undefined
      : step.subtitle;
  const continueLabel =
    step.id === FIRST_WAYK_TIME_STEP_ID
      ? t("onboardingFirstWaykCta", { time: dynamicTimeLabel })
      : blueprint?.continueLabel ?? t("onboardingContinue");
  const paywallPriceCopy = useMemo(
    () => buildPaywallPriceCopyFromPackages(revenuePackages),
    [revenuePackages]
  );

  useEffect(() => {
    if (step.routeName !== "/onboarding" && !groupId) {
      router.replace(step.routeName as any);
    }
  }, [groupId, step.routeName]);

  useEffect(() => {
    setHasSignature(false);
  }, [step.id]);

  useEffect(() => {
    if (blueprint?.layout !== "referral-code") return;

    setReferralCodeInput(useOnboardingStore.getState().data.referralCode ?? "");
    setReferralCodeError(null);
    setIsReferralCodeChecking(false);
  }, [blueprint?.layout, step.id]);

  useEffect(() => {
    setIsPlansSheetVisible(false);
    setSelectedPaywallPlan("yearly");
    setIsPaywallLoading(false);
  }, [step.id]);

  useEffect(() => {
    if (!hasRevenueAccess) return;
    if (blueprint?.layout !== "trial-photo" && blueprint?.layout !== "paywall-proof") return;

    useOnboardingStore
      .getState()
      .updateData({
        currentStepId: COMPLETION_STEP_ID,
        isOnboardingComplete: true,
      })
      .then(() => {
        router.replace(ROUTES.home as any);
      })
      .catch((error) => {
        console.warn("Failed to skip paywall for subscribed user", error);
      });
  }, [blueprint?.layout, hasRevenueAccess]);

  const advanceStep = async (options?: { requestNotifications?: boolean; answerLabel?: string }) => {
    if (continueDisabled) return;

    setIsAdvancing(true);
    try {
      await requestTrackingPermissionAndSyncAttribution();

      if (blueprint?.layout === "rating") {
        await requestStoreRating();
      }
      if (options?.requestNotifications) {
        const granted = await requestNotificationPermission();
        analytics.capture(
          ANALYTICS_EVENTS.notificationPermissionResolved,
          {
            permission_status:
              granted === undefined ? "unknown" : granted ? "granted" : "denied",
            entry_point: "onboarding",
          }
        );
        await updateOnboardingData({
          notificationsEnabled: granted,
          notificationsStatus:
            granted === undefined ? "requested" : granted ? "granted" : "denied",
        });
      }
      if (!step.requiresAction && step.answerType !== "time") {
        await answerStep(
          step.id,
          true,
          step.answerType ?? "acknowledgement",
          options?.answerLabel ?? "Viewed"
        );
      }
      if (blueprint?.layout === "morning-plan") {
        await saveOnboardingUserInfo();
        if (hasCompletedAccess()) {
          await updateOnboardingData({
            currentStepId: COMPLETION_STEP_ID,
            isOnboardingComplete: true,
          });
          router.replace(ROUTES.home as any);
          return;
        }
      }
      const routeName = await nextStep();
      if (!rootNavigationState?.key) return;
      router.replace(routeName as any);
    } catch (error) {
      console.error("Failed to advance onboarding step", error);
      if (blueprint?.layout === "morning-plan") {
        Alert.alert(t("onboardingSaveFailedTitle"), t("onboardingSaveFailedMessage"));
      }
    } finally {
      setIsAdvancing(false);
    }
  };

  const handleContinue = () =>
    advanceStep({
      requestNotifications: blueprint?.layout === "reminder",
      answerLabel: blueprint?.layout === "reminder" ? "Enabled" : undefined,
    });

  const handleNotNow = () => advanceStep({ answerLabel: "Skipped" });

  const handleReferralCodeContinue = async () => {
    if (isAdvancing || isReferralCodeChecking) return;

    const normalizedCode = referralCodeInput.trim().toUpperCase();

    setReferralCodeError(null);
    setIsAdvancing(true);

    try {
      await requestTrackingPermissionAndSyncAttribution();

      if (!normalizedCode) {
        analytics.capture(ANALYTICS_EVENTS.referralSubmitted, {
          referral_status: "skipped",
        });
        await answerStep(
          step.id,
          "",
          "text",
          t("onboardingReferralSkipped")
        );
        await updateOnboardingData({
          referralCode: undefined,
          referralCodeValidated: false,
        });
      } else {
        setIsReferralCodeChecking(true);

        const response = await checkRefferalCodeQuery({
          referralCode: normalizedCode,
        });

        if (response.data?.checkRefferalCode !== true) {
          analytics.capture(ANALYTICS_EVENTS.referralSubmitted, {
            referral_status: "invalid",
          });
          setReferralCodeError(t("onboardingReferralInvalidCode"));
          return;
        }

        await answerStep(step.id, normalizedCode, "text", normalizedCode);
        analytics.capture(ANALYTICS_EVENTS.referralSubmitted, {
          referral_status: "valid",
        });
        await updateOnboardingData({
          referralCode: normalizedCode,
          referralCodeValidated: true,
        });
      }

      const routeName = await nextStep();
      if (!rootNavigationState?.key) return;
      router.replace(routeName as any);
    } catch (error) {
      analytics.capture(ANALYTICS_EVENTS.referralSubmitted, {
        referral_status: "validation_error",
      });
      console.warn("Failed to validate referral code", error);
      setReferralCodeError(t("onboardingReferralCheckFailed"));
    } finally {
      setIsReferralCodeChecking(false);
      setIsAdvancing(false);
    }
  };

  const openOneTimeOffer = async () => {
    setIsPlansSheetVisible(false);
    console.log("Opening one-time offer");
    router.push(ROUTES.onboardingOneTimeOffer as any);
  };

  const openMorningPlan = async () => {
    console.log("Opening morning plan");
    const effectiveUserInfo = userInfo ?? (await getUserInfo());

    if (!effectiveUserInfo) {
      console.log("No user info found, clearing local session and redirecting to get-started");
      await resetOnboarding();
      setUserInfo(null);
      await logout();
      router.replace({
        pathname: ROUTES.getStarted as any,
        params: { forceStay: "1" },
      });
      return;
    }

    const onboardingState = useOnboardingStore.getState().data;
    const morningPlanRoute = getStepById(MORNING_PLAN_STEP_ID).routeName;

    if (!hasMorningPlanStoreData(onboardingState)) {
      console.log("Restoring morning plan state from user info");
      const restoredAnswers = buildMorningPlanAnswers(effectiveUserInfo);

      void updateOnboardingData({
        answers: {
          ...onboardingState.answers,
          ...restoredAnswers,
        },
        currentStepId: MORNING_PLAN_STEP_ID,
        usualWakeTime: effectiveUserInfo.usualWakeTime,
        idealWakeTime: effectiveUserInfo.idealWakeTime,
        targetWakeTime: effectiveUserInfo.idealWakeTime,
        firstWaykTime: effectiveUserInfo.firstWaykTime,
        savedMinutesPerMorning: effectiveUserInfo.savedMinutesPerMorning,
        savedHoursPerMonth: effectiveUserInfo.savedHoursPerMonth,
        selectedMissionId: effectiveUserInfo.selectedMissionId,
        selectedMissionTitle: effectiveUserInfo.selectedMissionTitle,
        wakeDays: effectiveUserInfo.wakeDays
          .map((day) => WAKE_DAY_ID_BY_ENUM[day as keyof typeof WAKE_DAY_ID_BY_ENUM])
          .filter(Boolean),
        missionSoundMode: effectiveUserInfo.missionSoundMode
          ? "ring-during-mission"
          : "pause-unless-left-app",
      }).catch((error) => {
        console.warn("Failed to persist restored morning plan state", error);
      });
    } else {
      void updateOnboardingData({ currentStepId: MORNING_PLAN_STEP_ID }).catch((error) => {
        console.warn("Failed to persist morning plan step", error);
      });
    }

    router.replace(morningPlanRoute as any);
  };

  const handleRestorePurchase = () => {
    requestTrackingPermissionAndSyncAttribution()
      .then(() => restorePermissions())
      .then((customerInfo) => {
        if (Object.keys(customerInfo.entitlements.active).length === 0) return;

        return updateOnboardingData({
          currentStepId: COMPLETION_STEP_ID,
          isOnboardingComplete: true,
        }).then(() => router.replace(ROUTES.home as any));
      })
      .catch((error) => {
        console.warn("Failed to restore purchases", error);
      });
  };

  const saveOnboardingUserInfo = async () => {
    const onboardingData = useOnboardingStore.getState().data;
    const response = await saveUserInfoMutation({
      input: mapOnboardingDataToUserInfo(onboardingData),
    });

    if (!response.data?.saveUserInfo) {
      // throw new Error("saveUserInfo returned false");
      return;
    }

    if (onboardingData.referralCodeValidated && onboardingData.referralCode) {
      try {
        await markAsReferredMutation({
          referralCode: onboardingData.referralCode,
        });
      } catch (error) {
        console.warn("Failed to activate referral code", error);
      }
    }

    const alarmsResponse = await getAlarmsQuery();
    const existingAlarms = alarmsResponse.data?.getAlarms ?? [];

    if (existingAlarms.length === 0) {
      const alarmResponse = await createAlarmMutation({
        input: mapOnboardingDataToCreateAlarm(onboardingData),
      });

      if (!alarmResponse.data?.createAlarm) {
        throw new Error("createAlarm returned empty response");
      }

      analytics.capture(ANALYTICS_EVENTS.alarmCreated, {
        alarm_source: "onboarding",
        mission_type: onboardingData.selectedMissionId,
        active_day_count: onboardingData.wakeDays?.length,
      });
    }

    await syncOnboardingNotification(onboardingData.notificationsEnabled);

    analytics.capture(ANALYTICS_EVENTS.onboardingCompleted, {
      selected_mission: onboardingData.selectedMissionId,
      active_day_count: onboardingData.wakeDays?.length,
      notifications_enabled: onboardingData.notificationsEnabled === true,
      referral_used: onboardingData.referralCodeValidated === true,
    });

    setIsOnboardingInProgress(false);
  };

  const handlePurchaseFlow = async (planType: keyof typeof PLAN) => {
    analytics.capture(ANALYTICS_EVENTS.paywallPlanSelected, {
      paywall_variant: "onboarding_main",
      plan_type: planType,
    });
    await updateOnboardingData({ selectedPlanType: planType });
    await requestTrackingPermissionAndSyncAttribution();
    const result = await purchasePackage(planType, setIsPaywallLoading, null, async () => {
      if (planType === "RC_ANNUAL") {
        await trackAppsFlyerStartTrial(`paywall_${selectedPaywallPlan}`);
      } else {
        await trackAppsFlyerSubscription(`paywall_${selectedPaywallPlan}`);
      }
      await updateOnboardingData({
        currentStepId: COMPLETION_STEP_ID,
        isOnboardingComplete: true,
      });
      if (!rootNavigationState?.key) return;
      router.replace(ROUTES.home as any);
    });

    if (result.userCancelled) {
      await openOneTimeOffer();
    }
  };

  if (blueprint?.layout === "referral-code") {
    return (
      <AlarmOnboardingFrame
        title={step.title}
        subtitle={step.subtitle}
        continueLabel={
          referralCodeInput.trim()
            ? t("onboardingReferralActivate")
            : t("onboardingReferralNext")
        }
        onContinue={handleReferralCodeContinue}
        continueDisabled={isAdvancing || isReferralCodeChecking}
        showBack
        showProgress
      >
        <ReferralCodeBody
          value={referralCodeInput}
          error={referralCodeError}
          isChecking={isReferralCodeChecking}
          onChangeText={(value) => {
            setReferralCodeInput(value);
            if (referralCodeError) setReferralCodeError(null);
          }}
          onClear={() => {
            setReferralCodeInput("");
            setReferralCodeError(null);
          }}
        />
      </AlarmOnboardingFrame>
    );
  }

  if (blueprint?.layout === "trial-photo") {
    return (
      <AlarmOnboardingFrame
        title={step.title}
        showBack={false}
        showProgress={false}
        showTitle={false}
        scrollEnabled={false}
      >
        <TrialPhotoPaywall
          missionTitle={selectedMission?.title ?? "Find Plant"}
          missionSubtitle={selectedMission?.subtitle ?? "to turn off your alarm"}
          loading={isAdvancing}
          onContinue={() => advanceStep({ answerLabel: "Accepted free trial intro" })}
          onRestore={handleRestorePurchase}
        />
      </AlarmOnboardingFrame>
    );
  }

  if (blueprint?.layout === "paywall-proof") {
    return (
      <AlarmOnboardingFrame
        title={step.title}
        showBack={false}
        showProgress={false}
        showTitle={false}
        scrollEnabled={false}
      >
        <PaywallProofScreen
          loading={isPaywallLoading}
          isSheetVisible={isPlansSheetVisible}
          selectedPlan={selectedPaywallPlan}
          priceCopy={paywallPriceCopy}
          onStartTrial={() => handlePurchaseFlow("RC_ANNUAL")}
          onViewAllPlans={() => {
            void updateOnboardingData({ viewedAllPlans: true });
            setIsPlansSheetVisible(true);
          }}
          onCloseSheet={() => setIsPlansSheetVisible(false)}
          onSelectPlan={(plan) => {
            setSelectedPaywallPlan(plan);
            analytics.capture(ANALYTICS_EVENTS.paywallPlanSelected, {
              paywall_variant: "all_plans_sheet",
              plan_type: plan,
            });
          }}
          onSheetContinue={() =>
            handlePurchaseFlow(
              selectedPaywallPlan === "yearly" ? "RC_ANNUAL" : "RC_MONTHLY"
            )
          }
          onExit={() => {
            const handler = hasDismissedOneTimeOffer ? openMorningPlan : openOneTimeOffer;
            console.log("Handling paywall exit", {
              offerDismissed: hasDismissedOneTimeOffer,
            });

            handler().catch((error) => {
              console.warn("Failed to handle paywall exit", error);
            });
          }}
        />
      </AlarmOnboardingFrame>
    );
  }

  return (
    <AlarmOnboardingFrame
      title={step.title}
      subtitle={frameSubtitle}
      continueLabel={continueLabel}
      onContinue={isSetupProgressStep ? undefined : handleContinue}
      continueDisabled={continueDisabled}
      secondaryContinueLabel={t("onboardingNotNow")}
      onSecondaryContinue={
        !isSetupProgressStep && blueprint?.layout === "reminder" ? handleNotNow : undefined
      }
      showBack={!isSetupProgressStep}
      showProgress={!isSetupProgressStep}
      showTitle={!usesCustomTitle && !isSetupProgressStep && blueprint?.layout !== "morning-plan"}
      backTarget={step.id === FIRST_ONBOARDING_STEP_ID ? "/get-started" : undefined}
      scrollEnabled={!isCommitmentStep && !isSetupProgressStep}
    >
      {step.options?.length ? (
        <View style={styles.options}>
          {step.options.map((option) => (
            <AlarmOptionCard
              key={option.id}
              option={option}
              selected={selectedValue === option.id}
              onPress={() =>
                answerStep(step.id, option.id, step.answerType, option.label)
              }
            />
          ))}
        </View>
      ) : (
        <BlueprintBody
          step={step}
          groupedSteps={groupedSteps}
          hasSignature={hasSignature}
          onSignatureChange={setHasSignature}
          onAutoComplete={() => {
            advanceStep({ answerLabel: "Completed" }).catch(() => {});
          }}
        />
      )}
    </AlarmOnboardingFrame>
  );
}

function BlueprintBody({
  step,
  groupedSteps,
  hasSignature,
  onSignatureChange,
  onAutoComplete,
}: {
  step: OnboardingStep;
  groupedSteps?: OnboardingStep[];
  hasSignature?: boolean;
  onSignatureChange?: (signed: boolean) => void;
  onAutoComplete?: () => void;
}) {
  const blueprint = getScreenBlueprint(step.referenceId);

  switch (blueprint?.layout) {
    case "energy-chart":
      return <EnergyChart />;
    case "timeline-compare":
      return <TimelineCompare />;
    case "science-card":
      return <ScienceCard />;
    case "time-picker":
      return <TimePickerStep step={step} />;
    case "metric-summary":
      return blueprint.id === "target" ? (
        <TargetSummary />
      ) : (
        <MetricSummary subtitle={blueprint.subtitle} />
      );
    case "quote":
      return <QuoteCard subtitle={blueprint.subtitle} />;
    case "mission-list":
      return <MissionList step={step} missions={blueprint.missions ?? []} />;
    case "alarm-preview":
      return <AlarmPreview />;
    case "mission-explainer":
      return <MissionExplainer subtitle={blueprint.subtitle} />;
    case "days":
      return <DaysList step={step} />;
    case "sound-choice":
      return <SoundChoice step={step} />;
    case "rating":
      return <RatingProof />;
    case "source":
      return null;
    case "reminder":
      return <NotificationsIcon />;
    case "commitment-empty":
      return (
        <CommitmentCard
          signed={Boolean(hasSignature)}
          onSignatureChange={onSignatureChange}
        />
      );
    case "commitment-signed":
      return (
        <CommitmentCard
          signed={Boolean(hasSignature)}
          onSignatureChange={onSignatureChange}
        />
      );
    case "setup-progress":
      return <SetupProgress onComplete={onAutoComplete} />;
    case "morning-plan":
      return <MorningPlan groupedSteps={groupedSteps} />;
    case "trial-photo":
      return <TrialPhoto />;
    case "trial-reminder":
      return <TrialReminder />;
    case "paywall-plans":
      return <PaywallProof />;
    default:
      return <CenteredIcon icon="sparkle" />;
  }
}

function ReferralCodeBody({
  value,
  error,
  isChecking,
  onChangeText,
  onClear,
}: {
  value: string;
  error: string | null;
  isChecking: boolean;
  onChangeText: (value: string) => void;
  onClear: () => void;
}) {
  return (
    <View style={styles.referralWrap}>
      <LiquidGlassSurface
        style={styles.referralCard}
        contentStyle={styles.referralCardContent}
      >
        {/* <View style={styles.bigIconBubble}>
          <Gift size={48} color={ONBOARDING_THEME.accentStrong} />
        </View> */}

        <View style={styles.referralInputShell}>
          <TextInput
            value={value}
            onChangeText={(nextValue) =>
              onChangeText(nextValue.replace(/\s+/g, "").toUpperCase())
            }
            placeholder={t("onboardingReferralPlaceholder")}
            placeholderTextColor={ONBOARDING_THEME.textSoft}
            autoCapitalize="characters"
            autoCorrect={false}
            editable={!isChecking}
            maxLength={24}
            returnKeyType="done"
            style={styles.referralInput}
          />
          {value ? (
            <Pressable
              onPress={onClear}
              disabled={isChecking}
              accessibilityRole="button"
              accessibilityLabel={t("commonClose")}
              style={styles.referralClearButton}
            >
              <X size={18} color={ONBOARDING_THEME.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {isChecking ? (
          <View style={styles.referralStatusRow}>
            <ActivityIndicator size="small" color={ONBOARDING_THEME.accentStrong} />
            <Text style={styles.referralStatusText}>
              {t("onboardingReferralChecking")}
            </Text>
          </View>
        ) : null}

        {error ? <Text style={styles.referralErrorText}>{error}</Text> : null}

        <Text style={styles.referralHint}>{t("onboardingReferralHint")}</Text>
      </LiquidGlassSurface>
    </View>
  );
}

function EnergyChart() {
  return (
    <LiquidGlassSurface style={styles.largeCard} contentStyle={styles.chartCard}>
      <Text style={styles.cardTitle}>Morning Energy Levels</Text>
      <Image source={require("@/assets/images/gets-out-of-bed.png")} style={styles.energyChart} resizeMode="contain" />
      <Text style={styles.centerMuted}>
        Avoid the groggy zone. Mornix launches you straight into alertness.
      </Text>
    </LiquidGlassSurface>
  );
}

function TimelineCompare() {
  const cardEntrance = useRef(new Animated.Value(0)).current;
  const rowEntrances = useRef(
    Array.from({ length: 10 }, () => new Animated.Value(0))
  ).current;
  const bad: [string, string, typeof Bell][] = [
    ["7:00", "Alarm", Bell],
    ["7:09", "Snooze", Moon],
    ["7:18", "Snooze", Moon],
    ["7:27", "Panic", Flame],
  ];
  const good: [string, string, typeof Bell][] = [
    ["7:00", "Alarm", Bell],
    ["7:01", "Mission", Check],
    ["7:02", "Started", Sun],
  ];

  useEffect(() => {
    cardEntrance.setValue(0);
    rowEntrances.forEach((value) => value.setValue(0));

    Animated.sequence([
      Animated.timing(cardEntrance, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.stagger(
        36,
        rowEntrances.map((value) =>
          Animated.timing(value, {
            toValue: 1,
            duration: 220,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          })
        )
      ),
    ]).start();
  }, [cardEntrance, rowEntrances]);

  const cardAnimatedStyle = {
    opacity: cardEntrance,
    transform: [
      {
        translateY: cardEntrance.interpolate({
          inputRange: [0, 1],
          outputRange: [8, 0],
        }),
      },
    ],
  };

  return (
    <Animated.View style={[styles.animatedCardWrap, cardAnimatedStyle]}>
      <Image />
      <Image source={require("@/assets/images/alarm-path.png")} style={styles.alarmPath} resizeMode="contain" />
    </Animated.View>
  );
}

function TimelineColumn({
  title,
  tint,
  items,
  entrances,
}: {
  title: string;
  tint: string;
  items: [string, string, typeof Bell][];
  entrances: Animated.Value[];
}) {
  return (
    <View style={styles.timelineColumn}>
      <Animated.View
        style={[
          {
            opacity: entrances[0],
            transform: [
              {
                  translateY: entrances[0].interpolate({
                    inputRange: [0, 1],
                    outputRange: [6, 0],
                  }),
                },
              ],
          },
        ]}
      >
        <Text style={[styles.timelineTitle, { color: tint }]}>{title}</Text>
      </Animated.View>
      {items.map(([time, label, Icon], index) => (
        <Animated.View
          key={`${time}-${label}`}
          style={[
            styles.timelineItem,
            {
              opacity: entrances[index + 1],
              transform: [
                {
                  translateY: entrances[index + 1].interpolate({
                    inputRange: [0, 1],
                    outputRange: [6, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={[styles.timelineIcon, { backgroundColor: tint }]}>
            <Icon size={16} color={ONBOARDING_THEME.darkButtonText} />
          </View>
          <View>
            <Text style={styles.timelineTime}>{time}</Text>
            <Text style={styles.timelineLabel}>{label}</Text>
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

function ScienceCard() {
  return (
    <LiquidGlassSurface style={styles.largeCard} contentStyle={styles.centerCard}>
      <Image source={require("@/assets/images/biology-not-laziness.png")} style={styles.biologyNotLaziness} resizeMode="contain" />
      <Text style={styles.centerTitle}>Your brain is still booting</Text>
    </LiquidGlassSurface>
  );
}

function useTargetMetrics() {
  const data = useOnboardingStore((state) => state.data);
  const idealWakeTime =
    parseClockTime(data.answers[IDEAL_WAKE_STEP_ID]?.value) ?? createTimeValue(6, 0);
  const usualWakeTime =
    parseClockTime(data.answers[USUAL_WAKE_STEP_ID]?.value) ?? addMinutes(idealWakeTime, 30);
  const selectedDifference =
    getMinutesSinceMidnight(usualWakeTime) - getMinutesSinceMidnight(idealWakeTime);
  const savedMinutes = Math.max(30, selectedDifference);
  const monthlyHours = Math.round((savedMinutes * 30) / 60);

  return {
    targetTime: formatClockTime(idealWakeTime),
    savedMinutes,
    monthlyHours,
  };
}

function TargetSummary() {
  const { targetTime, savedMinutes, monthlyHours } = useTargetMetrics();

  return (
    <View style={styles.targetSummary}>
      <View style={styles.targetTitleWrap}>
        <Text style={styles.targetTitle}>
          {t("onboardingTargetTitlePrefix")}{" "}
          <Text style={styles.targetTime}>{targetTime}</Text>{" "}
          {t("onboardingTargetTitleSuffix")}
        </Text>
      </View>
      <View style={styles.targetMetrics}>
        <Text style={styles.targetMinutes}>
          +{savedMinutes} {t("onboardingTargetMinutes")}
        </Text>
        <Text style={styles.targetHours}>
          +{monthlyHours} {t("onboardingTargetHours")}
        </Text>
      </View>
    </View>
  );
}

function MetricSummary({ subtitle }: { subtitle?: string }) {
  const isFiveX = subtitle?.includes("5x");

  if (isFiveX) {
    return (
      <Image
        source={require("@/assets/images/5x-faster.png")}
        style={styles.fiveXFasterImage}
        resizeMode="contain"
      />
    );
  }

  return (
    <LiquidGlassSurface style={styles.largeCard} contentStyle={styles.centerCard}>
      <View style={styles.bigIconBubble}>
        <Clock size={48} color={ONBOARDING_THEME.accentStrong} />
      </View>
      <Text style={styles.metricValue}>+100</Text>
      <Text style={styles.centerMuted}>
        +100 minutes every morning. +50 hours this month.
      </Text>
    </LiquidGlassSurface>
  );
}

function AlarmPreview() {
  return (
    <LiquidGlassSurface style={styles.largeCard} contentStyle={styles.centerCard}>
      <Text style={styles.previewApp}>Mornix</Text>
      <View style={styles.objectCard}>
        <Search size={42} color={ONBOARDING_THEME.accentStrong} />
        <Text style={styles.cardTitle}>Analyzing Plant</Text>
        <Text style={styles.centerMuted}>Nearly there</Text>
      </View>
      <Text style={styles.tryIt}>Try It</Text>
    </LiquidGlassSurface>
  );
}

function MissionExplainer({ subtitle }: { subtitle?: string }) {
  return (
    <LiquidGlassSurface style={styles.largeCard} contentStyle={styles.centerCard}>
      <View style={styles.iconCluster}>
        <Search size={34} color={ONBOARDING_THEME.accentStrong} />
        <Sun size={38} color={ONBOARDING_THEME.gradientStart} />
        <Check size={34} color={ONBOARDING_THEME.success} />
      </View>
      <Text style={styles.centerMuted}>{subtitle}</Text>
    </LiquidGlassSurface>
  );
}

function RatingProof() {
  return (
    <View style={styles.reviews}>
       <Image source={require("@/assets/images/five-stars.png")}
            style={styles.fiveStars}
                resizeMode="contain"
            />
    </View>
  );
}

function CenteredIcon({ icon }: { icon: keyof typeof DEFAULT_BLUEPRINT_ICONS }) {
  const Icon = DEFAULT_BLUEPRINT_ICONS[icon];
  return (
    <View style={styles.centerOnly}>
      <View style={styles.bigIconBubble}>
        <Icon size={52} color={ONBOARDING_THEME.accentStrong} />
      </View>
    </View>
  );
}

function NotificationsIcon() {
  return (
    <View style={styles.centerTop}>
      <Image source={require("@/assets/images/notifications.png")}
            style={styles.notificationsIcon}
                resizeMode="contain"
            />
    </View>
  );
}

type SignaturePoint = {
  x: number;
  y: number;
};

function CommitmentCard({
  signed,
  onSignatureChange,
}: {
  signed: boolean;
  onSignatureChange?: (signed: boolean) => void;
}) {
  const [strokes, setStrokes] = useState<SignaturePoint[][]>([]);
  const currentStroke = useRef<SignaturePoint[]>([]);
  const hasStarted = useRef(false);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          const { locationX, locationY } = event.nativeEvent;
          currentStroke.current = [{ x: locationX, y: locationY }];
          hasStarted.current = true;
          setStrokes((previous) => [...previous, currentStroke.current]);
          onSignatureChange?.(true);
        },
        onPanResponderMove: (event) => {
          if (!hasStarted.current) return;

          const { locationX, locationY } = event.nativeEvent;
          currentStroke.current = [
            ...currentStroke.current,
            { x: locationX, y: locationY },
          ];
          setStrokes((previous) => [
            ...previous.slice(0, -1),
            currentStroke.current,
          ]);
        },
        onPanResponderRelease: () => {
          hasStarted.current = false;
        },
        onPanResponderTerminate: () => {
          hasStarted.current = false;
        },
      }),
    [onSignatureChange]
  );

  const pathData = strokes
    .map((stroke) =>
      stroke
        .map((point, index) =>
          `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`
        )
        .join(" ")
    )
    .join(" ");

  return (
    <LiquidGlassSurface
      style={styles.signatureCard}
      contentStyle={styles.signatureContent}
    >
      {signed ? (
        <View style={styles.signaturePad} {...panResponder.panHandlers}>
          <Svg style={styles.signatureDrawing}>
            <Path
              d={pathData}
              stroke={ONBOARDING_THEME.text}
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
          <View style={styles.signatureLine} />
        </View>
      ) : (
        <View style={styles.signaturePad} {...panResponder.panHandlers}>
          <Text style={styles.signHere}>Sign here</Text>
          <Text style={styles.signHint}>your commitment to wake up</Text>
          <View style={styles.signatureLine} />
        </View>
      )}
    </LiquidGlassSurface>
  );
}

const SETUP_DURATION_MS = 10_000;
const SETUP_START_PERCENT = 37;
const SETUP_STATUS_THRESHOLDS = [37, 52, 68, 84, 100] as const;

function SetupProgress({ onComplete }: { onComplete?: () => void }) {
  const [percent, setPercent] = useState(SETUP_START_PERCENT);
  const completionTriggered = useRef(false);
  const setupSteps = [
    t("onboardingSetupStatusGoals"),
    t("onboardingSetupStatusMission"),
    t("onboardingSetupStatusTone"),
    t("onboardingSetupStatusScheduling"),
    t("onboardingSetupStatusReceipt"),
  ];

  useEffect(() => {
    completionTriggered.current = false;
    setPercent(SETUP_START_PERCENT);

    const startedAt = Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const ratio = Math.min(elapsed / SETUP_DURATION_MS, 1);
      const nextPercent =
        SETUP_START_PERCENT + (100 - SETUP_START_PERCENT) * ratio;

      setPercent(nextPercent);

      if (ratio >= 1) {
        clearInterval(timer);

        if (!completionTriggered.current) {
          completionTriggered.current = true;
          onComplete?.();
        }
      }
    }, 120);

    return () => clearInterval(timer);
  }, [onComplete]);

  const roundedPercent = Math.round(percent);
  const completedCount = SETUP_STATUS_THRESHOLDS.filter(
    (threshold) => roundedPercent >= threshold
  ).length;
  const activeIndex =
    roundedPercent >= 100 ? -1 : Math.min(completedCount, setupSteps.length - 1);
  const currentLabel =
    activeIndex >= 0
      ? `${setupSteps[activeIndex]}...`
      : t("onboardingSetupDone");

  return (
    <View style={styles.setupScreen}>
      <Text style={styles.setupPercent}>{roundedPercent}%</Text>
      <Text style={styles.setupHeadline}>{t("onboardingSetupTitle")}</Text>

      <View style={styles.setupProgressCluster}>
        <ProgressBar progress={percent / 100} height={12} />
        <Text style={styles.setupProgressLabel}>{currentLabel}</Text>
      </View>

      <LiquidGlassSurface
        style={styles.setupCardModern}
        contentStyle={styles.setupCardModernContent}
      >
        {setupSteps.map((label, index) => (
          <SetupStatusRow
            key={label}
            label={label}
            complete={index < completedCount}
            active={index === activeIndex}
            isLast={index === setupSteps.length - 1}
          />
        ))}
      </LiquidGlassSurface>
    </View>
  );
}

function SetupStatusRow({
  label,
  complete = false,
  active = false,
  isLast = false,
}: {
  label: string;
  complete?: boolean;
  active?: boolean;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.setupStatusRow, !isLast && styles.setupStatusDivider]}>
      <Text
        style={[
          styles.setupStatusText,
          !complete && !active && styles.setupStatusTextMuted,
        ]}
      >
        {label}
      </Text>
      <View
        style={[
          styles.setupStatusIndicator,
          complete && styles.setupStatusIndicatorComplete,
          active && styles.setupStatusIndicatorActive,
        ]}
      >
        {complete ? (
          <Check size={18} color={ONBOARDING_THEME.darkButtonText} />
        ) : active ? (
          <Sparkles size={16} color={ONBOARDING_THEME.accentStrong} />
        ) : null}
      </View>
    </View>
  );
}

function MorningPlan({ groupedSteps }: { groupedSteps?: OnboardingStep[] }) {
  const data = useOnboardingStore((state) => state.data);
  const [now, setNow] = useState(() => new Date());
  const selectedMissionId = data.answers["step-5472080595203593339"]?.value;
  const selectedDaysValue = data.answers["step-5472080595203593344"]?.value;
  const firstWaykValue = data.answers[FIRST_WAYK_TIME_STEP_ID]?.value;
  const firstWaykTime =
    parseClockTime(firstWaykValue) ??
    parseClockTime(data.answers[IDEAL_WAKE_STEP_ID]?.value) ??
    createTimeValue(6, 0);
  const firstWaykTimeLabel = getFirstWaykTimeLabel(
    firstWaykValue,
    data.answers[IDEAL_WAKE_STEP_ID]?.value
  );
  const selectedDays = Array.isArray(selectedDaysValue)
    ? selectedDaysValue.filter((item): item is string => typeof item === "string")
    : [];
  const activeDays = selectedDays.length > 0 ? selectedDays : DEFAULT_WAKE_DAY_IDS;
  const missionBlueprint = getScreenBlueprint("5472080595203593339");
  const selectedMission = missionBlueprint?.missions?.find(
    (mission) => mission.id === selectedMissionId
  ) ?? missionBlueprint?.missions?.[0];
  const nextAlarmDate = getNextAlarmDate(firstWaykTime, activeDays, now);
  const countdownLabel = formatCountdown(nextAlarmDate.getTime() - now.getTime());
  const nextAlarmDayTimeLabel = `${getWeekdayShortLabel(
    nextAlarmDate
  )} ${firstWaykTimeLabel}`;
  const nearestDayLabel = getWeekdayDayLabel(nextAlarmDate);
  const missionTitle = selectedMission?.title ?? "Object Hunt";
  const missionActionLabel = t("onboardingMorningPlanCompleteMission", {
    mission: missionTitle,
  });
  const selectedDayCount = activeDays.length;
  const showReceipt = true;

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <View style={styles.planWrap}>
      <View style={styles.planHero}>
        <Image
          source={require("@/assets/images/five-stars.png")}
          style={styles.planStars}
          resizeMode="contain"
        />
        <Text style={styles.planHeroTitle}>{t("onboardingMorningPlanTitle")}</Text>
        <Text style={styles.planHeroSubtitle}>
          {t("onboardingMorningPlanSubtitle", { time: firstWaykTimeLabel })}
        </Text>
      </View>

      <View style={styles.planChips}>
        <PlanChip
          icon={<Clock size={16} color={ONBOARDING_THEME.gradientMiddle} />}
          label={t("onboardingMorningPlanStartsIn", { time: countdownLabel })}
        />
        <PlanChip
          icon={<Sparkles size={16} color={ONBOARDING_THEME.gradientMiddle} />}
          label={nextAlarmDayTimeLabel}
        />
        <PlanChip
          icon={renderPlanIcon(selectedMission?.icon, 16)}
          label={missionTitle}
        />
        <PlanChip
          icon={<Bell size={16} color={ONBOARDING_THEME.gradientMiddle} />}
          label={t("onboardingMorningPlanSparkles")}
        />
      </View>

      <ChevronDown size={24} color={ONBOARDING_THEME.textSoft} style={styles.planChevron} />

      <LiquidGlassSurface style={styles.planCardModern} contentStyle={styles.planCardModernContent}>
        <Text style={styles.planOverline}>{t("onboardingMorningPlanTomorrow")}</Text>
        <View style={styles.planTimeline}>
          <PlanTimelineRow
            icon={
              <Image
                source={require("@/assets/images/notifications.png")}
                style={styles.planTimelineAsset}
                resizeMode="contain"
              />
            }
            text={t("onboardingMorningPlanAlarmRings", { time: firstWaykTimeLabel })}
            showLine
          />
          <PlanTimelineRow
            icon={renderPlanIcon(selectedMission?.icon, 40)}
            text={missionActionLabel}
            showLine
          />
          <PlanTimelineRow
            icon={<Check size={40} color={ONBOARDING_THEME.accent} />}
            text={t("onboardingMorningPlanDayStarted")}
          />
        </View>
        <Text style={styles.planMomentum}>
          {t("onboardingMorningPlanMomentum")}
        </Text>
      </LiquidGlassSurface>

      {showReceipt ? (
        <>
          <ChevronDown size={24} color={ONBOARDING_THEME.textSoft} style={styles.planChevron} />

          <View style={styles.receiptSection}>
            <Text style={styles.planOverline}>{t("onboardingMorningPlanWakeReceipt")}</Text>

            <LiquidGlassSurface
              style={styles.receiptHero}
              contentStyle={styles.receiptHeroContent}
            >
              <Image
                source={
                  MORNING_PLAN_RECEIPT_IMAGE_URL
                    ? { uri: MORNING_PLAN_RECEIPT_IMAGE_URL }
                    : require("@/assets/images/mission-default-background.png")
                }
                style={styles.receiptHeroImage}
                contentFit="cover"
              />
              <View style={styles.receiptHeroFooter}>
                <View style={styles.receiptHeroTimeWrap}>
                  {/* <View style={styles.receiptHeroIconShell}> */}
                    {/* <Image
                      source={require("@/assets/images/notifications.png")}
                      style={styles.receiptHeroIcon}
                      resizeMode="contain"
                    /> */}
                  {/* </View> */}
                  <Text style={styles.receiptHeroTime}>{firstWaykTimeLabel}</Text>
                </View>
                <View style={styles.receiptHeroMeta}>
                  <Text style={styles.receiptHeroDate}>{nearestDayLabel}</Text>
                </View>
              </View>
            </LiquidGlassSurface>

            <ChevronDown
              size={24}
              color={ONBOARDING_THEME.textSoft}
              style={styles.planChevron}
            />

            <LiquidGlassSurface
              style={styles.receiptCardModern}
              contentStyle={styles.receiptCardModernContent}
            >
              <Text style={styles.receiptTitle}>
                {t("onboardingMorningPlanReceiptTitle")}
              </Text>
              <Text style={styles.receiptSubtitle}>
                {t("onboardingMorningPlanReceiptSubtitle", {
                  count: selectedDayCount,
                })}
              </Text>
              <View style={styles.receiptDays}>
                {WEEKDAY_SEQUENCE.map((day) => {
                  const isActive = activeDays.includes(day.id);

                  return (
                    <View
                      key={day.id}
                      style={[
                        styles.receiptDayBubble,
                        isActive && styles.receiptDayBubbleActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.receiptDayText,
                          isActive && styles.receiptDayTextActive,
                        ]}
                      >
                        {day.short}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </LiquidGlassSurface>
          </View>
        </>
      ) : null}
    </View>
  );
}

function PlanChip({
  icon,
  label,
}: {
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <View style={styles.planChipModern}>
      <View style={styles.planChipIcon}>{icon}</View>
      <Text style={styles.planChipTextModern}>{label}</Text>
    </View>
  );
}

function PlanTimelineRow({
  icon,
  text,
  showLine = false,
}: {
  icon: React.ReactNode;
  text: string;
  showLine?: boolean;
}) {
  return (
    <View style={styles.planTimelineRow}>
      <View style={styles.planTimelineRail}>
        <View style={styles.planTimelineIcon}>{icon}</View>
        {showLine ? <View style={styles.planTimelineLine} /> : null}
      </View>
      <View style={styles.planTimelineCopy}>
        <Text style={styles.planTimelineText}>{text}</Text>
      </View>
    </View>
  );
}

function renderPlanIcon(
  icon: MissionItem["icon"] | undefined,
  size: number
) {
  if (!icon) {
    return <Sparkles size={size} color={ONBOARDING_THEME.gradientMiddle} />;
  }

  if (typeof icon === "function") {
    const Icon = icon;
    return <Icon size={size} color={ONBOARDING_THEME.gradientMiddle} />;
  }

  return (
    <Image
      source={icon}
      style={{ width: size + 8, height: size + 8 }}
      resizeMode="contain"
    />
  );
}

const DEFAULT_WAKE_DAY_IDS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

const WEEKDAY_SEQUENCE = [
  { id: "sunday", short: "S" },
  { id: "monday", short: "M" },
  { id: "tuesday", short: "T" },
  { id: "wednesday", short: "W" },
  { id: "thursday", short: "T" },
  { id: "friday", short: "F" },
  { id: "saturday", short: "S" },
] as const;

function getNextAlarmDate(time: Date, dayIds: readonly string[], now: Date) {
  let nextDate: Date | undefined;

  for (const dayId of dayIds) {
    const candidate = new Date(now);
    const targetDay = WEEKDAY_SEQUENCE.findIndex((day) => day.id === dayId);
    const deltaDays = (targetDay - now.getDay() + 7) % 7;

    candidate.setDate(now.getDate() + deltaDays);
    candidate.setHours(time.getHours(), time.getMinutes(), 0, 0);

    if (candidate.getTime() <= now.getTime()) {
      candidate.setDate(candidate.getDate() + 7);
    }

    if (!nextDate || candidate.getTime() < nextDate.getTime()) {
      nextDate = candidate;
    }
  }

  return nextDate ?? new Date(now);
}

function formatCountdown(diffMs: number) {
  const safeMs = Math.max(0, diffMs);
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${hours}h ${minutes}m ${seconds}s`;
}

function getWeekdayShortLabel(date: Date) {
  return date.toLocaleDateString("en-US", { weekday: "short" });
}

function getWeekdayDayLabel(date: Date) {
  return `${date.toLocaleDateString("en-US", {
    weekday: "short",
  })} ${date.getDate()}`;
}

function TrialPhoto() {
  return (
    <LiquidGlassSurface style={styles.largeCard} contentStyle={styles.centerCard}>
      <Camera size={58} color={ONBOARDING_THEME.accentStrong} />
      <Text style={styles.cardTitle}>Find Plant</Text>
      <Text style={styles.centerMuted}>A mission preview for your first alarm.</Text>
      <Text style={styles.noPayment}>No Payment Due Now</Text>
    </LiquidGlassSurface>
  );
}

function TrialReminder() {
  return (
    <LiquidGlassSurface style={styles.largeCard} contentStyle={styles.centerCard}>
      <Bell size={58} color={ONBOARDING_THEME.accentStrong} />
      <Text style={styles.noPayment}>No Payment Due Now</Text>
      <Text style={styles.centerMuted}>We will remind you before your free trial ends.</Text>
    </LiquidGlassSurface>
  );
}

function PaywallProof() {
  return (
    <View style={styles.paywall}>
      <Text style={styles.cardTitle}>{t("onboardingProofPaywallTitle")}</Text>
      <Text style={styles.centerMuted}>{t("onboardingProofPaywallSubtitleLoading")}</Text>
      <Text style={styles.noPayment}>{t("onboardingNoPaymentNow")}</Text>
    </View>
  );
}
