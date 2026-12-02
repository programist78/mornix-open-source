import { LinearGradient } from "expo-linear-gradient";
import { Video, ResizeMode } from "expo-av";
import { BlurView } from "expo-blur";
import { X, Check, TriangleAlert } from "lucide-react-native";
import type { PurchasesPackage } from "react-native-purchases";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import React, { useEffect, useRef } from "react";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/Text";
import LiquidGlassSurface from "@/components/onboarding/LiquidGlassSurface";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { t } from "@/const/translations";
import { requestTrackingPermissionAndSyncAttribution } from "@/services/marketingAttribution";
import {
  findRevenueCatPackage,
  type RevenueCatPackageKind,
} from "@/utils/revenueCatPackages";

const TRIAL_PREVIEW_VIDEO_URL = process.env.EXPO_PUBLIC_TRIAL_PREVIEW_VIDEO_URL;
const PAYWALL_PROOF_IMAGE_URL = process.env.EXPO_PUBLIC_PAYWALL_PROOF_IMAGE_URL;

const TERMS_URL =
  process.env.EXPO_PUBLIC_TERMS_OF_SERVICE_URL ?? "";
const PRIVACY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL ?? "";

export type PaywallPlanChoice = "yearly" | "monthly";

export interface PaywallPriceCopy {
  proofSubtitle: string;
  yearlySubtitle: string;
  yearlyPrice: string;
  yearlyOldPrice?: string;
  monthlyPrice: string;
}

export interface OneTimeOfferPriceCopy {
  oldPrice: string;
  newPrice: string;
  yearlyMeta: string;
  planPrice: string;
}

export function buildPaywallPriceCopy({
  annualPackage,
  monthlyPackage,
}: {
  annualPackage?: PurchasesPackage;
  monthlyPackage?: PurchasesPackage;
}): PaywallPriceCopy {
  const annualPrice = annualPackage?.product.priceString;
  const annualMonthlyPrice = annualPackage?.product.pricePerMonthString;
  const monthlyPrice = monthlyPackage?.product.priceString;
  const priceLoading = t("onboardingPriceLoading");

  return {
    proofSubtitle:
      annualPrice && annualMonthlyPrice
        ? t("onboardingProofPaywallSubtitle", {
            monthlyPrice: annualMonthlyPrice,
            annualPrice,
          })
        : t("onboardingProofPaywallSubtitleLoading"),
    yearlySubtitle: annualPrice
      ? t("onboardingPlansYearlySubtitle", { annualPrice })
      : t("onboardingPlansYearlySubtitleLoading"),
    yearlyPrice: annualMonthlyPrice
      ? t("onboardingPlansYearlyPrice", { monthlyPrice: annualMonthlyPrice })
      : priceLoading,
    yearlyOldPrice: monthlyPrice
      ? t("onboardingPlansMonthlyPrice", { monthlyPrice })
      : undefined,
    monthlyPrice: monthlyPrice
      ? t("onboardingPlansMonthlyPrice", { monthlyPrice })
      : priceLoading,
  };
}

export function buildPaywallPriceCopyFromPackages(
  packages: PurchasesPackage[],
) {
  return buildPaywallPriceCopy({
    annualPackage: findRevenueCatPackage(packages, "annual"),
    monthlyPackage: findRevenueCatPackage(packages, "monthly"),
  });
}

export function buildOneTimeOfferPriceCopy({
  offerPackage,
  comparePackage,
}: {
  offerPackage?: PurchasesPackage;
  comparePackage?: PurchasesPackage;
}): OneTimeOfferPriceCopy {
  const annualPrice = offerPackage?.product.priceString;
  const monthlyPrice = offerPackage?.product.pricePerMonthString;
  const oldPrice = comparePackage?.product.priceString;
  const priceLoading = t("onboardingPriceLoading");

  return {
    oldPrice: oldPrice ?? "",
    newPrice: monthlyPrice
      ? t("onboardingOneTimeOfferNewPrice", { monthlyPrice })
      : priceLoading,
    yearlyMeta: annualPrice
      ? t("onboardingOneTimeOfferYearlyMeta", { annualPrice })
      : t("onboardingOneTimeOfferYearlyMetaLoading"),
    planPrice: monthlyPrice
      ? t("onboardingOneTimeOfferPlanPrice", { monthlyPrice })
      : priceLoading,
  };
}

