import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  AlarmClock,
  Bug,
  ChevronRight,
  Copy,
  FileText,
  Gift,
  HelpCircle,
  Lightbulb,
  LogOut,
  Mail,
  MessageCircle,
  Send,
  Shield,
  Trash2,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import type { ComponentType } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from "react-native";
import { changeUserInfoMutation } from "@/api/changeUserInfo";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { deleteAccountMutation } from "@/api/deleteAccount";
import { sendFeedbackImprovementsMutation } from "@/api/sendFeedbackImprovements";
import Text from "@/components/Text";
import ReferralProgramSheet from "@/components/referral/ReferralProgramSheet";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { t } from "@/const/translations";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import { useRevenueCatStore } from "@/store/useRevenueCatStore";
import { setUserInfo, useUserInfoStore } from "@/store/useUserInfoStore";
import { useUserStore } from "@/store/useUserStore";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

const LEGACY_SUPPORT_URL = process.env.EXPO_PUBLIC_SUPPORT_URL ?? "";
const SUPPORT_EMAIL =
  process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? process.env.EMAIL ?? "";
const SUPPORT_TELEGRAM =
  process.env.EXPO_PUBLIC_SUPPORT_TELEGRAM ?? process.env.TELEGRAM ?? "";
const SUPPORT_WHATSAPP =
  process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP ??
  process.env.WHATSAPP ??
  LEGACY_SUPPORT_URL;
const TERMS_URL =
  process.env.EXPO_PUBLIC_TERMS_OF_SERVICE_URL ?? "";
const PRIVACY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL ?? "";

type FeedbackKind = "bug" | "feature";

interface FeedbackModalState {
  kind: FeedbackKind;
  title: string;
  prompt: string;
}

