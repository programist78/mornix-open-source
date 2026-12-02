import * as Clipboard from "expo-clipboard";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import * as WebBrowser from "expo-web-browser";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  Share,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import {
  Copy,
  HelpCircle,
  Share2,
  Sun,
  UserRound,
  Wallet,
  X,
} from "lucide-react-native";
import React, {
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  getReferralProgramQuery,
  ReferralProgramType,
} from "@/api/referralProgram";
import Text from "@/components/Text";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { t } from "@/const/translations";

const APP_LINK = process.env.EXPO_PUBLIC_APP_LINK ?? "";

const ORBIT_AVATARS = [
  {
    borderColor: ONBOARDING_THEME.success,
    left: 90,
    top: 2,
    size: 50,
  },
  {
    borderColor: ONBOARDING_THEME.textSoft,
    left: 0,
    top: 66,
    size: 54,
  },
  {
    borderColor: ONBOARDING_THEME.gradientEnd,
    left: 116,
    top: 108,
    size: 50,
  },
  {
    borderColor: ONBOARDING_THEME.gradientStart,
    right: 92,
    top: 6,
    size: 50,
  },
  {
    borderColor: ONBOARDING_THEME.accent,
    right: 0,
    top: 66,
    size: 54,
  },
  {
    borderColor: ONBOARDING_THEME.borderStrong,
    right: 104,
    top: 108,
    size: 50,
  },
] as const;

interface ReferralProgramSheetProps {
  visible: boolean;
  onClose: () => void;
}