export function buildOneTimeOfferPriceCopyFromPackages(
  packages: PurchasesPackage[],
) {
  return buildOneTimeOfferPriceCopy({
    offerPackage: findRevenueCatPackage(packages, "annualOffer"),
    comparePackage: findRevenueCatPackage(packages, "monthly"),
  });
}

export function getPaywallPackageFromPackages(
  packages: PurchasesPackage[],
  kind: RevenueCatPackageKind,
) {
  return findRevenueCatPackage(packages, kind);
}

export function TrialPhotoPaywall({
  missionTitle,
  missionSubtitle,
  loading,
  onContinue,
  onRestore,
}: {
  missionTitle: string;
  missionSubtitle: string;
  loading: boolean;
  onContinue: () => void;
  onRestore: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const isCompact = height < 900;
  const isVeryCompact = height < 760;

  return (
    <View
      style={[
        styles.screen,
        isCompact && styles.screenCompact,
        { paddingBottom: 0 },
      ]}
    >
      <View style={styles.trialMain}>
        <View style={styles.heroBlock}>
          <Text style={[styles.heroTitle, isCompact && styles.heroTitleCompact]}>
            {t("onboardingTrialPaywallTitle")}
          </Text>
        </View>

        <View
          accessibilityLabel={`${missionTitle}. ${missionSubtitle}`}
          style={[styles.previewShell, isCompact && styles.previewShellCompact]}
        >
          <View
            style={[
              styles.trialVideoPhoneFrame,
              isCompact && styles.trialVideoPhoneFrameCompact,
              isVeryCompact && styles.trialVideoPhoneFrameVeryCompact,
            ]}
          >
            <View style={styles.trialVideoSideButtonLeft} />
            <View style={styles.trialVideoSideButtonRight} />
            <View style={styles.trialVideoScreenClip}>
              {TRIAL_PREVIEW_VIDEO_URL ? (
                <Video
                  isLooping
                  isMuted
                  resizeMode={ResizeMode.COVER}
                  shouldPlay
                  source={{ uri: TRIAL_PREVIEW_VIDEO_URL }}
                  style={styles.trialVideo}
                  useNativeControls={false}
                />
              ) : (
                <Image
                  source={require("@/assets/images/mission-default-background.png")}
                  resizeMode="cover"
                  style={styles.trialVideo}
                />
              )}
            </View>
          </View>
        </View>
      </View>

      <BlurView
        intensity={34}
        tint="light"
        style={[
          styles.trialFooter,
          {
            paddingBottom: Math.max(insets.bottom + 6, isCompact ? 14 : 18),
          },
        ]}
      >
        <View
          style={[
            styles.paywallNoteRow,
            isCompact && styles.paywallNoteRowCompact,
            styles.trialPaywallNoteRow,
          ]}
        >
          <Check size={18} color={ONBOARDING_THEME.text} />
          <Text style={styles.paywallNoteText}>
            {t("onboardingNoPaymentDueNow")}
          </Text>
        </View>

        <BlackPaywallButton
          label={t("onboardingTrialPaywallCta")}
          onPress={onContinue}
          loading={loading}
        />

        <Text style={[styles.paywallMetaText, isCompact && styles.paywallMetaTextCompact]}>
          {t("onboardingNoCommitmentCancelAnytime")}
        </Text>

        <View style={[styles.legalRow, isCompact && styles.legalRowCompact]}>
          <Text style={styles.legalLink} onPress={() => openUrl(PRIVACY_URL)}>
            {t("onboardingPrivacyPolicyShort")}
          </Text>
          <Text style={styles.legalDivider}>•</Text>
          <Text style={styles.legalLink} onPress={onRestore}>
            {t("onboardingRestorePurchase")}
          </Text>
          <Text style={styles.legalDivider}>•</Text>
          <Text style={styles.legalLink} onPress={() => openUrl(TERMS_URL)}>
            {t("onboardingTermsOfUse")}
          </Text>
        </View>
      </BlurView>
    </View>
  );
}

export function PaywallProofScreen({
  loading,
  isSheetVisible,
  selectedPlan,
  priceCopy,
  onStartTrial,
  onViewAllPlans,
  onCloseSheet,
  onSelectPlan,
  onSheetContinue,
  onExit,
}: {
  loading: boolean;
  isSheetVisible: boolean;
  selectedPlan: PaywallPlanChoice;
  priceCopy: PaywallPriceCopy;
  onStartTrial: () => void;
  onViewAllPlans: () => void;
  onCloseSheet: () => void;
  onSelectPlan: (plan: PaywallPlanChoice) => void;
  onSheetContinue: () => void;
  onExit: () => void;
}) {
  const insets = useSafeAreaInsets();
  const handleExit = async () => {
    console.log("Paywall proof exit pressed");
    await requestTrackingPermissionAndSyncAttribution();
    onExit();
  };
  const handleViewAllPlans = async () => {
    await requestTrackingPermissionAndSyncAttribution();
    onViewAllPlans();
  };

  return (
    <>
      <View
        style={[
          styles.screen,
          styles.proofScreen,
          { paddingBottom: Math.max(18, insets.bottom + 12) },
        ]}
      >
        <View style={[styles.exitRow, styles.proofExitRow]}>
          <Pressable
            onPress={handleExit}
            accessibilityRole="button"
            style={({ pressed }) => [styles.exitButton, pressed && styles.pressed]}
            hitSlop={12}
          >
            <X size={20} color={ONBOARDING_THEME.text} />
          </Pressable>
        </View>

        <View style={styles.proofContent}>
          <View style={[styles.paywallHeader, { marginTop: Math.max(10, insets.top - 14) }]}>
            <Text style={styles.paywallMainTitle}>{t("onboardingProofPaywallTitle")}</Text>
            <Text style={styles.paywallMainSubtitle}>{priceCopy.proofSubtitle}</Text>
          </View>

          {PAYWALL_PROOF_IMAGE_URL ? (
            <Image
              source={{ uri: PAYWALL_PROOF_IMAGE_URL }}
              style={styles.paywallRating}
              resizeMode="contain"
            />
          ) : null}
        </View>

        <View style={styles.proofFooter}>
          <View style={[styles.paywallNoteRow, styles.proofNoteRow]}>
            <Check size={18} color={ONBOARDING_THEME.text} />
            <Text style={styles.paywallNoteText}>
              {t("onboardingNoPaymentNow")}
            </Text>
          </View>

          <BlackPaywallButton
            label={t("onboardingProofPaywallCta")}
            onPress={onStartTrial}
            loading={loading}
          />

          <Text style={styles.viewAllPlansLink} onPress={handleViewAllPlans}>
            {t("onboardingViewAllPlans")}
          </Text>
        </View>
      </View>

      <PlansSheet
        visible={isSheetVisible}
        selectedPlan={selectedPlan}
        priceCopy={priceCopy}
        loading={loading}
        onClose={onCloseSheet}
        onSelectPlan={onSelectPlan}
        onContinue={onSheetContinue}
      />
    </>
  );
}

export function OneTimeOfferContent({
  loading,
  priceCopy,
  onClose,
  onClaim,
}: {
  loading: boolean;
  priceCopy: OneTimeOfferPriceCopy;
  onClose: () => void;
  onClaim: () => void;
}) {
  return (
    <LinearGradient
      colors={[
        ONBOARDING_THEME.background,
        ONBOARDING_THEME.backgroundSoft,
        ONBOARDING_THEME.surfaceStrong,
      ]}
      locations={[0, 0.72, 1]}
      style={styles.offerScreen}
    >
      <SafeAreaView style={styles.offerSafeArea} edges={["top", "bottom"]}>
        <View style={styles.offerTopRow}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={({ pressed }) => [styles.offerCloseButton, pressed && styles.pressed]}
          >
            <X size={22} color={ONBOARDING_THEME.text} />
          </Pressable>
        </View>

        <View style={styles.offerHeader}>
          <Text style={styles.offerTitle}>{t("onboardingOneTimeOfferTitle")}</Text>
        </View>

        <View style={styles.offerHeroWrap}>
          <Text style={styles.offerSparkLeft}>✦</Text>
          <Text style={styles.offerSparkLeftSmall}>✦</Text>
          <LinearGradient
            colors={[
              ONBOARDING_THEME.gradientStart,
              ONBOARDING_THEME.gradientMiddle,
              ONBOARDING_THEME.gradientEnd,
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.offerHeroCard}
          >
            <View style={styles.offerHeroHighlight} />
            <Text style={styles.offerHeroPercent}>
              {t("onboardingOneTimeOfferPercent")}
            </Text>
            <Text style={styles.offerHeroForever}>
              {t("onboardingOneTimeOfferForever")}
            </Text>
          </LinearGradient>
          <Text style={styles.offerSparkRight}>✦</Text>
          <Text style={styles.offerSparkRightSmall}>✦</Text>
        </View>

        <Text style={styles.offerPriceLine}>
          {priceCopy.oldPrice ? (
            <>
              <Text style={styles.offerPriceOld}>{priceCopy.oldPrice}</Text>{" "}
            </>
          ) : null}
          {priceCopy.newPrice}
        </Text>

        <View style={styles.offerFooter}>
          <View style={styles.offerWarningRow}>
            <TriangleAlert size={22} color={ONBOARDING_THEME.text} />
            <Text style={styles.offerWarningText}>
              {t("onboardingOneTimeOfferWarning")}
            </Text>
          </View>

          <View style={styles.offerPlanCard}>
            <View style={styles.offerPlanRibbon}>
              <Text style={styles.offerPlanRibbonText}>
                {t("onboardingOneTimeOfferRibbon")}
              </Text>
            </View>
            <View style={styles.offerPlanRow}>
              <View>
                <Text style={styles.offerPlanTitle}>
                  {t("onboardingOneTimeOfferYearlyPlan")}
                </Text>
                <Text style={styles.offerPlanMeta}>
                  {priceCopy.yearlyMeta}
                </Text>
              </View>
              <Text style={styles.offerPlanPrice}>{priceCopy.planPrice}</Text>
            </View>
          </View>

          <BlackPaywallButton
            label={t("onboardingOneTimeOfferCta")}
            onPress={onClaim}
            loading={loading}
          />

          <Text style={styles.paywallMetaText}>
            {t("onboardingNoCommitmentCancelAnytime")}
          </Text>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

function PlansSheet({
  visible,
  selectedPlan,
  priceCopy,
  loading,
  onClose,
  onSelectPlan,
  onContinue,
}: {
  visible: boolean;
  selectedPlan: PaywallPlanChoice;
  priceCopy: PaywallPriceCopy;
  loading: boolean;
  onClose: () => void;
  onSelectPlan: (plan: PaywallPlanChoice) => void;
  onContinue: () => void;
}) {
  const handleClose = async () => {
    await requestTrackingPermissionAndSyncAttribution();
    onClose();
  };
  const handleSelectPlan = async (plan: PaywallPlanChoice) => {
    await requestTrackingPermissionAndSyncAttribution();
    onSelectPlan(plan);
  };
  const handleContinue = async () => {
    await requestTrackingPermissionAndSyncAttribution();
    onContinue();
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={handleClose}>
      <View style={styles.sheetBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <View style={styles.plansSheet}>
          <View style={styles.sheetHandle} />

          <PlanCard
            title={t("onboardingPlansYearlyTitle")}
            subtitle={priceCopy.yearlySubtitle}
            price={priceCopy.yearlyPrice}
            oldPrice={priceCopy.yearlyOldPrice}
            selected={selectedPlan === "yearly"}
            badge={t("onboardingPlansYearlyBadge")}
            onPress={() => handleSelectPlan("yearly")}
          />

          <PlanCard
            title={t("onboardingPlansMonthlyTitle")}
            subtitle={t("onboardingPlansMonthlySubtitle")}
            price={priceCopy.monthlyPrice}
            selected={selectedPlan === "monthly"}
            onPress={() => handleSelectPlan("monthly")}
          />

          <View style={styles.paywallNoteRow}>
            <Check size={18} color={ONBOARDING_THEME.text} />
            <Text style={styles.paywallNoteText}>
              {t("onboardingNoCommitmentCancelAnytime")}
            </Text>
          </View>

          <BlackPaywallButton
            label={t("onboardingContinue")}
            onPress={handleContinue}
            loading={loading}
          />

          <Text style={styles.sheetDismiss}>{t("onboardingCancelAnytimeShort")}</Text>
        </View>
      </View>
    </Modal>
  );
}

function PlanCard({
  title,
  subtitle,
  price,
  oldPrice,
  selected,
  badge,
  onPress,
}: {
  title: string;
  subtitle: string;
  price: string;
  oldPrice?: string;
  selected: boolean;
  badge?: string;
  onPress: () => void | Promise<void>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.planSelectCard,
        selected && styles.planSelectCardSelected,
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[
          styles.planRadio,
          badge && styles.planRadioWithBadge,
          selected && styles.planRadioSelected,
        ]}
      >
        {selected ? <Check size={14} color={ONBOARDING_THEME.darkButtonText} /> : null}
      </View>
      {selected ? (
        <View style={[styles.planSelectedPill, badge && styles.planSelectedPillWithBadge]}>
          <Text style={styles.planSelectedPillText}>{t("onboardingPlansSelected")}</Text>
        </View>
      ) : null}

      {badge ? (
        <View style={styles.planBadge}>
          <Text style={styles.planBadgeText}>{badge}</Text>
        </View>
      ) : null}

      <View style={[styles.planSelectRow, badge && styles.planSelectRowWithBadge]}>
        <View style={styles.planSelectCopy}>
          <Text style={styles.planSelectTitle}>{title}</Text>
          <Text style={styles.planSelectSubtitle}>{subtitle}</Text>
        </View>

        <View style={styles.planSelectPriceWrap}>
          {oldPrice ? <Text style={styles.planSelectOldPrice}>{oldPrice}</Text> : null}
          <Text style={styles.planSelectPrice}>{price}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function BlackPaywallButton({
  label,
  onPress,
  loading,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
}) {
  const shimmerProgress = useRef(new Animated.Value(0)).current;
  const pressBloom = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerProgress, {
          toValue: 1,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(shimmerProgress, {
          toValue: 0,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [shimmerProgress]);

  const shimmerTranslateX = shimmerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-360, 360],
  });
  const bloomOpacity = pressBloom.interpolate({
    inputRange: [0, 0.54, 1],
    outputRange: [0, 0.46, 0.28],
  });
  const bloomScale = pressBloom.interpolate({
    inputRange: [0, 1],
    outputRange: [0.58, 1.46],
  });

  const handlePressIn = () => {
    if (loading) return;
    pressBloom.stopAnimation();
    pressBloom.setValue(0);
    Animated.timing(pressBloom, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.timing(pressBloom, {
      toValue: 0,
      duration: 520,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.blackButton,
        pressed && !loading && styles.blackButtonPressed,
        loading && styles.blackButtonDisabled,
      ]}
    >
      <View style={styles.blackButtonGlow} />
      <LiquidGlassSurface
        intensity="prominent"
        interactive
        style={styles.blackButtonGlass}
        contentStyle={styles.blackButtonContent}
      >
        <LinearGradient
          colors={[
            ONBOARDING_THEME.gradientStart,
            ONBOARDING_THEME.gradientMiddle,
            ONBOARDING_THEME.gradientEnd,
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.blackButtonPressBloom,
            {
              opacity: bloomOpacity,
              transform: [{ scaleX: bloomScale }, { scaleY: bloomScale }],
            },
          ]}
        >
          <LinearGradient
            colors={[
              ONBOARDING_THEME.glassStroke,
              ONBOARDING_THEME.gradientStart,
              ONBOARDING_THEME.gradientEnd,
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.blackButtonShimmer,
            { transform: [{ translateX: shimmerTranslateX }, { rotate: "12deg" }] },
          ]}
        >
          <LinearGradient
            colors={[
              ONBOARDING_THEME.glassFill,
              ONBOARDING_THEME.glassStroke,
              ONBOARDING_THEME.glassFill,
            ]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <View style={styles.blackButtonHighlight} />
        {loading ? (
          <ActivityIndicator color={ONBOARDING_THEME.darkButtonText} />
        ) : (
          <Text style={styles.blackButtonText}>{label}</Text>
        )}
      </LiquidGlassSurface>
    </Pressable>
  );
}

async function openUrl(url: string) {
  if (!url) return;

  await requestTrackingPermissionAndSyncAttribution();

  Linking.openURL(url).catch((error) => {
    console.warn("Failed to open paywall URL", error);
  });
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    position: "relative",
    overflow: "hidden",
    paddingTop: 18,
    paddingBottom: 26,
  },
  paywallRating: {
    width: 330,
    height: 150,
  },
  proofScreen: {
    position: "relative",
    paddingTop: 0,
  },
  proofContent: {
    flexShrink: 1,
  },
  proofFooter: {
    marginTop: "auto",
    paddingTop: 22,
  },
  screenCompact: {
    paddingTop: 8,
  },
  trialMain: {
    flex: 1,
  },
  trialFooter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
    overflow: "hidden",
    paddingHorizontal: 22,
    paddingTop: 14,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
  },
  heroBlock: {
    alignItems: "center",
    paddingHorizontal: 12,
  },
  heroTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 28,
    lineHeight: 38,
    fontWeight: "700",
    textAlign: "center",
  },
  heroTitleCompact: {
    fontSize: 24,
    lineHeight: 31,
  },
  previewShell: {
    marginTop: 26,
    alignItems: "center",
    flexShrink: 1,
  },
  previewShellCompact: {
    marginTop: 14,
  },
  trialVideoPhoneFrame: {
    width: "76%",
    maxWidth: 320,
    aspectRatio: 0.47,
    borderRadius: 46,
    borderWidth: 3,
    borderColor: ONBOARDING_THEME.text,
    backgroundColor: ONBOARDING_THEME.text,
    padding: 7,
    shadowColor: ONBOARDING_THEME.text,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 28,
    elevation: 6,
  },
  trialVideoPhoneFrameCompact: {
    maxWidth: 282,
    borderRadius: 40,
    padding: 6,
  },
  trialVideoPhoneFrameVeryCompact: {
    maxWidth: 236,
  },
  trialVideoScreenClip: {
    flex: 1,
    borderRadius: 38,
    backgroundColor: ONBOARDING_THEME.surface,
    overflow: "hidden",
  },
  trialVideo: {
    width: "100%",
    height: "100%",
  },
  trialVideoSideButtonLeft: {
    position: "absolute",
    left: -6,
    top: "24%",
    width: 4,
    height: 62,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.text,
  },
  trialVideoSideButtonRight: {
    position: "absolute",
    right: -6,
    top: "38%",
    width: 4,
    height: 82,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.text,
  },
  paywallNoteRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 24,
  },
  paywallNoteRowCompact: {
    marginTop: 14,
  },
  trialPaywallNoteRow: {
    marginTop: 0,
  },
  proofNoteRow: {
    marginTop: 0,
  },
  paywallNoteText: {
    color: ONBOARDING_THEME.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
  },
  blackButton: {
    width: "100%",
    minHeight: 66,
    borderRadius: 33,
    marginTop: 18,
    shadowColor: ONBOARDING_THEME.accentStrong,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.28,
    shadowRadius: 32,
    elevation: 8,
  },
  blackButtonPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.985 }],
  },
  blackButtonDisabled: {
    opacity: 0.52,
  },
  blackButtonGlow: {
    position: "absolute",
    left: 22,
    right: 22,
    bottom: -14,
    height: 30,
    borderRadius: 30,
    backgroundColor: ONBOARDING_THEME.glow,
    opacity: 0.72,
  },
  blackButtonGlass: {
    minHeight: 66,
    borderRadius: 33,
    backgroundColor: ONBOARDING_THEME.gradientMiddle,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  blackButtonContent: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  blackButtonHighlight: {
    position: "absolute",
    top: 7,
    left: 22,
    right: 22,
    height: 18,
    borderRadius: 20,
    backgroundColor: ONBOARDING_THEME.glassFill,
    opacity: 0.36,
  },
  blackButtonPressBloom: {
    position: "absolute",
    left: 48,
    right: 48,
    top: -16,
    height: 98,
    borderRadius: 49,
    overflow: "hidden",
  },
  blackButtonShimmer: {
    position: "absolute",
    top: -36,
    bottom: -36,
    width: 92,
    opacity: 0.34,
  },
  blackButtonText: {
    color: ONBOARDING_THEME.darkButtonText,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
  },
  paywallMetaText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 14,
  },
  paywallMetaTextCompact: {
    marginTop: 10,
  },
  legalRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 16,
  },
  legalRowCompact: {
    marginTop: 10,
  },
  legalLink: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    textDecorationLine: "underline",
  },
  legalDivider: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 12,
    lineHeight: 16,
  },
  exitRow: {
    position: "absolute",
    top: 0,
    left: 0,
    zIndex: 5,
    alignItems: "flex-start",
  },
  proofExitRow: {
    top: 8,
    left: 4,
  },
  exitButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.72)",
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  paywallHeader: {
    marginTop: 18,
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 10,
  },
  paywallMainTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "700",
    textAlign: "center",
  },
  paywallMainSubtitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 18,
    lineHeight: 28,
    fontWeight: "500",
    textAlign: "center",
  },
  paywallStatsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
    marginTop: 20,
  },
  statCluster: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  statClusterCompact: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  laurelGlyph: {
    color: ONBOARDING_THEME.text,
    fontSize: 42,
    lineHeight: 42,
    marginTop: -2,
  },
  laurelGlyphFlip: {
    transform: [{ scaleX: -1 }],
  },
  statCopy: {
    alignItems: "center",
    gap: 2,
  },
  statPrimary: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: "700",
  },
  statSecondary: {
    color: ONBOARDING_THEME.text,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "500",
  },
  statPrimaryCompact: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  statSecondaryCompact: {
    color: ONBOARDING_THEME.text,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "500",
    textAlign: "center",
  },
  goldStars: {
    color: ONBOARDING_THEME.gradientStart,
    fontSize: 18,
    lineHeight: 22,
    fontWeight: "700",
    textAlign: "center",
  },
  reviewRail: {
    gap: 10,
    paddingTop: 12,
    paddingRight: 20,
  },
  reviewCard: {
    width: 276,
    minHeight: 156,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "rgba(255,255,255,0.74)",
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  reviewStars: {
    color: ONBOARDING_THEME.gradientStart,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: "700",
    textAlign: "center",
  },
  reviewBody: {
    color: ONBOARDING_THEME.text,
    fontSize: 15,
    lineHeight: 23,
    fontWeight: "500",
    textAlign: "center",
  },
  reviewAuthor: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "700",
    textAlign: "center",
  },
  viewAllPlansLink: {
    color: ONBOARDING_THEME.text,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "600",
    textDecorationLine: "underline",
    textAlign: "center",
    marginTop: 10,
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(17,17,17,0.18)",
  },
  plansSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: "rgba(255,250,244,0.98)",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.14,
    shadowRadius: 28,
    elevation: 10,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: ONBOARDING_THEME.borderStrong,
    opacity: 0.46,
    marginBottom: 14,
  },
  planSelectCard: {
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ONBOARDING_THEME.text,
    backgroundColor: "rgba(255,255,255,0.92)",
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginBottom: 12,
    overflow: "hidden",
  },
  planSelectCardSelected: {
    borderColor: ONBOARDING_THEME.accentStrong,
    backgroundColor: "rgba(255,231,209,0.72)",
    shadowColor: ONBOARDING_THEME.accentStrong,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 3,
  },
  planRadio: {
    position: "absolute",
    left: 14,
    top: 18,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: ONBOARDING_THEME.textSoft,
    backgroundColor: "rgba(255,255,255,0.7)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 3,
  },
  planRadioWithBadge: {
    top: 42,
  },
  planRadioSelected: {
    borderColor: ONBOARDING_THEME.accentStrong,
    backgroundColor: ONBOARDING_THEME.accentStrong,
  },
  planSelectedPill: {
    position: "absolute",
    top: 14,
    right: 14,
    minHeight: 24,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: ONBOARDING_THEME.accentStrong,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 3,
  },
  planSelectedPillWithBadge: {
    top: 38,
  },
  planSelectedPillText: {
    color: ONBOARDING_THEME.darkButtonText,
    fontSize: 12,
    lineHeight: 15,
    fontWeight: "700",
  },
  planBadge: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    minHeight: 28,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomWidth: 1,
    borderBottomColor: ONBOARDING_THEME.borderStrong,
    backgroundColor: "rgba(227,229,234,0.98)",
    alignItems: "center",
    justifyContent: "center",
  },
  planBadgeText: {
    color: ONBOARDING_THEME.text,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "700",
  },
  planSelectRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingLeft: 26,
    paddingTop: 8,
  },
  planSelectRowWithBadge: {
    paddingTop: 28,
  },
  planSelectCopy: {
    flex: 1,
    paddingTop: 8,
  },
  planSelectTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
  },
  planSelectSubtitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    marginTop: 4,
  },
  planSelectPriceWrap: {
    alignItems: "flex-end",
    gap: 4,
    paddingTop: 8,
  },
  planSelectOldPrice: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    textDecorationLine: "line-through",
  },
  planSelectPrice: {
    color: ONBOARDING_THEME.text,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
  },
  sheetDismiss: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 16,
  },
  offerScreen: {
    flex: 1,
  },
  offerSafeArea: {
    flex: 1,
    paddingHorizontal: 22,
    paddingBottom: 20,
  },
  offerTopRow: {
    alignItems: "flex-start",
    paddingTop: 8,
  },
  offerCloseButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
  },
  offerHeader: {
    marginTop: 24,
    alignItems: "center",
  },
  offerTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 30,
    lineHeight: 37,
    fontWeight: "700",
    textAlign: "center",
  },
  offerHeroWrap: {
    marginTop: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  offerHeroCard: {
    width: "64%",
    maxWidth: 280,
    minHeight: 150,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.accentStrong,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.24,
    shadowRadius: 28,
    elevation: 6,
  },
  offerHeroHighlight: {
    position: "absolute",
    top: 8,
    left: 18,
    right: 18,
    height: 24,
    borderRadius: 20,
    backgroundColor: ONBOARDING_THEME.glassFill,
    opacity: 0.32,
  },
  offerHeroPercent: {
    color: ONBOARDING_THEME.darkButtonText,
    fontSize: 46,
    lineHeight: 52,
    fontWeight: "700",
    textAlign: "center",
  },
  offerHeroForever: {
    color: ONBOARDING_THEME.darkButtonText,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 0,
  },
  offerSparkLeft: {
    position: "absolute",
    left: 24,
    top: 58,
    color: ONBOARDING_THEME.accentStrong,
    fontSize: 36,
  },
  offerSparkLeftSmall: {
    position: "absolute",
    left: 42,
    top: 128,
    color: ONBOARDING_THEME.gradientMiddle,
    fontSize: 24,
  },
  offerSparkRight: {
    position: "absolute",
    right: 34,
    top: 72,
    color: ONBOARDING_THEME.accentStrong,
    fontSize: 30,
  },
  offerSparkRightSmall: {
    position: "absolute",
    right: 12,
    top: 122,
    color: ONBOARDING_THEME.gradientMiddle,
    fontSize: 26,
  },
  offerPriceLine: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 26,
  },
  offerPriceOld: {
    textDecorationLine: "line-through",
  },
  offerFooter: {
    marginTop: "auto",
    paddingTop: 26,
  },
  offerWarningRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  offerWarningText: {
    flex: 1,
    color: ONBOARDING_THEME.textMuted,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
  },
  offerPlanCard: {
    marginTop: 22,
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: ONBOARDING_THEME.borderStrong,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
  },
  offerPlanRibbon: {
    minHeight: 38,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.backgroundAccent,
    borderBottomWidth: 1,
    borderBottomColor: ONBOARDING_THEME.borderStrong,
  },
  offerPlanRibbonText: {
    color: ONBOARDING_THEME.accentStrong,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: "700",
  },
  offerPlanRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  offerPlanTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
  },
  offerPlanMeta: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    marginTop: 4,
  },
  offerPlanPrice: {
    color: ONBOARDING_THEME.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.985 }],
  },
});
