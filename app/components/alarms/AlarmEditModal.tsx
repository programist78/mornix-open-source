import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import {
  AlarmClock,
  CalendarDays,
  Check,
  ChevronRight,
  Music2,
  Repeat2,
  Trash2,
  X,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import DatePicker from "react-native-date-picker";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { changeAlarmMutation } from "@/api/changeAlarm";
import { createAlarmMutation } from "@/api/createAlarm";
import { deleteAlarmMutation } from "@/api/deleteAlarm";
import type {
  AlarmSound,
  AlarmTypeEnum,
  MissionSettings,
} from "@/api/createAlarm";
import type { AlarmType } from "@/api/getAlarms";
import type { WakeDayEnum } from "@/api/saveUserInfo";
import {
  MissionSettingsSheet,
} from "@/components/alarms/MissionSettingsSheet";
import {
  getAlarmSoundLabel,
  SoundPickerSheet,
} from "@/components/alarms/SoundPickerSheet";
import Text from "@/components/Text";
import { getScreenBlueprint } from "@/const/onboarding/screenBlueprints";
import type { MissionItem } from "@/const/onboarding/screenBlueprints";
import { t } from "@/const/translations";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import {
  buildMissionSettings,
  cloneMissionConfig,
  createMissionConfig,
  normalizeMissionValue,
} from "@/src/missions/settings";
import type { MissionConfig } from "@/src/missions/settings";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

const WEEK_DAYS: { letter: string; value: WakeDayEnum }[] = [
  { letter: "S", value: "SUNDAY" },
  { letter: "M", value: "MONDAY" },
  { letter: "T", value: "TUESDAY" },
  { letter: "W", value: "WEDNESDAY" },
  { letter: "T", value: "THURSDAY" },
  { letter: "F", value: "FRIDAY" },
  { letter: "S", value: "SATURDAY" },
];

const DEFAULT_WAKE_DAYS = WEEK_DAYS.map((day) => day.value);

type AlarmDraftSnapshot = {
  targetWakeTimeHours: number;
  targetWakeTimeMinutes: number;
  wakeDays: WakeDayEnum[];
  selectedMissionIds: string[];
  missionSettings: MissionSettings;
  sound: AlarmSound;
  enabled: boolean;
  type: AlarmTypeEnum;
};

function createAlarmDraftSnapshot({
  alarmTime,
  alarmType,
  enabled,
  missionConfig,
  missionId,
  sound,
  wakeDays,
}: {
  alarmTime: Date;
  alarmType: AlarmTypeEnum;
  enabled: boolean;
  missionConfig: MissionConfig;
  missionId: string;
  sound: AlarmSound;
  wakeDays: WakeDayEnum[];
}): AlarmDraftSnapshot {
  const selectedMissionIds = [missionId || "object-hunt"];

  return {
    targetWakeTimeHours: alarmTime.getHours(),
    targetWakeTimeMinutes: alarmTime.getMinutes(),
    wakeDays:
      alarmType === "SCHEDULED" ? normalizeWakeDays(wakeDays) : [],
    selectedMissionIds,
    missionSettings: buildMissionSettings(missionConfig, selectedMissionIds),
    sound,
    enabled,
    type: alarmType,
  };
}

function normalizeWakeDays(wakeDays: WakeDayEnum[]) {
  return [...wakeDays].sort((left, right) => {
    const leftIndex = WEEK_DAYS.findIndex((day) => day.value === left);
    const rightIndex = WEEK_DAYS.findIndex((day) => day.value === right);

    return leftIndex - rightIndex;
  });
}

export default function AlarmEditModal({
  alarm,
  visible,
  mode,
  onClose,
  onDeleted,
  onSaved,
}: {
  alarm: AlarmType | null;
  visible: boolean;
  mode: "create" | "edit";
  onClose: () => void;
  onDeleted?: (alarmId: string) => void;
  onSaved?: (alarm: AlarmType) => void;
}) {
  const insets = useSafeAreaInsets();
  const missions = useMemo(
    () => getScreenBlueprint("5472080595203593339")?.missions ?? [],
    []
  );
  const [alarmTime, setAlarmTime] = useState(() => createTimeDate(alarm));
  const [alarmType, setAlarmType] = useState<AlarmTypeEnum>(
    alarm?.type ?? "SCHEDULED"
  );
  const [wakeDays, setWakeDays] = useState<WakeDayEnum[]>(
    alarm?.wakeDays?.length ? alarm.wakeDays : DEFAULT_WAKE_DAYS
  );
  const [missionId, setMissionId] = useState(
    getInitialMissionId(alarm, missions)
  );
  const [sound, setSound] = useState<AlarmSound>(alarm?.sound ?? "CLASSIC");
  const [enabled, setEnabled] = useState(alarm?.enabled ?? true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteConfirmVisible, setIsDeleteConfirmVisible] = useState(false);
  const [isTimePickerOpen, setIsTimePickerOpen] = useState(false);
  const [isMissionPickerOpen, setIsMissionPickerOpen] = useState(false);
  const [isMissionSettingsOpen, setIsMissionSettingsOpen] = useState(false);
  const [isSoundPickerOpen, setIsSoundPickerOpen] = useState(false);
  const [missionSettingsMissionId, setMissionSettingsMissionId] =
    useState<string | null>(null);
  const [missionConfig, setMissionConfig] = useState<MissionConfig>(() =>
    createMissionConfig(alarm?.missionSettings)
  );
  const [missionConfigDraft, setMissionConfigDraft] =
    useState<MissionConfig | null>(null);

  useEffect(() => {
    if (!visible) return;

    setAlarmTime(createTimeDate(alarm));
    setAlarmType(alarm?.type ?? "SCHEDULED");
    setWakeDays(alarm?.wakeDays?.length ? alarm.wakeDays : DEFAULT_WAKE_DAYS);
    setMissionId(getInitialMissionId(alarm, missions));
    setSound(alarm?.sound ?? "CLASSIC");
    setEnabled(alarm?.enabled ?? true);
    setIsSaving(false);
    setIsDeleting(false);
    setIsDeleteConfirmVisible(false);
    setIsTimePickerOpen(false);
    setIsMissionPickerOpen(false);
    setIsMissionSettingsOpen(false);
    setIsSoundPickerOpen(false);
    setMissionSettingsMissionId(null);
    setMissionConfig(createMissionConfig(alarm?.missionSettings));
    setMissionConfigDraft(null);
  }, [alarm, missions, visible]);

  const selectedMission = getMissionByValue(missionId, missions);
  const isScheduled = alarmType === "SCHEDULED";
  const initialSnapshot = useMemo(
    () =>
      createAlarmDraftSnapshot({
        alarmTime: createTimeDate(alarm),
        alarmType: alarm?.type ?? "SCHEDULED",
        enabled: alarm?.enabled ?? true,
        missionConfig: createMissionConfig(alarm?.missionSettings),
        missionId: getInitialMissionId(alarm, missions),
        sound: alarm?.sound ?? "CLASSIC",
        wakeDays: alarm?.wakeDays?.length ? alarm.wakeDays : DEFAULT_WAKE_DAYS,
      }),
    [alarm, missions]
  );
  const currentSnapshot = useMemo(
    () =>
      createAlarmDraftSnapshot({
        alarmTime,
        alarmType,
        enabled,
        missionConfig,
        missionId,
        sound,
        wakeDays,
      }),
    [alarmTime, alarmType, enabled, missionConfig, missionId, sound, wakeDays]
  );
  const hasUnsavedChanges =
    JSON.stringify(currentSnapshot) !== JSON.stringify(initialSnapshot);
  const isBusy = isSaving || isDeleting;

  const toggleWakeDay = (day: WakeDayEnum) => {
    setWakeDays((current) => {
      if (current.includes(day)) {
        return current.filter((item) => item !== day);
      }

      return [...current, day];
    });
  };

  const saveAlarm = async () => {
    const selectedMissionId = missionId || missions[0]?.id || "object-hunt";
    const selectedMissionIds = [selectedMissionId];
    const input = {
      targetWakeTimeHours: alarmTime.getHours(),
      targetWakeTimeMinutes: alarmTime.getMinutes(),
      wakeDays: isScheduled ? wakeDays : [],
      timezone: getCurrentTimezone(alarm),
      selectedMissionIds,
      missionSettings: buildMissionSettings(missionConfig, selectedMissionIds),
      sound,
      nextTriggerAtUtc: null,
      enabled,
      type: alarmType,
    };

    try {
      setIsSaving(true);

      const savedAlarm =
        mode === "edit" && alarm
          ? (
              await changeAlarmMutation({
                input: { ...input, id: alarm.id },
              })
            ).data?.changeAlarm
          : (await createAlarmMutation({ input })).data?.createAlarm;

      if (!savedAlarm) {
        throw new Error("Alarm mutation returned no alarm");
      }

      analytics.capture(
        mode === "create"
          ? ANALYTICS_EVENTS.alarmCreated
          : ANALYTICS_EVENTS.alarmUpdated,
        {
          alarm_source: "alarm_editor",
          alarm_type: alarmType,
          enabled,
          active_day_count: isScheduled ? wakeDays.length : 0,
          mission_type: selectedMissionId,
        }
      );

      onSaved?.(savedAlarm);
      onClose();
    } catch (error) {
      console.warn("Failed to save alarm", error);
      Alert.alert(t("alarmsSaveFailedTitle"), t("alarmsSaveFailedMessage"));
    } finally {
      setIsSaving(false);
    }
  };

  const deleteAlarm = async () => {
    if (mode !== "edit" || !alarm) return;

    try {
      setIsDeleting(true);

      const response = await deleteAlarmMutation({
        deleteAlarmId: alarm.id,
      });

      if (response.data?.deleteAlarm !== true) {
        throw new Error("Delete alarm mutation returned a negative result");
      }

      analytics.capture(ANALYTICS_EVENTS.alarmDeleted, {
        alarm_source: "alarm_editor",
        alarm_type: alarm.type,
        mission_type: alarm.selectedMissionIds?.[0],
      });

      onDeleted?.(alarm.id);
      setIsDeleteConfirmVisible(false);
      onClose();
    } catch (error) {
      console.warn("Failed to delete alarm", error);
      Alert.alert(t("alarmsDeleteFailedTitle"), t("alarmsDeleteFailedMessage"));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCloseAttempt = () => {
    if (isBusy) return;

    if (!hasUnsavedChanges) {
      onClose();
      return;
    }

    Alert.alert(
      t("alarmsUnsavedChangesTitle"),
      t("alarmsUnsavedChangesMessage"),
      [
        {
          text: t("alarmsUnsavedChangesDiscard"),
          style: "destructive",
          onPress: onClose,
        },
        {
          text: t("alarmsUnsavedChangesKeepEditing"),
          style: "cancel",
        },
        {
          text: t("alarmsUnsavedChangesSave"),
          onPress: () => {
            saveAlarm().catch((error) => {
              console.warn("Failed to save alarm from close prompt", error);
            });
          },
        },
      ]
    );
  };

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={handleCloseAttempt}
      >
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <SafeAreaView style={styles.sheetSafeArea}>
              <View style={styles.handle} />
              <View style={styles.header}>
                <Pressable
                  accessibilityLabel={t("commonClose")}
                  onPress={handleCloseAttempt}
                  style={({ pressed }) => [
                    styles.closeButton,
                    pressed && styles.closeButtonPressed,
                  ]}
                >
                  <X size={24} color={ONBOARDING_THEME.textMuted} />
                </Pressable>
                <Text style={styles.title}>
                  {mode === "edit" ? t("alarmsEditTitle") : t("alarmsCreateTitle")}
                </Text>
                <View style={styles.headerSpacer} />
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                  styles.content,
                  { paddingBottom: Math.max(insets.bottom + 116, 136) },
                ]}
              >

                <Pressable
                  onPress={() => setIsTimePickerOpen(true)}
                  style={({ pressed }) => [
                    styles.rowCard,
                    pressed && styles.rowCardPressed,
                  ]}
                >
                  <Text style={styles.rowTitle}>{t("alarmsAlarmTime")}</Text>
                  <Text style={styles.rowValue}>{formatTime(alarmTime)}</Text>
                </Pressable>

                <View style={styles.segmentedControl}>
                  <SegmentButton
                    active={alarmType === "SCHEDULED"}
                    icon={<Repeat2 size={18} color={alarmType === "SCHEDULED" ? ONBOARDING_THEME.accentStrong : ONBOARDING_THEME.textMuted} />}
                    label={t("alarmsScheduled")}
                    onPress={() => setAlarmType("SCHEDULED")}
                  />
                  <SegmentButton
                    active={alarmType === "ONE_TIME"}
                    icon={<CalendarDays size={18} color={alarmType === "ONE_TIME" ? ONBOARDING_THEME.accentStrong : ONBOARDING_THEME.textMuted} />}
                    label={t("alarmsOneTime")}
                    onPress={() => setAlarmType("ONE_TIME")}
                  />
                </View>

                {isScheduled ? (
                  <View style={styles.repeatCard}>
                    <Text style={styles.repeatTitle}>{t("alarmsRepeatOn")}</Text>
                    <View style={styles.daysRow}>
                      {WEEK_DAYS.map((day) => {
                        const isActive = wakeDays.includes(day.value);

                        return (
                          <Pressable
                            key={day.value}
                            onPress={() => toggleWakeDay(day.value)}
                            style={[
                              styles.dayButton,
                              isActive && styles.dayButtonActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.dayButtonText,
                                isActive && styles.dayButtonTextActive,
                              ]}
                            >
                              {day.letter}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                <View style={styles.optionGroup}>
                  <Pressable
                    onPress={() => setIsMissionPickerOpen(true)}
                    style={({ pressed }) => [
                      styles.optionRow,
                      pressed && styles.rowCardPressed,
                    ]}
                  >
                    <View style={styles.optionIconPlain}>
                      {renderMissionIcon(selectedMission, 38)}
                    </View>
                    <View style={styles.optionCopy}>
                      <Text style={styles.optionLabel}>{t("alarmsEditMission")}</Text>
                      <Text style={styles.optionValue}>
                        {selectedMission?.title ?? t("homeNotSet")}
                      </Text>
                    </View>
                    <ChevronRight size={22} color={ONBOARDING_THEME.textSoft} />
                  </Pressable>

                  <View style={styles.optionDivider} />

                  <Pressable
                    onPress={() => setIsSoundPickerOpen(true)}
                    style={({ pressed }) => [
                      styles.optionRow,
                      pressed && styles.rowCardPressed,
                    ]}
                  >
                    <View style={styles.optionIcon}>
                      <Music2 size={22} color={ONBOARDING_THEME.iconMuted} />
                    </View>
                    <View style={styles.optionCopy}>
                      <Text style={styles.optionLabel}>{t("alarmsEditSound")}</Text>
                      <Text style={styles.optionValue}>
                        {getAlarmSoundLabel(sound)}
                      </Text>
                    </View>
                    <ChevronRight size={22} color={ONBOARDING_THEME.textSoft} />
                  </Pressable>
                </View>

                {mode === "edit" ? (
                  <Pressable
                    disabled={isBusy}
                    onPress={() => setIsDeleteConfirmVisible(true)}
                    style={({ pressed }) => [
                      styles.deleteAlarmButton,
                      pressed && !isBusy && styles.deleteAlarmButtonPressed,
                      isBusy && styles.deleteAlarmButtonDisabled,
                    ]}
                  >
                    <Trash2 size={20} color={ONBOARDING_THEME.danger} />
                    <Text style={styles.deleteAlarmButtonText}>
                      {t("alarmsDeleteAlarm")}
                    </Text>
                  </Pressable>
                ) : null}

              </ScrollView>

              <View
                style={[
                  styles.actionBar,
                  { paddingBottom: Math.max(insets.bottom + 10, 24) },
                ]}
              >
                <Pressable
                  disabled={isBusy}
                  onPress={saveAlarm}
                  style={({ pressed }) => [
                    styles.saveButton,
                    pressed && !isBusy && styles.saveButtonPressed,
                    isBusy && styles.saveButtonDisabled,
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
                    style={styles.saveButtonGradient}
                  >
                    {isSaving ? (
                      <ActivityIndicator color={ONBOARDING_THEME.surface} />
                    ) : (
                      <Text style={styles.saveButtonText}>
                        {mode === "edit"
                          ? t("alarmsEditSave")
                          : t("alarmsCreateSave")}
                      </Text>
                    )}
                  </LinearGradient>
                </Pressable>
              </View>
            </SafeAreaView>
          </View>
          {isMissionPickerOpen ? (
            <MissionPickerSheet
              missions={missions}
              selectedMissionId={missionId}
              onClose={() => setIsMissionPickerOpen(false)}
              onSelect={(nextMissionId) => {
                setMissionSettingsMissionId(nextMissionId);
                setMissionConfigDraft(cloneMissionConfig(missionConfig));
                setIsMissionPickerOpen(false);
                setIsMissionSettingsOpen(true);
              }}
            />
          ) : null}
          {isMissionSettingsOpen ? (
            <MissionSettingsSheet
              mission={getMissionByValue(
                missionSettingsMissionId ?? missionId,
                missions
              )}
              missions={missions}
              config={missionConfigDraft ?? missionConfig}
              onBack={() => {
                setIsMissionSettingsOpen(false);
                setMissionConfigDraft(null);
                setIsMissionPickerOpen(true);
              }}
              onChangeConfig={(nextConfig) =>
                setMissionConfigDraft((current) => {
                  const baseConfig = current ?? cloneMissionConfig(missionConfig);
                  return typeof nextConfig === "function"
                    ? nextConfig(baseConfig)
                    : nextConfig;
                })
              }
              onDone={(nextMissionId) => {
                if (missionConfigDraft) {
                  setMissionConfig(cloneMissionConfig(missionConfigDraft));
                }
                setMissionId(nextMissionId);
                setIsMissionSettingsOpen(false);
                setMissionSettingsMissionId(null);
                setMissionConfigDraft(null);
              }}
            />
          ) : null}
          <SoundPickerSheet
            selectedSound={sound}
            visible={isSoundPickerOpen}
            isSaving={isBusy}
            presentation="inline"
            onClose={() => setIsSoundPickerOpen(false)}
            onSelect={setSound}
          />
          <DeleteAlarmConfirmModal
            visible={isDeleteConfirmVisible}
            isDeleting={isDeleting}
            onClose={() => {
              if (!isDeleting) setIsDeleteConfirmVisible(false);
            }}
            onConfirm={deleteAlarm}
          />
        </View>
      </Modal>

      <DatePicker
        modal
        mode="time"
        open={isTimePickerOpen}
        date={alarmTime}
        onConfirm={(date) => {
          setIsTimePickerOpen(false);
          setAlarmTime(date);
        }}
        onCancel={() => setIsTimePickerOpen(false)}
      />

    </>
  );
}

function DeleteAlarmConfirmModal({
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
  if (!visible) return null;

  return (
    <Pressable style={styles.confirmOverlay} onPress={onClose}>
      <Pressable style={styles.confirmCard} onPress={() => {}}>
        <View style={styles.confirmIconWrap}>
          <Trash2 size={28} color={ONBOARDING_THEME.danger} />
        </View>
        <Text style={styles.confirmTitle}>{t("alarmsDeleteConfirmTitle")}</Text>
        <Text style={styles.confirmPrompt}>
          {t("alarmsDeleteConfirmMessage")}
        </Text>
        <View style={styles.confirmActions}>
          <Pressable
            disabled={isDeleting}
            onPress={onClose}
            style={[
              styles.confirmSecondaryButton,
              isDeleting && styles.confirmButtonDisabled,
            ]}
          >
            <Text style={styles.confirmSecondaryButtonText}>
              {t("settingsDeleteConfirmCancel")}
            </Text>
          </Pressable>
          <Pressable
            disabled={isDeleting}
            onPress={onConfirm}
            style={[
              styles.confirmPrimaryButton,
              styles.confirmDeleteButton,
              isDeleting && styles.confirmButtonDisabled,
            ]}
          >
            {isDeleting ? (
              <ActivityIndicator color={ONBOARDING_THEME.surface} />
            ) : (
              <Text style={styles.confirmPrimaryButtonText}>
                {t("alarmsDeleteConfirmAction")}
              </Text>
            )}
          </Pressable>
        </View>
      </Pressable>
    </Pressable>
  );
}

function SegmentButton({
  active,
  icon,
  label,
  onPress,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.segmentButton, active && styles.segmentButtonActive]}
    >
      {icon}
      <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function MissionPickerSheet({
  missions,
  selectedMissionId,
  onClose,
  onSelect,
}: {
  missions: MissionItem[];
  selectedMissionId: string;
  onClose: () => void;
  onSelect: (missionId: string) => void;
}) {
  const insets = useSafeAreaInsets();

  return (
      <View style={styles.pickerLayer}>
        <View style={styles.pickerSheet}>
          <SafeAreaView style={styles.sheetSafeArea}>
            <View style={styles.pickerHeader}>
              <Pressable
                accessibilityLabel={t("commonClose")}
                onPress={onClose}
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed && styles.closeButtonPressed,
                ]}
              >
                <X size={24} color={ONBOARDING_THEME.textMuted} />
              </Pressable>
              <Text style={styles.title}>{t("alarmsChooseMission")}</Text>
              <View style={styles.headerSpacer} />
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[
                styles.missionGrid,
                { paddingBottom: Math.max(insets.bottom + 28, 48) },
              ]}
            >
              {missions.map((mission) => {
                const isSelected =
                  normalizeMissionValue(mission.id) ===
                  normalizeMissionValue(selectedMissionId);

                return (
                  <Pressable
                    key={mission.id}
                    onPress={() => onSelect(mission.id)}
                    style={({ pressed }) => [
                      styles.missionCard,
                      isSelected && styles.missionCardSelected,
                      pressed && styles.rowCardPressed,
                    ]}
                  >
                    <View style={styles.missionIconPlain}>
                      {renderMissionIcon(mission, 52)}
                    </View>
                    <Text style={styles.missionTitle}>{mission.title}</Text>
                    <Text style={styles.missionSubtitle}>{mission.subtitle}</Text>
                    {isSelected ? (
                      <View style={styles.selectedCheck}>
                        <Check size={15} color={ONBOARDING_THEME.surface} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </SafeAreaView>
        </View>
      </View>
  );
}
function createTimeDate(alarm: AlarmType | null) {
  const date = new Date();
  date.setSeconds(0, 0);
  date.setHours(alarm?.targetWakeTimeHours ?? 6, alarm?.targetWakeTimeMinutes ?? 0);
  return date;
}

function getInitialMissionId(alarm: AlarmType | null, missions: MissionItem[]) {
  const alarmMission = alarm?.selectedMissionIds?.[0];
  if (alarmMission) {
    const matchedMission = getMissionByValue(alarmMission, missions);
    return matchedMission?.id ?? alarmMission;
  }

  return missions[0]?.id ?? "object-hunt";
}

function getMissionByValue(value: string | undefined, missions: MissionItem[]) {
  if (!value) return undefined;

  const normalizedValue = normalizeMissionValue(value);
  return missions.find((mission) => {
    return (
      normalizeMissionValue(mission.id) === normalizedValue ||
      normalizeMissionValue(mission.title) === normalizedValue
    );
  });
}

function renderMissionIcon(mission?: MissionItem, size = 24) {
  if (!mission) {
    return <AlarmClock size={size} color={ONBOARDING_THEME.missionAccent} />;
  }

  if (typeof mission.icon === "function") {
    const Icon = mission.icon;
    return <Icon size={size} color={ONBOARDING_THEME.missionAccent} />;
  }

  return (
    <Image
      source={mission.icon}
      style={{ width: size, height: size }}
      contentFit="contain"
    />
  );
}

function formatTime(date: Date) {
  const hour12 = date.getHours() % 12 || 12;
  const minutes = date.getMinutes().toString().padStart(2, "0");
  return `${hour12}:${minutes}`;
}

function getCurrentTimezone(alarm: AlarmType | null) {
  return (
    alarm?.timezone ??
    Intl.DateTimeFormat().resolvedOptions().timeZone ??
    "UTC"
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: ONBOARDING_THEME.appOverlay,
  },
  pickerLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    elevation: 20,
    justifyContent: "flex-end",
    backgroundColor: ONBOARDING_THEME.appOverlaySoft,
  },
  sheet: {
    height: "94%",
    overflow: "hidden",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    backgroundColor: ONBOARDING_THEME.background,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  pickerSheet: {
    height: "91%",
    overflow: "hidden",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    backgroundColor: ONBOARDING_THEME.background,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  soundSheet: {
    height: "66%",
    overflow: "hidden",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    backgroundColor: ONBOARDING_THEME.background,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  missionSettingsSheet: {
    height: "94%",
    overflow: "hidden",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    backgroundColor: ONBOARDING_THEME.background,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  itemSheet: {
    height: "94%",
    overflow: "hidden",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    backgroundColor: ONBOARDING_THEME.background,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  sheetSafeArea: {
    flex: 1,
  },
  handle: {
    alignSelf: "center",
    width: 48,
    height: 5,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.appHandle,
    marginTop: 10,
  },
  header: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  pickerHeader: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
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
    elevation: 3,
  },
  closeButtonPressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.86,
  },
  headerSpacer: {
    width: 54,
    height: 54,
  },
  title: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: -0.3,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 10,
    gap: 14,
  },
  nameCard: {
    minHeight: 64,
    borderRadius: 24,
    justifyContent: "center",
    paddingHorizontal: 20,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  nameText: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: "500",
    letterSpacing: -0.3,
  },
  rowCard: {
    minHeight: 60,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  rowCardPressed: {
    transform: [{ scale: 0.99 }],
    opacity: 0.9,
  },
  rowTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "600",
  },
  rowValue: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "700",
  },
  segmentedControl: {
    minHeight: 64,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    padding: 5,
    gap: 5,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  segmentButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  segmentButtonActive: {
    backgroundColor: ONBOARDING_THEME.accentSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.borderStrong,
    shadowColor: ONBOARDING_THEME.appShadowStrong,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 4,
  },
  segmentLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "700",
  },
  segmentLabelActive: {
    color: ONBOARDING_THEME.accentStrong,
  },
  repeatCard: {
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  repeatTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "600",
    marginBottom: 14,
  },
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  dayButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.soundAccentSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  dayButtonActive: {
    backgroundColor: ONBOARDING_THEME.accentSoft,
    borderColor: ONBOARDING_THEME.borderStrong,
  },
  dayButtonText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 18,
    fontWeight: "700",
  },
  dayButtonTextActive: {
    color: ONBOARDING_THEME.accentStrong,
  },
  optionGroup: {
    overflow: "hidden",
    borderRadius: 24,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  optionRow: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    gap: 14,
  },
  optionIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.soundAccentSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  optionIconPlain: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  optionCopy: {
    flex: 1,
  },
  optionLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "600",
  },
  optionValue: {
    color: ONBOARDING_THEME.text,
    fontSize: 21,
    lineHeight: 26,
    fontWeight: "600",
    marginTop: 1,
  },
  optionDivider: {
    height: 1,
    marginLeft: 78,
    backgroundColor: ONBOARDING_THEME.appDivider,
  },
  deleteAlarmButton: {
    minHeight: 58,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.dangerBorder,
  },
  deleteAlarmButtonPressed: {
    transform: [{ scale: 0.99 }],
    opacity: 0.86,
  },
  deleteAlarmButtonDisabled: {
    opacity: 0.58,
  },
  deleteAlarmButtonText: {
    color: ONBOARDING_THEME.danger,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
  },
  selectedObjectsCard: {
    minHeight: 96,
    borderRadius: 24,
    justifyContent: "center",
    paddingHorizontal: 18,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  selectedObjectsTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "600",
  },
  selectedObjectsSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "500",
    marginTop: 4,
  },
  actionBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 24,
    paddingTop: 12,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderTopWidth: 1,
    borderTopColor: ONBOARDING_THEME.appDivider,
  },
  saveButton: {
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 8,
  },
  saveButtonPressed: {
    transform: [{ scale: 0.985 }],
  },
  saveButtonDisabled: {
    opacity: 0.72,
  },
  saveButtonGradient: {
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  saveButtonText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "700",
  },
  missionGrid: {
    paddingHorizontal: 24,
    paddingTop: 8,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  missionCard: {
    width: "47.9%",
    minHeight: 194,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 18,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  missionCardSelected: {
    borderColor: ONBOARDING_THEME.borderStrong,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
  },
  missionIconPlain: {
    width: 66,
    height: 66,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  missionTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 19,
    lineHeight: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  missionSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 5,
  },
  selectedCheck: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.accent,
  },
  confirmOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: ONBOARDING_THEME.appOverlay,
    zIndex: 40,
    elevation: 40,
  },
  confirmCard: {
    width: "100%",
    maxWidth: 430,
    borderRadius: 30,
    padding: 24,
    alignItems: "center",
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.appShadowStrong,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 1,
    shadowRadius: 28,
    elevation: 8,
  },
  confirmIconWrap: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.dangerSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.dangerBorder,
    marginBottom: 16,
  },
  confirmTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
    textAlign: "center",
  },
  confirmPrompt: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 8,
  },
  confirmActions: {
    width: "100%",
    flexDirection: "row",
    gap: 12,
    marginTop: 22,
  },
  confirmSecondaryButton: {
    flex: 1,
    minHeight: 54,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.soundAccentSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  confirmSecondaryButtonText: {
    color: ONBOARDING_THEME.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "700",
  },
  confirmPrimaryButton: {
    flex: 1,
    minHeight: 54,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmDeleteButton: {
    backgroundColor: ONBOARDING_THEME.danger,
  },
  confirmPrimaryButtonText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "800",
  },
  confirmButtonDisabled: {
    opacity: 0.62,
  },
  missionSettingsContent: {
    paddingHorizontal: 24,
    paddingTop: 8,
    gap: 16,
  },
  videoPlaceholder: {
    minHeight: 220,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    shadowColor: ONBOARDING_THEME.appShadow,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 1,
    shadowRadius: 28,
    elevation: 4,
  },
  videoPlayButton: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  videoPlaceholderText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  missionSettingsCard: {
    borderRadius: 28,
    padding: 20,
    gap: 14,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  missionSettingsHeadline: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  missionSettingsDescription: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
  },
  settingRowCard: {
    minHeight: 72,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  settingRowTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
  },
  settingRowSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "600",
    marginTop: 2,
  },
  counterCard: {
    borderRadius: 22,
    padding: 16,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  counterLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
    marginBottom: 12,
  },
  counterControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  counterButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  counterButtonDisabled: {
    opacity: 0.42,
  },
  counterValueWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
  },
  counterValue: {
    color: ONBOARDING_THEME.text,
    fontSize: 36,
    lineHeight: 42,
    fontWeight: "700",
    letterSpacing: -0.6,
  },
  counterSuffix: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700",
    marginBottom: 4,
  },
  mathExampleCard: {
    minHeight: 250,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  exampleBadge: {
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
    backgroundColor: ONBOARDING_THEME.accentSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.borderStrong,
  },
  exampleBadgeText: {
    color: ONBOARDING_THEME.accentStrong,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: "800",
  },
  mathExpression: {
    color: ONBOARDING_THEME.text,
    fontSize: 54,
    lineHeight: 62,
    fontWeight: "800",
    letterSpacing: -1,
  },
  mathAnswerBox: {
    minWidth: 190,
    minHeight: 76,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.borderStrong,
  },
  mathAnswerText: {
    color: ONBOARDING_THEME.text,
    fontSize: 42,
    lineHeight: 48,
    fontWeight: "800",
  },
  difficultyCard: {
    borderRadius: 22,
    padding: 16,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  difficultyHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 18,
  },
  difficultyTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
  },
  sliderTrack: {
    height: 34,
    justifyContent: "center",
  },
  sliderProgress: {
    position: "absolute",
    left: 0,
    height: 6,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.accentStrong,
  },
  sliderKnob: {
    position: "absolute",
    width: 26,
    height: 26,
    marginLeft: -13,
    borderRadius: 13,
    backgroundColor: ONBOARDING_THEME.surface,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    shadowColor: ONBOARDING_THEME.appShadowStrong,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
  },
  sliderStop: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 32,
    marginLeft: -16,
    alignItems: "center",
    justifyContent: "center",
  },
  sliderDot: {
    width: 7,
    height: 7,
    alignSelf: "center",
    borderRadius: 4,
    backgroundColor: ONBOARDING_THEME.appDivider,
  },
  sliderDotActive: {
    backgroundColor: ONBOARDING_THEME.surface,
  },
  sliderLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  sliderLabel: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "600",
  },
  itemSheetSummary: {
    paddingHorizontal: 24,
    paddingTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  itemSheetCount: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
  },
  itemSheetAction: {
    color: ONBOARDING_THEME.missionAccent,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "800",
  },
  itemSheetDescription: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
    paddingHorizontal: 24,
    paddingTop: 14,
    textAlign: "center",
  },
  itemSectionTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    paddingHorizontal: 24,
    paddingTop: 20,
  },
  itemGrid: {
    paddingHorizontal: 24,
    paddingTop: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  itemCard: {
    width: "31.2%",
    minHeight: 126,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  itemCardSelected: {
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.success,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
  },
  itemEmoji: {
    fontSize: 34,
    lineHeight: 42,
    marginBottom: 8,
  },
  itemLabel: {
    color: ONBOARDING_THEME.text,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  soundList: {
    paddingHorizontal: 24,
    paddingTop: 4,
    gap: 10,
  },
  soundRow: {
    minHeight: 64,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  soundRowSelected: {
    borderColor: ONBOARDING_THEME.borderStrong,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
  },
  soundIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.soundAccentSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  soundText: {
    flex: 1,
    color: ONBOARDING_THEME.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "600",
  },
});