export default function ReferralProgramSheet({
  visible,
  onClose,
}: ReferralProgramSheetProps) {
  const insets = useSafeAreaInsets();
  const [program, setProgram] = useState<ReferralProgramType | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasLoadError, setHasLoadError] = useState(false);
  const [isInfoVisible, setIsInfoVisible] = useState(false);
  const [, setCopyFeedbackVisible] = useState(false);

  const loadReferralProgram = useCallback(async () => {
    try {
      setIsLoading(true);
      setHasLoadError(false);

      const response = await getReferralProgramQuery();
      const nextProgram = response.data?.getReferralProgram ?? null;

      setProgram(nextProgram);
      setHasLoadError(!nextProgram);
    } catch (error) {
      console.warn("Failed to load referral program", error);
      setHasLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      setCopyFeedbackVisible(false);
      setIsInfoVisible(false);
      return;
    }

    loadReferralProgram().catch(() => {});
  }, [loadReferralProgram, visible]);

  const paidUserIds = Array.isArray(program?.paidUserIds)
    ? program.paidUserIds
    : [];
  const paidReferralCount = paidUserIds.length;
  const hasPaidReferrals = paidReferralCount > 0;
  const referralCode = program?.referralCode ?? "";
  const shareMessage = useMemo(
    () =>
      t("referralShareMessage", {
        appLink: APP_LINK,
        code: referralCode,
      }),
    [referralCode]
  );
  const canShare = Boolean(referralCode && APP_LINK);
  const canCashOut = Boolean(program?.withdrawalLink);

  const copyReferralCode = async () => {
    if (!referralCode) return;

    await Clipboard.setStringAsync(referralCode);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
    setCopyFeedbackVisible(true);
    setTimeout(() => setCopyFeedbackVisible(false), 1600);
  };

  const shareReferralCode = async () => {
    if (!canShare) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    await Share.share({ message: shareMessage });
  };

  const openCashOut = async () => {
    const withdrawalLink = program?.withdrawalLink;

    if (!withdrawalLink) return;

    try {
      await WebBrowser.openBrowserAsync(withdrawalLink);
    } catch (error) {
      console.warn("Failed to open referral withdrawal link", error);
      Alert.alert(t("settingsLinkErrorTitle"), t("settingsLinkErrorMessage"));
    }
  };

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={onClose}
      >
        <View style={styles.modalRoot}>
          <Pressable style={styles.overlayPressable} onPress={onClose} />
          <SafeAreaView
            edges={[]}
            style={styles.sheet}
          >
            <LinearGradient
              colors={[
                ONBOARDING_THEME.accentSoftest,
                ONBOARDING_THEME.backgroundSoft,
              ]}
              style={styles.sheetWash}
            />
            <View style={styles.sheetHeader}>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel={t("commonClose")}
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed && styles.pressedScale,
                ]}
              >
                <X size={28} color={ONBOARDING_THEME.textMuted} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.sheetScroll}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.sheetContent,
                { paddingBottom: Math.max(insets.bottom + 44, 64) },
              ]}
            >
              <Text style={styles.heroTitle}>{t("referralHeroTitle")}</Text>
              <ReferralOrbit />

              <View style={styles.centerCopy}>
                <Text style={styles.earnTitle}>{t("referralEarnTitle")}</Text>
                <Text style={styles.earnSubtitle}>
                  {t("referralEarnSubtitle")}
                </Text>
              </View>

              <ReferralGlassCard contentStyle={styles.codeCardContent}>
                <View style={styles.codeCopy}>
                  <Text style={styles.codeLabel}>{t("referralCodeLabel")}</Text>
                  <Text style={styles.codeValue}>
                    {referralCode || t("onboardingPriceLoading")}
                  </Text>
                </View>
                <Pressable
                  onPress={copyReferralCode}
                  disabled={!referralCode}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.copyButton,
                    pressed && referralCode && styles.pressedScale,
                    !referralCode && styles.disabledAction,
                  ]}
                >
                  <Copy size={24} color={ONBOARDING_THEME.textMuted} />
                </Pressable>
              </ReferralGlassCard>

              {/* {copyFeedbackVisible ? (
                <Text style={styles.copyFeedback}>
                  {t("referralCodeCopied")}
                </Text>
              ) : null} */}

              <Pressable
                onPress={shareReferralCode}
                disabled={!canShare}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.shareButton,
                  pressed && canShare && styles.pressedShare,
                  !canShare && styles.disabledAction,
                ]}
              >
                <Share2 size={22} color={ONBOARDING_THEME.darkButtonText} />
                <Text style={styles.shareButtonText}>{t("referralShare")}</Text>
              </Pressable>

              <ReferralGlassCard contentStyle={styles.earningsCardContent}>
                <View style={styles.earningsHeader}>
                  <Text style={styles.earningsTitle}>
                    {t("referralYourEarnings")}
                  </Text>
                  <Pressable
                    onPress={() => setIsInfoVisible(true)}
                    hitSlop={16}
                    accessibilityRole="button"
                    accessibilityLabel={t("referralInfoTitle")}
                    style={({ pressed }) => [
                      styles.helpButton,
                      pressed && styles.pressedScale,
                    ]}
                  >
                    <HelpCircle size={20} color={ONBOARDING_THEME.textSoft} />
                  </Pressable>
                </View>
                <Text style={styles.earningsSubtitle}>
                  {t("referralEarningsEmpty")}
                </Text>
              </ReferralGlassCard>

              {isLoading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color={ONBOARDING_THEME.accentStrong} />
                  <Text style={styles.loadingText}>{t("referralLoading")}</Text>
                </View>
              ) : null}

              {hasLoadError && !isLoading ? (
                <ReferralGlassCard contentStyle={styles.errorCardContent}>
                  <Text style={styles.errorTitle}>
                    {t("referralLoadFailedTitle")}
                  </Text>
                  <Text style={styles.errorText}>
                    {t("referralLoadFailedMessage")}
                  </Text>
                  <Pressable
                    onPress={loadReferralProgram}
                    accessibilityRole="button"
                    style={styles.retryButton}
                  >
                    <Text style={styles.retryButtonText}>
                      {t("referralRetry")}
                    </Text>
                  </Pressable>
                </ReferralGlassCard>
              ) : null}

              {!isLoading && !hasLoadError && !hasPaidReferrals ? (
                <View style={styles.emptyReferrals}>
                  <Text style={styles.emptyTitle}>
                    {t("referralNoReferralsTitle")}
                  </Text>
                  <Text style={styles.emptySubtitle}>
                    {t("referralNoReferralsSubtitle")}
                  </Text>
                </View>
              ) : null}

              {!isLoading && hasPaidReferrals ? (
                <View style={styles.statsPanel}>
                  <View style={styles.statsGrid}>
                    <ReferralStat
                      label={t("referralStatsPaidReferrals")}
                      value={String(paidReferralCount)}
                    />
                    <ReferralStat
                      label={t("referralStatsEarned")}
                      value={formatMoney(program?.earnedAmount)}
                    />
                    <ReferralStat
                      label={t("referralStatsWithdrawn")}
                      value={formatMoney(program?.withdrawnAmount)}
                    />
                  </View>
                  <Pressable
                    onPress={openCashOut}
                    disabled={!canCashOut}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.cashOutButton,
                      pressed && canCashOut && styles.pressedShare,
                      !canCashOut && styles.cashOutButtonDisabled,
                    ]}
                  >
                    <Wallet
                      size={21}
                      color={
                        canCashOut
                          ? ONBOARDING_THEME.darkButtonText
                          : ONBOARDING_THEME.textSoft
                      }
                    />
                    <Text
                      style={[
                        styles.cashOutButtonText,
                        !canCashOut && styles.cashOutButtonTextDisabled,
                      ]}
                    >
                      {t("referralCashOut")}
                    </Text>
                  </Pressable>
                  {!canCashOut ? (
                    <Text style={styles.cashOutPending}>
                      {t("referralCashOutPending")}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </ScrollView>
          </SafeAreaView>
          <ReferralInfoSheet
            visible={isInfoVisible}
            onClose={() => setIsInfoVisible(false)}
          />
        </View>
      </Modal>
    </>
  );
}