type SettingsIcon = ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const user = useUserStore((state) => state.user);
  const userInfo = useUserInfoStore((state) => state.userInfo);
  const getUserInfo = useUserInfoStore((state) => state.getUserInfo);
  const logout = useUserStore((state) => state.logout);
  const logoutRevenueIdentity = useRevenueCatStore(
    (state) => state.logoutRevenueIdentity
  );
  const resetOnboarding = useOnboardingStore((state) => state.resetOnboarding);
  const [feedbackModal, setFeedbackModal] = useState<FeedbackModalState | null>(
    null
  );
  const [feedbackText, setFeedbackText] = useState("");
  const [isFeedbackSubmitting, setIsFeedbackSubmitting] = useState(false);
  const [isDeleteModalVisible, setIsDeleteModalVisible] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAlarmConfigVisible, setIsAlarmConfigVisible] = useState(false);
  const [isAlarmConfigLoading, setIsAlarmConfigLoading] = useState(false);
  const [isAlarmConfigSaving, setIsAlarmConfigSaving] = useState(false);
  const [isSupportModalVisible, setIsSupportModalVisible] = useState(false);
  const [isReferralSheetVisible, setIsReferralSheetVisible] = useState(false);
  const [missionSoundMode, setMissionSoundMode] = useState(true);

  const appVersion = useMemo(() => {
    const version = Constants.expoConfig?.version ?? "1.0.0";
    const buildNumber =
      Constants.expoConfig?.ios?.buildNumber ??
      Constants.expoConfig?.android?.versionCode;

    return buildNumber ? `${version} (${buildNumber})` : version;
  }, []);

  const openFeedbackModal = (kind: FeedbackKind) => {
    setFeedbackText("");
    setFeedbackModal({
      kind,
      title:
        kind === "feature"
          ? t("settingsFeedbackFeatureTitle")
          : t("settingsFeedbackIssueTitle"),
      prompt:
        kind === "feature"
          ? t("settingsFeedbackFeaturePrompt")
          : t("settingsFeedbackIssuePrompt"),
    });
  };

  const closeFeedbackModal = () => {
    if (isFeedbackSubmitting) return;

    setFeedbackText("");
    setFeedbackModal(null);
  };

  const submitFeedback = async () => {
    if (!feedbackModal || !feedbackText.trim()) return;

    try {
      setIsFeedbackSubmitting(true);
      const prefix = feedbackModal.kind === "feature" ? "Feature request" : "Bug report";

      const response = await sendFeedbackImprovementsMutation({
        input: {
          feedback: `[${prefix}] ${feedbackText.trim()}`,
        },
      });

      if (response.data?.sendFeedbackImprovements !== true) {
        throw new Error("Feedback mutation returned a negative result");
      }

      analytics.capture(ANALYTICS_EVENTS.feedbackSubmitted, {
        feedback_kind: feedbackModal.kind,
      });

      setFeedbackText("");
      setFeedbackModal(null);
      Alert.alert(
        t("settingsFeedbackSuccessTitle"),
        t("settingsFeedbackSuccessMessage")
      );
    } catch (error) {
      console.warn("Failed to send feedback", error);
      Alert.alert(
        t("settingsFeedbackErrorTitle"),
        t("settingsFeedbackErrorMessage")
      );
    } finally {
      setIsFeedbackSubmitting(false);
    }
  };

  const openUrl = (url: string) => {
    if (!url) return;

    Linking.openURL(url).catch((error) => {
      console.warn("Failed to open settings link", error);
      Alert.alert(t("settingsLinkErrorTitle"), t("settingsLinkErrorMessage"));
    });
  };

  const openSupportUrl = (url: string) => {
    setIsSupportModalVisible(false);
    openUrl(url);
  };

  const copyAccountId = async () => {
    if (!user?.id) return;

    await Clipboard.setStringAsync(user.id);
    Alert.alert(t("settingsCopiedTitle"), t("settingsCopiedMessage"));
  };

  const openAlarmConfig = async () => {
    setIsAlarmConfigVisible(true);
    setMissionSoundMode(userInfo?.missionSoundMode ?? true);

    if (userInfo) return;

    try {
      setIsAlarmConfigLoading(true);
      const nextUserInfo = await getUserInfo();

      setMissionSoundMode(nextUserInfo?.missionSoundMode ?? true);
    } finally {
      setIsAlarmConfigLoading(false);
    }
  };

  const saveAlarmConfig = async () => {
    try {
      setIsAlarmConfigSaving(true);
      const response = await changeUserInfoMutation({
        input: {
          missionSoundMode,
        },
      });

      if (response.data?.changeUserInfo !== true) {
        throw new Error("changeUserInfo returned false");
      }

      if (userInfo) {
        setUserInfo({
          ...userInfo,
          missionSoundMode,
        });
      } else {
        await getUserInfo();
      }

      setIsAlarmConfigVisible(false);
      Alert.alert(
        t("settingsAlarmConfigSavedTitle"),
        t("settingsAlarmConfigSavedMessage")
      );
    } catch (error) {
      console.warn("Failed to save alarm settings", error);
      Alert.alert(
        t("settingsAlarmConfigErrorTitle"),
        t("settingsAlarmConfigErrorMessage")
      );
    } finally {
      setIsAlarmConfigSaving(false);
    }
  };

  const logOut = async () => {
    await logoutRevenueIdentity();
    await logout();
    setUserInfo(null);
    router.replace("/get-started");
  };

  const deleteAccount = async () => {
    try {
      setIsDeleting(true);
      const response = await deleteAccountMutation();

      if (response.data?.deleteAccount !== true) {
        throw new Error("Delete account mutation returned a negative result");
      }

      analytics.capture(ANALYTICS_EVENTS.accountDeleted);

      await logoutRevenueIdentity();
      await resetOnboarding();
      await logout();
      setUserInfo(null);
      setIsDeleteModalVisible(false);
      router.replace("/get-started");
    } catch (error) {
      console.warn("Failed to delete account", error);
      Alert.alert(t("settingsDeleteErrorTitle"), t("settingsDeleteErrorMessage"));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topWash} />
      <View style={styles.footerGlow} />
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 132, 156) },
          ]}
        >
          <Text style={styles.headerTitle}>{t("settingsTitle")}</Text>

          <SettingsSection title={t("settingsAlarmsSection")}>
            <SettingsRow
              Icon={AlarmClock}
              label={t("settingsConfigureAlarms")}
              onPress={openAlarmConfig}
              last
            />
          </SettingsSection>

          <SettingsSection title={t("settingsReferralsSection")}>
            <SettingsRow
              Icon={Gift}
              label={t("settingsOpenReferralProgram")}
              onPress={() => setIsReferralSheetVisible(true)}
              last
            />
          </SettingsSection>

          <SettingsSection title={t("settingsSupportSection")}>
            <SettingsRow
              Icon={Lightbulb}
              label={t("settingsRequestFeature")}
              onPress={() => openFeedbackModal("feature")}
            />
            <SettingsRow
              Icon={HelpCircle}
              label={t("settingsContactSupport")}
              onPress={() => setIsSupportModalVisible(true)}
            />
            <SettingsRow
              Icon={Bug}
              label={t("settingsReportBug")}
              onPress={() => openFeedbackModal("bug")}
              last
            />
          </SettingsSection>

          <SettingsSection title={t("settingsLegalSection")}>
            <SettingsRow
              Icon={Shield}
              label={t("settingsPrivacyPolicy")}
              onPress={() => openUrl(PRIVACY_URL)}
              disabled={!PRIVACY_URL}
            />
            <SettingsRow
              Icon={FileText}
              label={t("settingsTermsOfService")}
              onPress={() => openUrl(TERMS_URL)}
              disabled={!TERMS_URL}
              last
            />
          </SettingsSection>

          <SettingsSection title={t("settingsAccountSection")}>
            <SettingsRow
              Icon={Copy}
              label={t("settingsCopyAccountId")}
              onPress={copyAccountId}
              disabled={!user?.id}
              showChevron={Boolean(user?.id)}
            />
            <SettingsRow
              Icon={LogOut}
              label={t("settingsLogOut")}
              onPress={logOut}
            />
            <SettingsRow
              Icon={Trash2}
              label={t("settingsDeleteAccount")}
              onPress={() => setIsDeleteModalVisible(true)}
              destructive
              last
            />
          </SettingsSection>
        </ScrollView>
      </SafeAreaView>

      <FeedbackModal
        visible={Boolean(feedbackModal)}
        title={feedbackModal?.title ?? ""}
        prompt={feedbackModal?.prompt ?? ""}
        value={feedbackText}
        isSubmitting={isFeedbackSubmitting}
        onChangeText={setFeedbackText}
        onClose={closeFeedbackModal}
        onSubmit={submitFeedback}
      />

      <DeleteAccountModal
        visible={isDeleteModalVisible}
        isDeleting={isDeleting}
        onClose={() => {
          if (!isDeleting) setIsDeleteModalVisible(false);
        }}
        onConfirm={deleteAccount}
      />

      <SupportContactModal
        visible={isSupportModalVisible}
        onClose={() => setIsSupportModalVisible(false)}
        onSelect={openSupportUrl}
      />

      <AlarmConfigModal
        visible={isAlarmConfigVisible}
        missionSoundMode={missionSoundMode}
        isLoading={isAlarmConfigLoading}
        isSaving={isAlarmConfigSaving}
        onChangeMissionSoundMode={setMissionSoundMode}
        onClose={() => {
          if (!isAlarmConfigSaving) setIsAlarmConfigVisible(false);
        }}
        onSave={saveAlarmConfig}
      />

      <ReferralProgramSheet
        visible={isReferralSheetVisible}
        onClose={() => setIsReferralSheetVisible(false)}
      />
    </View>
  );
}

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function SettingsRow({
  Icon,
  label,
  onPress,
  destructive = false,
  disabled = false,
  showChevron = true,
  last = false,
}: {
  Icon: SettingsIcon;
  label: string;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
  showChevron?: boolean;
  last?: boolean;
}) {
  const color = destructive
    ? ONBOARDING_THEME.danger
    : ONBOARDING_THEME.textMuted;

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        last && styles.rowLast,
        pressed && !disabled && styles.rowPressed,
        disabled && styles.rowDisabled,
      ]}
    >
      <Icon size={22} color={color} strokeWidth={2.05} />
      <Text style={[styles.rowLabel, destructive && styles.rowLabelDanger]}>
        {label}
      </Text>
      {showChevron ? (
        <ChevronRight
          size={20}
          color={destructive ? ONBOARDING_THEME.danger : ONBOARDING_THEME.textSoft}
          strokeWidth={2.1}
        />
      ) : null}
    </Pressable>
  );
}

