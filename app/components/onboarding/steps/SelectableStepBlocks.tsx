import { Check } from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  ImageSourcePropType,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import {
  MissionSettingsSheet,
} from "@/components/alarms/MissionSettingsSheet";
import Text from "@/components/Text";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import type { MissionItem } from "@/const/onboarding/screenBlueprints";
import {
  buildMissionSettings,
  cloneMissionConfig,
  createMissionConfig,
  normalizeMissionValue,
} from "@/src/missions/settings";
import type { MissionConfig } from "@/src/missions/settings";
import { useOnboardingStore } from "@/store/useOnboardingStore";
import type { OnboardingOption, OnboardingStep } from "@/types/onboarding";
import AlarmOptionCard from "../AlarmOptionCard";
import LiquidGlassSurface from "../LiquidGlassSurface";

export function QuoteCard({ subtitle }: { subtitle?: string }) {
  return (
    <View style={styles.quoteWrap}>
      <Text style={styles.quoteText}>If you win the morning, you win the day.</Text>
      <Text style={styles.quoteAuthor}>{subtitle}</Text>
    </View>
  );
}

export function MissionList({
  step,
  missions,
}: {
  step: OnboardingStep;
  missions: MissionItem[];
}) {
  const answerStep = useOnboardingStore((state) => state.answerStep);
  const updateData = useOnboardingStore((state) => state.updateData);
  const missionSettings = useOnboardingStore((state) => state.data.missionSettings);
  const selectedMissionId = useOnboardingStore((state) => {
    const value = state.data.selectedMissionId ?? state.data.answers[step.id]?.value;
    return typeof value === "string" ? value : undefined;
  });
  const [settingsMissionId, setSettingsMissionId] = useState<string | null>(null);
  const [missionConfig, setMissionConfig] = useState<MissionConfig>(() =>
    createMissionConfig(missionSettings)
  );
  const [missionConfigDraft, setMissionConfigDraft] =
    useState<MissionConfig | null>(null);
  const settingsMission = useMemo(
    () => getMissionByValue(settingsMissionId ?? selectedMissionId, missions),
    [missions, selectedMissionId, settingsMissionId]
  );

  useEffect(() => {
    setMissionConfig(createMissionConfig(missionSettings));
  }, [missionSettings]);

  const saveMissionSettings = async (
    missionId: string,
    nextMissionConfig: MissionConfig
  ) => {
    const selectedMissionIds = [missionId];
    const mission = getMissionByValue(missionId, missions);

    await answerStep(
      step.id,
      missionId,
      "single-choice",
      mission?.title ?? missionId
    );
    await updateData({
      missionSettings: buildMissionSettings(nextMissionConfig, selectedMissionIds),
    });
    setMissionConfig(cloneMissionConfig(nextMissionConfig));
    setSettingsMissionId(null);
    setMissionConfigDraft(null);
  };
  const commitMissionSettings = (missionId: string | undefined) => {
    if (!missionId) {
      setSettingsMissionId(null);
      setMissionConfigDraft(null);
      return;
    }

    saveMissionSettings(
      missionId,
      missionConfigDraft ?? missionConfig
    ).catch((error) => {
      console.warn("Failed to save onboarding mission settings", error);
    });
  };
  const saveCurrentMissionSettings = () => {
    commitMissionSettings(settingsMissionId ?? selectedMissionId);
  };

  return (
    <View style={styles.missionList}>
      {missions.map((mission) => (
        <MissionRow
          key={mission.id}
          mission={mission}
          selected={selectedMissionId === mission.id}
          onSelect={() => {
            setMissionConfigDraft(cloneMissionConfig(missionConfig));
            setSettingsMissionId(mission.id);
          }}
        />
      ))}
      <Modal
        visible={Boolean(settingsMissionId)}
        transparent
        animationType="slide"
        onRequestClose={saveCurrentMissionSettings}
      >
        <View style={styles.settingsModalRoot}>
          <MissionSettingsSheet
            mission={settingsMission}
            missions={missions}
            config={missionConfigDraft ?? missionConfig}
            onBack={() => {
              setSettingsMissionId(null);
              setMissionConfigDraft(null);
            }}
            onChangeConfig={(nextConfig) =>
              setMissionConfigDraft((current) => {
                const baseConfig = current ?? cloneMissionConfig(missionConfig);
                return typeof nextConfig === "function"
                  ? nextConfig(baseConfig)
                  : nextConfig;
              })
            }
            onDone={commitMissionSettings}
          />
        </View>
      </Modal>
    </View>
  );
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

function MissionRow({
  mission,
  selected,
  onSelect,
}: {
  mission: MissionItem;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <Pressable onPress={onSelect} style={({ pressed }) => pressed && styles.pressed}>
      <LiquidGlassSurface
        style={[styles.missionRow, selected && styles.selectedRow]}
        contentStyle={styles.missionContent}
      >
        <View style={styles.missionIcon}>{renderMissionIcon(mission.icon)}</View>
        <View style={styles.missionCopy}>
          <Text style={styles.missionTitle}>{mission.title}</Text>
          <Text style={styles.missionSubtitle}>{mission.subtitle}</Text>
        </View>
        <Radio selected={selected} />
      </LiquidGlassSurface>
    </Pressable>
  );
}

function renderMissionIcon(icon: MissionItem["icon"]) {
  if (typeof icon === "function") {
    const Icon = icon;
    return <Icon size={24} color={ONBOARDING_THEME.accentStrong} />;
  }

  return <Image source={icon as ImageSourcePropType} style={styles.missionImage} />;
}

const wakeDays = [
  { id: "monday", label: "Monday" },
  { id: "tuesday", label: "Tuesday" },
  { id: "wednesday", label: "Wednesday" },
  { id: "thursday", label: "Thursday" },
  { id: "friday", label: "Friday" },
  { id: "saturday", label: "Saturday" },
  { id: "sunday", label: "Sunday" },
];
const defaultWakeDayIds = wakeDays.map((day) => day.id);

export function DaysList({ step }: { step: OnboardingStep }) {
  const answerStep = useOnboardingStore((state) => state.answerStep);
  const selectedDayValue = useOnboardingStore(
    (state) => state.data.answers[step.id]?.value
  );
  const selectedDayIds = Array.isArray(selectedDayValue)
    ? selectedDayValue.filter((item): item is string => typeof item === "string")
    : undefined;
  const activeDayIds = selectedDayIds ?? defaultWakeDayIds;

  useEffect(() => {
    if (!selectedDayIds) {
      answerStep(
        step.id,
        defaultWakeDayIds,
        "multi-choice",
        wakeDays.map((day) => day.label).join(", ")
      );
    }
  }, [answerStep, selectedDayIds, step.id]);

  const toggleDay = (dayId: string) => {
    const nextDayIds = activeDayIds.includes(dayId)
      ? activeDayIds.filter((selectedDayId) => selectedDayId !== dayId)
      : [...activeDayIds, dayId];
    const selectedLabels = wakeDays
      .filter((day) => nextDayIds.includes(day.id))
      .map((day) => day.label);

    answerStep(step.id, nextDayIds, "multi-choice", selectedLabels.join(", "));
  };

  return (
    <View style={styles.options}>
      {wakeDays.map((day) => {
        const selected = activeDayIds.includes(day.id);

        return (
          <Pressable
            key={day.id}
            onPress={() => toggleDay(day.id)}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <SelectableRow label={day.label} selected={selected} />
          </Pressable>
        );
      })}
    </View>
  );
}

const soundOptions = [
  {
    id: "ring-during-mission",
    label: "Keep alarm ringing while completing the mission.",
  },
  {
    id: "pause-unless-left-app",
    label: "Stop alarm ringing unless I leave the app during the mission.",
  },
];

export function SoundChoice({ step }: { step: OnboardingStep }) {
  const answerStep = useOnboardingStore((state) => state.answerStep);
  const selectedSoundId = useOnboardingStore((state) => {
    const value = state.data.answers[step.id]?.value;
    return typeof value === "string" ? value : undefined;
  });

  return (
    <View style={styles.options}>
      {soundOptions.map((option) => (
        <View key={option.id}>
          <AlarmOptionCard
            option={option as OnboardingOption}
            selected={selectedSoundId === option.id}
            onPress={() =>
              answerStep(step.id, option.id, "single-choice", option.label)
            }
          />
        </View>
      ))}
    </View>
  );
}

function SelectableRow({ label, selected }: { label: string; selected: boolean }) {
  return (
    <LiquidGlassSurface
      style={[styles.selectableRow, selected && styles.selectedRow]}
      contentStyle={styles.selectableContent}
    >
      <Text style={styles.selectableText}>{label}</Text>
      <Radio selected={selected} />
    </LiquidGlassSurface>
  );
}

function Radio({ selected }: { selected: boolean }) {
  return (
    <View style={[styles.radio, selected && styles.radioSelected]}>
      {selected ? <Check size={18} color={ONBOARDING_THEME.darkButtonText} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  quoteWrap: {
    flex: 1,
    minHeight: 430,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
  },
  quoteText: {
    color: ONBOARDING_THEME.text,
    fontSize: 44,
    lineHeight: 52,
    fontWeight: "700",
    textAlign: "center",
  },
  quoteAuthor: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 18,
    fontWeight: "700",
  },
  missionList: {
    gap: 12,
  },
  settingsModalRoot: {
    flex: 1,
  },
  pressed: {
    transform: [{ scale: 0.99 }],
    opacity: 0.9,
  },
  missionRow: {
    minHeight: 92,
  },
  selectedRow: {
    borderWidth: 2,
    borderColor: ONBOARDING_THEME.accentStrong,
    backgroundColor: ONBOARDING_THEME.accentSoft,
  },
  missionContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  missionIcon: {
    width: 54,
    height: 54,
    // borderRadius: 27,
    resizeMode: "contain",
    alignItems: "center",
    // backgroundColor: ONBOARDING_THEME.accentSoft,
  },
  missionImage: {
    width: 48,
    height: 48,
    resizeMode: "contain",
  },
  missionCopy: {
    flex: 1,
    gap: 4,
  },
  missionTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    fontWeight: "700",
  },
  missionSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  radio: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ONBOARDING_THEME.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.surfaceMuted,
  },
  radioSelected: {
    backgroundColor: ONBOARDING_THEME.accentStrong,
    borderColor: ONBOARDING_THEME.accentStrong,
  },
  previewEye: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(17,17,17,0.06)",
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(17,17,17,0.28)",
  },
  sheet: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 34,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    backgroundColor: ONBOARDING_THEME.surfaceStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    gap: 18,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 999,
    backgroundColor: ONBOARDING_THEME.borderStrong,
    opacity: 0.45,
    marginBottom: 4,
  },
  sheetTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    textAlign: "center",
  },
  options: {
    gap: 12,
  },
  selectableRow: {
    minHeight: 70,
  },
  selectableContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 14,
  },
  selectableText: {
    flex: 1,
    color: ONBOARDING_THEME.text,
    fontSize: 18,
    fontWeight: "700",
  },
});