function ReferralOrbit() {
  return (
    <View style={styles.orbit}>
      <View style={styles.sunCore}>
        <Sun size={30} color={ONBOARDING_THEME.text} strokeWidth={2.4} />
      </View>
      {ORBIT_AVATARS.map((avatar, index) => (
        <View
          key={index}
          style={[
            styles.avatar,
            {
              borderColor: avatar.borderColor,
              borderRadius: avatar.size / 2,
              height: avatar.size,
              left: "left" in avatar ? avatar.left : undefined,
              right: "right" in avatar ? avatar.right : undefined,
              top: avatar.top,
              width: avatar.size,
            },
          ]}
        >
          <UserRound size={avatar.size * 0.48} color={avatar.borderColor} />
        </View>
      ))}
    </View>
  );
}

function ReferralStat({ label, value }: { label: string; value: string }) {
  return (
    <ReferralGlassCard style={styles.statCard} contentStyle={styles.statContent}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </ReferralGlassCard>
  );
}

function ReferralInfoSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(0)).current;
  const resetPosition = useCallback(() => {
    Animated.spring(translateY, {
      damping: 22,
      mass: 0.7,
      stiffness: 240,
      toValue: 0,
      useNativeDriver: true,
    }).start();
  }, [translateY]);
  const closeWithGesture = useCallback(() => {
    Animated.timing(translateY, {
      duration: 220,
      toValue: 720,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;

      onClose();
      translateY.setValue(0);
    });
  }, [onClose, translateY]);
  const handlePanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gestureState) =>
          gestureState.dy > 2 &&
          Math.abs(gestureState.dy) > Math.abs(gestureState.dx),
        onPanResponderGrant: () => translateY.stopAnimation(),
        onPanResponderMove: (_, gestureState) => {
          translateY.setValue(Math.max(0, gestureState.dy));
        },
        onPanResponderRelease: (_, gestureState) => {
          if (gestureState.dy > 72 || gestureState.vy > 0.75) {
            closeWithGesture();
            return;
          }

          resetPosition();
        },
        onPanResponderTerminate: resetPosition,
      }),
    [closeWithGesture, resetPosition, translateY]
  );
  const steps = [
    {
      body: t("referralInfoStep1Body"),
      title: t("referralInfoStep1Title"),
    },
    {
      body: t("referralInfoStep2Body"),
      title: t("referralInfoStep2Title"),
    },
    {
      body: t("referralInfoStep3Body"),
      title: t("referralInfoStep3Title"),
    },
    {
      body: t("referralInfoStep4Body"),
      title: t("referralInfoStep4Title"),
    },
  ];

  if (!visible) {
    return null;
  }

  return (
    <View style={styles.infoOverlayRoot}>
      <Pressable style={styles.infoOverlayBackdrop} onPress={onClose} />
      <Animated.View
        style={[
          styles.infoSheet,
          { transform: [{ translateY }] },
        ]}
      >
        <SafeAreaView edges={["bottom"]} style={styles.infoSheetSafeArea}>
          <View
            accessibilityLabel={t("commonClose")}
            accessibilityRole="button"
            style={styles.infoHandleArea}
            {...handlePanResponder.panHandlers}
          >
            <View style={styles.infoHandle} />
          </View>
          <ScrollView
            style={styles.infoScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.infoContent,
              { paddingBottom: Math.max(insets.bottom + 28, 44) },
            ]}
          >
            <Text style={styles.infoTitle}>{t("referralInfoTitle")}</Text>

            <View style={styles.infoSteps}>
              {steps.map((item, index) => (
                <View key={item.title} style={styles.infoStep}>
                  <View style={styles.infoStepNumber}>
                    <Text style={styles.infoStepNumberText}>{index + 1}</Text>
                  </View>
                  <View style={styles.infoStepCopy}>
                    <Text style={styles.infoStepTitle}>{item.title}</Text>
                    <Text style={styles.infoStepBody}>{item.body}</Text>
                  </View>
                </View>
              ))}
            </View>

            <ReferralGlassCard contentStyle={styles.infoCardContent}>
              <Text style={styles.infoCardTitle}>
                {t("referralInfoPaidTitle")}
              </Text>
              <Text style={styles.infoCardBody}>
                {t("referralInfoPaidBody")}
              </Text>
            </ReferralGlassCard>

            <ReferralGlassCard contentStyle={styles.infoCardContent}>
              <Text style={styles.infoCardTitle}>
                {t("referralInfoMethodTitle")}
              </Text>
              <Text style={styles.infoCardBody}>
                {t("referralInfoMethodBody")}
              </Text>
            </ReferralGlassCard>
          </ScrollView>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