function FeedbackModal({
  visible,
  title,
  prompt,
  value,
  isSubmitting,
  onChangeText,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  title: string;
  prompt: string;
  value: string;
  isSubmitting: boolean;
  onChangeText: (text: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardAvoid}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Text style={styles.modalPrompt}>{prompt}</Text>
            <TextInput
              value={value}
              onChangeText={onChangeText}
              placeholder={t("settingsFeedbackPlaceholder")}
              placeholderTextColor={ONBOARDING_THEME.textSoft}
              multiline
              textAlignVertical="top"
              style={styles.feedbackInput}
            />
            <View style={styles.modalActions}>
              <Pressable
                disabled={isSubmitting}
                onPress={onClose}
                style={[styles.secondaryButton, isSubmitting && styles.buttonDisabled]}
              >
                <Text style={styles.secondaryButtonText}>
                  {t("settingsDeleteConfirmCancel")}
                </Text>
              </Pressable>
            <Pressable
              disabled={!value.trim() || isSubmitting}
              onPress={onSubmit}
              style={[
                styles.primaryButton,
                (!value.trim() || isSubmitting) && styles.buttonDisabled,
              ]}
            >
              <LinearGradient
                colors={[
                  ONBOARDING_THEME.gradientStart,
                  ONBOARDING_THEME.gradientMiddle,
                  ONBOARDING_THEME.gradientEnd,
                ]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.primaryButtonGradient}
              >
                {isSubmitting ? (
                  <ActivityIndicator color={ONBOARDING_THEME.surface} />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    {t("settingsFeedbackSend")}
                  </Text>
                )}
              </LinearGradient>
            </Pressable>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

function DeleteAccountModal({
  visible,
  isDeleting,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <View style={styles.deleteIconWrap}>
            <Trash2 size={28} color={ONBOARDING_THEME.danger} />
          </View>
          <Text style={styles.modalTitle}>{t("settingsDeleteConfirmTitle")}</Text>
          <Text style={styles.modalPrompt}>{t("settingsDeleteConfirmMessage")}</Text>
          <View style={styles.modalActions}>
            <Pressable
              disabled={isDeleting}
              onPress={onClose}
              style={[styles.secondaryButton, isDeleting && styles.buttonDisabled]}
            >
              <Text style={styles.secondaryButtonText}>
                {t("settingsDeleteConfirmCancel")}
              </Text>
            </Pressable>
            <Pressable
              disabled={isDeleting}
              onPress={onConfirm}
              style={[
                styles.primaryButton,
                styles.deleteButton,
                isDeleting && styles.buttonDisabled,
              ]}
            >
              {isDeleting ? (
                <ActivityIndicator color={ONBOARDING_THEME.surface} />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {t("settingsDeleteConfirmAction")}
                </Text>
              )}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function SupportContactModal({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
}) {
  const options = useMemo(
    () => [
      {
        Icon: Mail,
        label: t("settingsSupportEmail"),
        value: SUPPORT_EMAIL,
        url: createEmailUrl(SUPPORT_EMAIL),
      },
      {
        Icon: Send,
        label: t("settingsSupportTelegram"),
        value: SUPPORT_TELEGRAM,
        url: createTelegramUrl(SUPPORT_TELEGRAM),
      },
      {
        Icon: MessageCircle,
        label: t("settingsSupportWhatsApp"),
        value: SUPPORT_WHATSAPP,
        url: createWhatsAppUrl(SUPPORT_WHATSAPP),
      },
    ],
    []
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <View style={styles.supportIconWrap}>
            <HelpCircle size={28} color={ONBOARDING_THEME.accentStrong} />
          </View>
          <Text style={styles.modalTitle}>{t("settingsContactSupport")}</Text>
          <Text style={styles.modalPrompt}>{t("settingsSupportPrompt")}</Text>

          <View style={styles.supportOptions}>
            {options.map(({ Icon, label, value, url }) => {
              const isAvailable = Boolean(url);

              return (
                <Pressable
                  key={label}
                  disabled={!isAvailable}
                  onPress={() => {
                    if (url) onSelect(url);
                  }}
                  style={({ pressed }) => [
                    styles.supportOption,
                    pressed && isAvailable && styles.rowPressed,
                    !isAvailable && styles.rowDisabled,
                  ]}
                >
                  <View style={styles.supportOptionIcon}>
                    <Icon
                      size={22}
                      color={
                        isAvailable
                          ? ONBOARDING_THEME.accentStrong
                          : ONBOARDING_THEME.textSoft
                      }
                      strokeWidth={2.1}
                    />
                  </View>
                  <View style={styles.supportOptionCopy}>
                    <Text style={styles.supportOptionLabel}>{label}</Text>
                    <Text style={styles.supportOptionValue} numberOfLines={1}>
                      {value || t("settingsSupportNotConfigured")}
                    </Text>
                  </View>
                  {isAvailable ? (
                    <ChevronRight size={20} color={ONBOARDING_THEME.textSoft} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <Pressable onPress={onClose} style={styles.supportCloseButton}>
            <Text style={styles.secondaryButtonText}>
              {t("settingsDeleteConfirmCancel")}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function AlarmConfigModal({
  visible,
  missionSoundMode,
  isLoading,
  isSaving,
  onChangeMissionSoundMode,
  onClose,
  onSave,
}: {
  visible: boolean;
  missionSoundMode: boolean;
  isLoading: boolean;
  isSaving: boolean;
  onChangeMissionSoundMode: (value: boolean) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const isBusy = isLoading || isSaving;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <View style={styles.alarmConfigIconWrap}>
            <AlarmClock size={28} color={ONBOARDING_THEME.accentStrong} />
          </View>
          <Text style={styles.modalTitle}>{t("settingsAlarmConfigTitle")}</Text>
          <Text style={styles.modalPrompt}>{t("settingsAlarmConfigPrompt")}</Text>

          <View style={styles.alarmConfigRow}>
            <View style={styles.alarmConfigText}>
              <Text style={styles.alarmConfigLabel}>
                {t("settingsMissionSoundModeLabel")}
              </Text>
              <Text style={styles.alarmConfigDescription}>
                {t(
                  missionSoundMode
                    ? "settingsMissionSoundModeOn"
                    : "settingsMissionSoundModeOff"
                )}
              </Text>
            </View>
            <Switch
              disabled={isBusy}
              value={missionSoundMode}
              onValueChange={onChangeMissionSoundMode}
              trackColor={{
                false: ONBOARDING_THEME.appDivider,
                true: ONBOARDING_THEME.accentSoft,
              }}
              thumbColor={
                missionSoundMode
                  ? ONBOARDING_THEME.accentStrong
                  : ONBOARDING_THEME.surface
              }
              ios_backgroundColor={ONBOARDING_THEME.appDivider}
            />
          </View>

          <View style={styles.modalActions}>
            <Pressable
              disabled={isBusy}
              onPress={onClose}
              style={[styles.secondaryButton, isBusy && styles.buttonDisabled]}
            >
              <Text style={styles.secondaryButtonText}>
                {t("settingsDeleteConfirmCancel")}
              </Text>
            </Pressable>
            <Pressable
              disabled={isBusy}
              onPress={onSave}
              style={[styles.primaryButton, isBusy && styles.buttonDisabled]}
            >
              <LinearGradient
                colors={[
                  ONBOARDING_THEME.gradientStart,
                  ONBOARDING_THEME.gradientMiddle,
                  ONBOARDING_THEME.gradientEnd,
                ]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.primaryButtonGradient}
              >
                {isSaving || isLoading ? (
                  <ActivityIndicator color={ONBOARDING_THEME.surface} />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    {t("settingsAlarmConfigSave")}
                  </Text>
                )}
              </LinearGradient>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function createEmailUrl(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) return "";
  if (trimmedValue.startsWith("mailto:")) return trimmedValue;

  return `mailto:${trimmedValue}`;
}

function createTelegramUrl(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) return "";
  if (trimmedValue.startsWith("http") || trimmedValue.startsWith("tg://")) {
    return trimmedValue;
  }

  return `https://t.me/${trimmedValue.replace(/^@/, "")}`;
}

function createWhatsAppUrl(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) return "";
  if (
    trimmedValue.startsWith("http") ||
    trimmedValue.startsWith("whatsapp://")
  ) {
    return trimmedValue;
  }

  const phoneNumber = trimmedValue.replace(/\D/g, "");

  return phoneNumber ? `https://wa.me/${phoneNumber}` : "";
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
  },
  topWash: {
    position: "absolute",
    top: -54,
    right: -18,
    width: 196,
    height: 318,
    borderTopLeftRadius: 140,
    borderBottomLeftRadius: 110,
    backgroundColor: ONBOARDING_THEME.appWashTop,
    opacity: 0.7,
  },
  footerGlow: {
    position: "absolute",
    left: -48,
    right: -48,
    bottom: -72,
    height: 160,
    borderTopLeftRadius: 160,
    borderTopRightRadius: 160,
    backgroundColor: ONBOARDING_THEME.appWashBottom,
    opacity: 0.44,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 8,
    gap: 18,
  },
  headerTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "700",
    marginTop: 10,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "700",
    letterSpacing: 4.5,
    textTransform: "uppercase",
  },
  sectionCard: {
    overflow: "hidden",
    borderRadius: 28,
    backgroundColor: ONBOARDING_THEME.appCard,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    shadowColor: ONBOARDING_THEME.appShadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 3,
  },
  row: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: ONBOARDING_THEME.appDivider,
  },
  rowPressed: {
    backgroundColor: ONBOARDING_THEME.appCardPressed,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowDisabled: {
    opacity: 0.45,
  },
  rowLabel: {
    flex: 1,
    color: ONBOARDING_THEME.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "600",
  },
  rowLabelDanger: {
    color: ONBOARDING_THEME.danger,
  },
  footer: {
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  footerText: {
    color: ONBOARDING_THEME.textSoft,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "500",
  },
  modalOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(17,17,17,0.32)",
  },
  keyboardAvoid: {
    width: "100%",
    alignItems: "center",
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 28,
    padding: 20,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: "rgba(17,17,17,0.16)",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 1,
    shadowRadius: 34,
    elevation: 12,
  },
  modalTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 22,
    lineHeight: 27,
    fontWeight: "700",
    textAlign: "center",
  },
  modalPrompt: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 8,
  },
  feedbackInput: {
    minHeight: 116,
    marginTop: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: ONBOARDING_THEME.text,
    fontSize: 15,
    lineHeight: 21,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  secondaryButtonText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: "700",
  },
  primaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: ONBOARDING_THEME.accentStrong,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 18,
    elevation: 4,
  },
  deleteButton: {
    backgroundColor: ONBOARDING_THEME.danger,
  },
  primaryButtonGradient: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.58,
  },
  deleteIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 14,
    backgroundColor: "rgba(239,68,68,0.09)",
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.14)",
  },
  alarmConfigIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 14,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  supportIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 14,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  supportOptions: {
    marginTop: 18,
    gap: 10,
  },
  supportOption: {
    minHeight: 68,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  supportOptionIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  supportOptionCopy: {
    flex: 1,
    gap: 3,
  },
  supportOptionLabel: {
    color: ONBOARDING_THEME.text,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "700",
  },
  supportOptionValue: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
  },
  supportCloseButton: {
    minHeight: 48,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
    backgroundColor: ONBOARDING_THEME.surfaceMuted,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  alarmConfigRow: {
    minHeight: 76,
    marginTop: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  alarmConfigText: {
    flex: 1,
    gap: 4,
  },
  alarmConfigLabel: {
    color: ONBOARDING_THEME.text,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "700",
  },
  alarmConfigDescription: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "500",
  },
});