function ReferralGlassCard({
  children,
  contentStyle,
  style,
}: {
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.glassCard, style]}>
      <BlurView intensity={24} tint="light" style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={[ONBOARDING_THEME.glassFillStrong, ONBOARDING_THEME.surfaceMuted]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.glassCardContent, contentStyle]}>{children}</View>
    </View>
  );
}

function formatMoney(value: number | null | undefined) {
  const amount = Number(value ?? 0);
  const safeAmount = Number.isFinite(amount) ? amount : 0;

  return Number.isInteger(safeAmount)
    ? `$${safeAmount.toFixed(0)}`
    : `$${safeAmount.toFixed(2)}`;
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: ONBOARDING_THEME.appOverlaySoft,
  },
  overlayPressable: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    height: "92%",
    maxHeight: "92%",
    borderTopLeftRadius: 42,
    borderTopRightRadius: 42,
    overflow: "hidden",
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.appShadowStrong,
    shadowOffset: { width: 0, height: -18 },
    shadowOpacity: 1,
    shadowRadius: 34,
    elevation: 16,
  },
  sheetWash: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.9,
  },
  sheetHeader: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 28,
    paddingTop: 10,
  },
  closeButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.appShadowStrong,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 4,
  },
  sheetScroll: {
    flex: 1,
  },
  sheetContent: {
    paddingHorizontal: 24,
    gap: 10,
  },
  heroTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 31,
    lineHeight: 36,
    fontWeight: "700",
  },
  orbit: {
    width: "100%",
    height: 160,
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
  },
  sunCore: {
    width: 74,
    height: 74,
    borderRadius: 37,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  avatar: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    backgroundColor: ONBOARDING_THEME.surface,
  },
  centerCopy: {
    alignItems: "center",
    gap: 5,
  },
  earnTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 27,
    lineHeight: 32,
    fontWeight: "700",
    textAlign: "center",
  },
  earnSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    textAlign: "center",
  },
  glassCard: {
    overflow: "hidden",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
  },
  glassCardContent: {
    position: "relative",
  },
  codeCardContent: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 12,
  },
  codeCopy: {
    flex: 1,
    gap: 4,
  },
  codeLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "600",
  },
  codeValue: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    letterSpacing: 4,
  },
  copyButton: {
    width: 42,
    height: 42,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  copyFeedback: {
    color: ONBOARDING_THEME.success,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "700",
    textAlign: "center",
    marginTop: -12,
  },
  shareButton: {
    minHeight: 58,
    borderRadius: 27,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: ONBOARDING_THEME.darkButton,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 1,
    shadowRadius: 22,
    elevation: 6,
  },
  shareButtonText: {
    color: ONBOARDING_THEME.darkButtonText,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "700",
  },
  pressedShare: {
    transform: [{ scale: 0.985 }],
    opacity: 0.92,
  },
  pressedScale: {
    transform: [{ scale: 0.96 }],
  },
  disabledAction: {
    opacity: 0.48,
  },
  earningsCardContent: {
    paddingHorizontal: 18,
    paddingVertical: 15,
    gap: 8,
  },
  earningsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  earningsTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "700",
  },
  helpButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  earningsSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
  },
  loadingRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: "700",
  },
  errorCardContent: {
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  errorTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  errorText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    textAlign: "center",
  },
  retryButton: {
    minHeight: 42,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    marginTop: 4,
    backgroundColor: ONBOARDING_THEME.darkButton,
  },
  retryButtonText: {
    color: ONBOARDING_THEME.darkButtonText,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: "700",
  },
  emptyReferrals: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 22,
  },
  emptyTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "700",
    textAlign: "center",
  },
  emptySubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
    textAlign: "center",
  },
  statsPanel: {
    gap: 14,
  },
  statsGrid: {
    flexDirection: "row",
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 24,
  },
  statContent: {
    minHeight: 96,
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
    gap: 5,
  },
  statValue: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: "700",
    textAlign: "center",
  },
  statLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    textAlign: "center",
    textTransform: "uppercase",
  },
  cashOutButton: {
    minHeight: 58,
    borderRadius: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    backgroundColor: ONBOARDING_THEME.darkButton,
  },
  cashOutButtonDisabled: {
    backgroundColor: ONBOARDING_THEME.neutralTint,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appDivider,
  },
  cashOutButtonText: {
    color: ONBOARDING_THEME.darkButtonText,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
  },
  cashOutButtonTextDisabled: {
    color: ONBOARDING_THEME.textSoft,
  },
  cashOutPending: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
    textAlign: "center",
    marginTop: -4,
  },
  infoOverlayRoot: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "flex-end",
    backgroundColor: ONBOARDING_THEME.appOverlaySoft,
  },
  infoOverlayBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  infoSheet: {
    height: "92%",
    borderTopLeftRadius: 42,
    borderTopRightRadius: 42,
    overflow: "hidden",
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  infoSheetSafeArea: {
    flex: 1,
  },
  infoHandleArea: {
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  infoHandle: {
    width: 48,
    height: 5,
    borderRadius: 999,
    backgroundColor: ONBOARDING_THEME.appHandle,
  },
  infoScroll: {
    flex: 1,
  },
  infoContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    gap: 22,
  },
  infoTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
  },
  infoSteps: {
    gap: 20,
  },
  infoStep: {
    flexDirection: "row",
    gap: 14,
  },
  infoStepNumber: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: ONBOARDING_THEME.text,
  },
  infoStepNumberText: {
    color: ONBOARDING_THEME.text,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: "700",
  },
  infoStepCopy: {
    flex: 1,
    gap: 5,
  },
  infoStepTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
  },
  infoStepBody: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
  },
  infoCardContent: {
    padding: 18,
    gap: 8,
  },
  infoCardTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "700",
  },
  infoCardBody: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "600",
  },
});
