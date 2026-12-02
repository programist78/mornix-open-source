import { LinearGradient } from "expo-linear-gradient";
import { Video, ResizeMode } from "expo-av";
import { Image } from "expo-image";
import {
  ArrowLeft,
  ChevronRight,
  GripVertical,
  Minus,
  Play,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react-native";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import type { DimensionValue } from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/Text";
import type { MissionItem } from "@/const/onboarding/screenBlueprints";
import { t } from "@/const/translations";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import {
  DIFFICULTY_LEVELS,
  HOUSEHOLD_ITEMS,
  canSaveRoutine,
  createRoutineStep,
  getDiscreteSliderIndex,
  isMissionAvailableForRoutine,
  normalizeMissionValue,
  removeRoutineStep,
  reorderRoutineSteps,
  STRETCH_MAX_DURATION_MN,
  STRETCH_MIN_DURATION_MN,
  WAKE_THE_SUN_DIFFICULTY_LEVELS,
  WAKE_THE_SUN_MAX_OBSTACLE_COUNT,
  WAKE_THE_SUN_MIN_OBSTACLE_COUNT,
} from "@/src/missions/settings";
import type {
  MissionConfig,
  RoutineStepConfig,
  SingleMissionConfig,
} from "@/src/missions/settings";

const MISSION_VIDEO_BASE_URL = process.env.EXPO_PUBLIC_MISSION_VIDEO_BASE_URL?.replace(/\/+$/, "");
const MISSION_VIDEO_FILENAMES: Partial<Record<string, string>> = {
  "affirmation": "affirmation.mp4",
  "bible": "bible.mp4",
  "make-bed": "bed.mp4",
  "object-hunt": "object-hunt.mp4",
  "sky-photo": "sky.mp4",
  "wake-the-sun": "wake-the-sun.mov",
  "routine": "routine-demo.mov",
  "drink-water": "drink-water-demo.mov",
  "stretch": "stretch-demo.mov",
  "wash-face": "wash-face-demo.mov",
  "prepare-breakfast": "prepare-breakfast-demo.mov",
};

export function MissionSettingsSheet({
  mission,
  missions = [],
  config,
  onBack,
  onChangeConfig,
  onDone,
}: {
  mission?: MissionItem;
  missions?: MissionItem[];
  config: MissionConfig;
  onBack: () => void;
  onChangeConfig: React.Dispatch<React.SetStateAction<MissionConfig>>;
  onDone: (missionId: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const missionId = mission?.id ?? "object-hunt";
  const normalizedMissionId = normalizeMissionValue(missionId);
  const mathLevel = DIFFICULTY_LEVELS[config.mathDifficulty];
  const isSaveEnabled =
    normalizedMissionId !== "routine" || canSaveRoutine(config.routineSteps);
  const [isObjectItemsOpen, setIsObjectItemsOpen] = useState(false);
  const [isRoutineDragging, setIsRoutineDragging] = useState(false);
  const [routineScreen, setRoutineScreen] = useState<
    "builder" | "picker" | "mission-settings"
  >("builder");
  const [activeRoutineMissionId, setActiveRoutineMissionId] = useState<
    string | null
  >(null);
  const [activeRoutineStepId, setActiveRoutineStepId] = useState<string | null>(
    null
  );
  const [nestedMissionConfig, setNestedMissionConfig] =
    useState<MissionConfig | null>(null);
  const handleDone = useCallback(() => {
    if (!isSaveEnabled) return;

    onDone(missionId);
  }, [isSaveEnabled, missionId, onDone]);

  const updateRoutineSteps = useCallback(
    (updater: (steps: RoutineStepConfig[]) => RoutineStepConfig[]) => {
      onChangeConfig((current) => ({
        ...current,
        routineSteps: updater(current.routineSteps),
      }));
    },
    [onChangeConfig]
  );
  const moveRoutineStep = useCallback(
    (fromIndex: number, toIndex: number) => {
      updateRoutineSteps((steps) =>
        reorderRoutineSteps(steps, fromIndex, toIndex)
      );
    },
    [updateRoutineSteps]
  );

  const openRoutineMission = useCallback(
    (nextMissionId: string, step?: RoutineStepConfig) => {
      const nextSettings = step?.settings ?? createRoutineStep(nextMissionId).settings;

      setActiveRoutineMissionId(nextMissionId);
      setActiveRoutineStepId(step?.id ?? null);
      setNestedMissionConfig(createNestedMissionConfig(nextSettings));
      setRoutineScreen("mission-settings");
    },
    []
  );

  const commitRoutineMission = useCallback(() => {
    if (!activeRoutineMissionId || !nestedMissionConfig) return;

    const nextSettings = toSingleMissionConfig(nestedMissionConfig);
    const normalizedActiveMissionId = normalizeMissionValue(
      activeRoutineMissionId
    );

    updateRoutineSteps((steps) => {
      if (activeRoutineStepId) {
        return steps.map((step) =>
          step.id === activeRoutineStepId
            ? { ...step, settings: nextSettings }
            : step
        );
      }

      if (
        steps.some(
          (step) =>
            normalizeMissionValue(step.missionId) === normalizedActiveMissionId
        )
      ) {
        return steps;
      }

      return [
        ...steps,
        {
          ...createRoutineStep(normalizedActiveMissionId),
          settings: nextSettings,
        },
      ];
    });
    setRoutineScreen("builder");
    setActiveRoutineMissionId(null);
    setActiveRoutineStepId(null);
    setNestedMissionConfig(null);
  }, [
    activeRoutineMissionId,
    activeRoutineStepId,
    nestedMissionConfig,
    updateRoutineSteps,
  ]);

  if (normalizedMissionId === "routine" && routineScreen === "picker") {
    return (
      <RoutineMissionPicker
        missions={missions}
        selectedMissionIds={config.routineSteps.map((step) => step.missionId)}
        onBack={() => setRoutineScreen("builder")}
        onSelect={(nextMissionId) => openRoutineMission(nextMissionId)}
      />
    );
  }

  if (
    normalizedMissionId === "routine" &&
    routineScreen === "mission-settings" &&
    activeRoutineMissionId &&
    nestedMissionConfig
  ) {
    return (
      <MissionSettingsSheet
        key={`${activeRoutineStepId ?? "new"}:${activeRoutineMissionId}`}
        mission={getMissionByValue(activeRoutineMissionId, missions)}
        missions={missions}
        config={nestedMissionConfig}
        onBack={() =>
          setRoutineScreen(activeRoutineStepId ? "builder" : "picker")
        }
        onChangeConfig={(nextConfig) =>
          setNestedMissionConfig((current) => {
            if (!current) return current;
            return typeof nextConfig === "function"
              ? nextConfig(current)
              : nextConfig;
          })
        }
        onDone={commitRoutineMission}
      />
    );
  }

  return (
    <>
      <View style={styles.pickerLayer}>
      <View style={styles.missionSettingsSheet}>
        <SafeAreaView style={styles.sheetSafeArea}>
          <View style={styles.pickerHeader}>
            <Pressable
              accessibilityLabel={t("commonBack")}
              onPress={onBack}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}
            >
              <ArrowLeft size={24} color={ONBOARDING_THEME.textMuted} />
            </Pressable>
            <Text style={styles.title}>{getMissionSettingsTitle(mission)}</Text>
            <Pressable
              accessibilityLabel={t("commonClose")}
              onPress={handleDone}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}
            >
              <X size={24} color={ONBOARDING_THEME.textMuted} />
            </Pressable>
          </View>

          <ScrollView
            scrollEnabled={!isRoutineDragging}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.missionSettingsContent,
              { paddingBottom: Math.max(insets.bottom + 116, 136) },
            ]}
          >
            {normalizedMissionId === "math" ? (
              <View style={styles.mathExampleCard}>
                <View style={styles.exampleBadge}>
                  <Text style={styles.exampleBadgeText}>
                    {t("missionSettingsExample")}
                  </Text>
                </View>
                <Text style={styles.mathExpression}>{mathLevel.example}</Text>
                <View style={styles.mathAnswerBox}>
                  <Text style={styles.mathAnswerText}>{mathLevel.answer}</Text>
                </View>
              </View>
            ) : (
              <MissionVideoPreview missionId={normalizedMissionId} />
            )}

            {normalizedMissionId === "object-hunt" ? (
              <View style={styles.missionSettingsCard}>
                <Text style={styles.missionSettingsHeadline}>
                  {t("missionObjectHuntHeadline")}
                </Text>
                <Text style={styles.missionSettingsDescription}>
                  {t("missionObjectHuntDescription")}
                </Text>
                <Pressable
                  onPress={() => setIsObjectItemsOpen(true)}
                  style={({ pressed }) => [
                    styles.settingRowCard,
                    pressed && styles.rowCardPressed,
                  ]}
                >
                  <View>
                    <Text style={styles.settingRowTitle}>
                      {t("missionSettingsSelectItems")}
                    </Text>
                    <Text style={styles.settingRowSubtitle}>
                      {t("missionSettingsItemsCount", {
                        count: config.objectItemIds.length,
                      })}
                    </Text>
                  </View>
                  <ChevronRight size={22} color={ONBOARDING_THEME.textSoft} />
                </Pressable>
              </View>
            ) : null}

            {normalizedMissionId === "push-ups" ? (
              <View style={styles.missionSettingsCard}>
                <Text style={styles.missionSettingsHeadline}>
                  {t("missionPushUpsHeadline")}
                </Text>
                <Text style={styles.missionSettingsDescription}>
                  {t("missionPushUpsDescription")}
                </Text>
                <CounterControl
                  label={t("missionPushUpsCount")}
                  max={50}
                  min={1}
                  suffix={t("missionPushUpsSuffix")}
                  value={config.pushUpCount}
                  onChange={(pushUpCount) =>
                    onChangeConfig((current) => ({ ...current, pushUpCount }))
                  }
                />
              </View>
            ) : null}

            {normalizedMissionId === "math" ? (
              <View style={styles.missionSettingsCard}>
                <Text style={styles.missionSettingsHeadline}>
                  {t("missionMathHeadline")}
                </Text>
                <Text style={styles.missionSettingsDescription}>
                  {t("missionMathDescription")}
                </Text>
                <DifficultySlider
                  levels={DIFFICULTY_LEVELS}
                  maxLabelKey="missionMathDifficultyHell"
                  minLabelKey="missionMathDifficultyVeryEasy"
                  value={config.mathDifficulty}
                  onChange={(mathDifficulty) =>
                    onChangeConfig((current) => ({
                      ...current,
                      mathDifficulty,
                    }))
                  }
                />
                <CounterControl
                  label={t("missionMathProblemCount")}
                  max={50}
                  min={1}
                  suffix={t("missionMathProblemsSuffix")}
                  value={config.mathProblemCount}
                  onChange={(mathProblemCount) =>
                    onChangeConfig((current) => ({
                      ...current,
                      mathProblemCount,
                    }))
                  }
                />
              </View>
            ) : null}

            {normalizedMissionId === "wake-the-sun" ? (
              <View style={styles.missionSettingsCard}>
                <Text style={styles.missionSettingsHeadline}>
                  {t("missionWakeTheSunHeadline")}
                </Text>
                <Text style={styles.missionSettingsDescription}>
                  {t("missionWakeTheSunDescription")}
                </Text>
                <CounterControl
                  label={t("missionWakeTheSunObstacleCount")}
                  max={WAKE_THE_SUN_MAX_OBSTACLE_COUNT}
                  min={WAKE_THE_SUN_MIN_OBSTACLE_COUNT}
                  suffix={t("missionWakeTheSunObstaclesSuffix")}
                  value={config.wakeTheSunObstacleCount}
                  onChange={(wakeTheSunObstacleCount) =>
                    onChangeConfig((current) => ({
                      ...current,
                      wakeTheSunObstacleCount,
                    }))
                  }
                />
                <DifficultySlider
                  levels={WAKE_THE_SUN_DIFFICULTY_LEVELS}
                  maxLabelKey="missionWakeTheSunDifficultyExtreme"
                  minLabelKey="missionWakeTheSunDifficultyEasy"
                  value={config.wakeTheSunDifficulty}
                  onChange={(wakeTheSunDifficulty) =>
                    onChangeConfig((current) => ({
                      ...current,
                      wakeTheSunDifficulty,
                    }))
                  }
                />
              </View>
            ) : null}

            {normalizedMissionId === "stretch" ? (
              <View style={styles.missionSettingsCard}>
                <Text style={styles.missionSettingsHeadline}>
                  {t("missionStretchHeadline")}
                </Text>
                <Text style={styles.missionSettingsDescription}>
                  {t("missionStretchDescription")}
                </Text>
                <CounterControl
                  helperText={t("missionStretchDurationRange")}
                  label={t("missionStretchDuration")}
                  max={STRETCH_MAX_DURATION_MN}
                  min={STRETCH_MIN_DURATION_MN}
                  suffix={t("missionMinutesSuffix")}
                  value={config.stretchDurationMn}
                  onChange={(stretchDurationMn) =>
                    onChangeConfig((current) => ({
                      ...current,
                      stretchDurationMn,
                    }))
                  }
                />
                <Text style={styles.settingInfoText}>
                  {t("missionStretchAutomaticExercises")}
                </Text>
              </View>
            ) : null}

            {normalizedMissionId === "routine" ? (
              <RoutineBuilder
                missions={missions}
                steps={config.routineSteps}
                onDragStateChange={setIsRoutineDragging}
                onAdd={() => setRoutineScreen("picker")}
                onDelete={(stepId) =>
                  updateRoutineSteps((steps) => removeRoutineStep(steps, stepId))
                }
                onEdit={(step) => openRoutineMission(step.missionId, step)}
                onMove={moveRoutineStep}
              />
            ) : null}

            {["drink-water", "wash-face", "prepare-breakfast"].includes(
              normalizedMissionId
            ) ? (
              <View style={styles.missionSettingsCard}>
                <Text style={styles.missionSettingsHeadline}>
                  {getMissionSettingsHeadline(normalizedMissionId)}
                </Text>
                <Text style={styles.missionSettingsDescription}>
                  {getMissionSettingsDescription(normalizedMissionId)}
                </Text>
              </View>
            ) : null}

            {[
              "sky-photo",
              "make-bed",
              "bible",
              "affirmation",
            ].includes(normalizedMissionId) ? (
              <View style={styles.missionSettingsCard}>
                <Text style={styles.missionSettingsHeadline}>
                  {getMissionSettingsHeadline(normalizedMissionId)}
                </Text>
                <Text style={styles.missionSettingsDescription}>
                  {getMissionSettingsDescription(normalizedMissionId)}
                </Text>
              </View>
            ) : null}
          </ScrollView>

          <View
            style={[
              styles.actionBar,
              { paddingBottom: Math.max(insets.bottom + 10, 24) },
            ]}
          >
            <Pressable
              disabled={!isSaveEnabled}
              onPress={handleDone}
              style={({ pressed }) => [
                styles.saveButton,
                pressed && styles.saveButtonPressed,
                !isSaveEnabled && styles.saveButtonDisabled,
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
                <Text style={styles.saveButtonText}>
                  {t("missionSettingsDone")}
                </Text>
              </LinearGradient>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
      </View>
      {isObjectItemsOpen ? (
        <ObjectItemsSheet
          selectedIds={config.objectItemIds}
          onChangeSelectedIds={(objectItemIds) =>
            onChangeConfig((current) => ({ ...current, objectItemIds }))
          }
          onClose={() => setIsObjectItemsOpen(false)}
        />
      ) : null}
    </>
  );
}

function RoutineBuilder({
  missions,
  steps,
  onAdd,
  onDelete,
  onDragStateChange,
  onEdit,
  onMove,
}: {
  missions: MissionItem[];
  steps: RoutineStepConfig[];
  onAdd: () => void;
  onDelete: (stepId: string) => void;
  onDragStateChange: (isDragging: boolean) => void;
  onEdit: (step: RoutineStepConfig) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
}) {
  return (
    <View style={styles.missionSettingsCard}>
      <Text style={styles.missionSettingsHeadline}>
        {t("missionRoutineHeadline")}
      </Text>
      <Text style={styles.missionSettingsDescription}>
        {t("missionRoutineDescription")}
      </Text>

      {steps.length ? (
        <View style={styles.routineList}>
          {steps.map((step, index) => (
            <RoutineRow
              key={step.id}
              index={index}
              mission={getMissionByValue(step.missionId, missions)}
              step={step}
              total={steps.length}
              onDelete={() => onDelete(step.id)}
              onDragStateChange={onDragStateChange}
              onEdit={() => onEdit(step)}
              onMove={onMove}
            />
          ))}
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={onAdd}
        style={({ pressed }) => [
          styles.addMissionButton,
          pressed && styles.rowCardPressed,
        ]}
      >
        <Plus size={22} color={ONBOARDING_THEME.accentStrong} />
        <Text style={styles.addMissionButtonText}>
          {t("missionRoutineAddMission")}
        </Text>
      </Pressable>

      {!canSaveRoutine(steps) ? (
        <Text style={styles.routineMinimumHint}>
          {t("missionRoutineMinimumHint")}
        </Text>
      ) : null}
    </View>
  );
}

function RoutineRow({
  index,
  mission,
  step,
  total,
  onDelete,
  onDragStateChange,
  onEdit,
  onMove,
}: {
  index: number;
  mission?: MissionItem;
  step: RoutineStepConfig;
  total: number;
  onDelete: () => void;
  onDragStateChange: (isDragging: boolean) => void;
  onEdit: () => void;
  onMove: (fromIndex: number, toIndex: number) => void;
}) {
  const translateY = useRef(new Animated.Value(0)).current;
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: (_, gestureState) =>
          Math.abs(gestureState.dy) > Math.abs(gestureState.dx),
        onMoveShouldSetPanResponderCapture: (_, gestureState) =>
          Math.abs(gestureState.dy) > Math.abs(gestureState.dx),
        onPanResponderGrant: () => {
          onDragStateChange(true);
        },
        onPanResponderMove: (_, gestureState) => {
          translateY.setValue(gestureState.dy);
        },
        onPanResponderRelease: (_, gestureState) => {
          const targetIndex = Math.max(
            0,
            Math.min(total - 1, index + Math.round(gestureState.dy / 82))
          );
          translateY.setValue(0);
          onDragStateChange(false);

          if (targetIndex !== index) onMove(index, targetIndex);
        },
        onPanResponderTerminate: () => {
          translateY.setValue(0);
          onDragStateChange(false);
        },
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
      }),
    [index, onDragStateChange, onMove, total, translateY]
  );
  const subtitle = getRoutineStepSubtitle(step);

  return (
    <Animated.View style={{ transform: [{ translateY }], zIndex: 2 }}>
      <Swipeable
        overshootRight={false}
        renderRightActions={() => (
          <Pressable
            accessibilityLabel={t("missionRoutineDeleteMission")}
            accessibilityRole="button"
            onPress={onDelete}
            style={styles.routineDeleteAction}
          >
            <Trash2 size={22} color={ONBOARDING_THEME.surface} />
            <Text style={styles.routineDeleteText}>
              {t("missionRoutineDeleteMission")}
            </Text>
          </Pressable>
        )}
        rightThreshold={44}
      >
        <Pressable
          accessibilityRole="button"
          onPress={onEdit}
          style={({ pressed }) => [
            styles.routineRow,
            pressed && styles.rowCardPressed,
          ]}
        >
          <View style={styles.routineIconWrap}>
            {renderMissionIcon(mission, 44)}
          </View>
          <View style={styles.routineRowCopy}>
            <Text style={styles.routineRowTitle}>
              {mission?.title ?? t("alarmsChooseMission")}
            </Text>
            {subtitle ? (
              <Text style={styles.routineRowSubtitle}>{subtitle}</Text>
            ) : null}
          </View>
          <View
            accessibilityActions={[
              { name: "decrement", label: t("missionRoutineMoveEarlier") },
              { name: "increment", label: t("missionRoutineMoveLater") },
            ]}
            accessibilityLabel={t("missionRoutineDragMission", {
              mission: mission?.title ?? t("alarmsChooseMission"),
            })}
            accessibilityRole="adjustable"
            accessibilityValue={{ min: 1, max: total, now: index + 1 }}
            onAccessibilityAction={(event) => {
              if (event.nativeEvent.actionName === "decrement" && index > 0) {
                onMove(index, index - 1);
              }

              if (
                event.nativeEvent.actionName === "increment" &&
                index < total - 1
              ) {
                onMove(index, index + 1);
              }
            }}
            style={styles.routineDragHandle}
            {...panResponder.panHandlers}
          >
            <GripVertical size={24} color={ONBOARDING_THEME.textMuted} />
          </View>
        </Pressable>
      </Swipeable>
    </Animated.View>
  );
}

function RoutineMissionPicker({
  missions,
  selectedMissionIds,
  onBack,
  onSelect,
}: {
  missions: MissionItem[];
  selectedMissionIds: string[];
  onBack: () => void;
  onSelect: (missionId: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const selectedSteps = selectedMissionIds.map(createRoutineStep);
  const availableMissions = missions.filter((mission) => {
    return isMissionAvailableForRoutine(mission.id, selectedSteps);
  });

  return (
    <View style={styles.pickerLayer}>
      <View style={styles.missionSettingsSheet}>
        <SafeAreaView style={styles.sheetSafeArea}>
          <View style={styles.pickerHeader}>
            <Pressable
              accessibilityLabel={t("commonBack")}
              onPress={onBack}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}
            >
              <ArrowLeft size={24} color={ONBOARDING_THEME.textMuted} />
            </Pressable>
            <Text style={styles.title}>{t("missionRoutineChooseMission")}</Text>
            <View style={styles.headerSpacer} />
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.routinePickerGrid,
              { paddingBottom: Math.max(insets.bottom + 28, 48) },
            ]}
          >
            {availableMissions.map((mission) => (
              <Pressable
                key={mission.id}
                onPress={() => onSelect(mission.id)}
                style={({ pressed }) => [
                  styles.routinePickerCard,
                  pressed && styles.rowCardPressed,
                ]}
              >
                <View style={styles.routinePickerIcon}>
                  {renderMissionIcon(mission, 52)}
                </View>
                <View style={styles.routinePickerCopy}>
                  <Text style={styles.routinePickerTitle}>{mission.title}</Text>
                  <Text style={styles.routinePickerSubtitle}>
                    {mission.subtitle}
                  </Text>
                </View>
                <ChevronRight size={22} color={ONBOARDING_THEME.textSoft} />
              </Pressable>
            ))}
          </ScrollView>
        </SafeAreaView>
      </View>
    </View>
  );
}

function createNestedMissionConfig(
  settings: SingleMissionConfig
): MissionConfig {
  return {
    ...settings,
    objectItemIds: [...settings.objectItemIds],
    routineSteps: [],
  };
}

function toSingleMissionConfig(config: MissionConfig): SingleMissionConfig {
  return {
    mathDifficulty: config.mathDifficulty,
    mathProblemCount: config.mathProblemCount,
    objectItemIds: [...config.objectItemIds],
    pushUpCount: config.pushUpCount,
    stretchDurationMn: config.stretchDurationMn,
    wakeTheSunDifficulty: config.wakeTheSunDifficulty,
    wakeTheSunObstacleCount: config.wakeTheSunObstacleCount,
  };
}

function getRoutineStepSubtitle(step: RoutineStepConfig) {
  switch (normalizeMissionValue(step.missionId)) {
    case "object-hunt":
      return t("missionSettingsItemsCount", {
        count: step.settings.objectItemIds.length,
      });
    case "push-ups":
      return `${step.settings.pushUpCount} ${t("missionPushUpsSuffix")}`;
    case "math": {
      const difficultyIndex = Math.min(
        Math.max(Math.round(step.settings.mathDifficulty), 0),
        DIFFICULTY_LEVELS.length - 1
      );
      return `${t(DIFFICULTY_LEVELS[difficultyIndex].labelKey)} · ${
        step.settings.mathProblemCount
      } ${t("missionMathProblemsSuffix")}`;
    }
    case "wake-the-sun": {
      const difficultyIndex = Math.min(
        Math.max(Math.round(step.settings.wakeTheSunDifficulty), 0),
        WAKE_THE_SUN_DIFFICULTY_LEVELS.length - 1
      );
      return `${t(
        WAKE_THE_SUN_DIFFICULTY_LEVELS[difficultyIndex].labelKey
      )} · ${step.settings.wakeTheSunObstacleCount} ${t(
        "missionWakeTheSunObstaclesSuffix"
      )}`;
    }
    case "stretch":
      return `${step.settings.stretchDurationMn} ${t("missionMinutesSuffix")}`;
    default:
      return null;
  }
}

function getMissionByValue(value: string | undefined, missions: MissionItem[]) {
  if (!value) return undefined;

  const normalizedValue = normalizeMissionValue(value);
  return missions.find(
    (mission) => normalizeMissionValue(mission.id) === normalizedValue
  );
}

function renderMissionIcon(mission?: MissionItem, size = 24) {
  if (!mission) return null;

  if (typeof mission.icon === "function") {
    const Icon = mission.icon;
    return <Icon size={size} color={ONBOARDING_THEME.missionAccent} />;
  }

  return (
    <Image
      contentFit="contain"
      source={mission.icon}
      style={{ width: size, height: size }}
    />
  );
}

export function ObjectItemsSheet({
  selectedIds,
  onChangeSelectedIds,
  onClose,
}: {
  selectedIds: string[];
  onChangeSelectedIds: (ids: string[]) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const allSelected = selectedIds.length === HOUSEHOLD_ITEMS.length;

  const toggleItem = (itemId: string) => {
    if (selectedIds.includes(itemId)) {
      onChangeSelectedIds(selectedIds.filter((id) => id !== itemId));
      return;
    }

    onChangeSelectedIds([...selectedIds, itemId]);
  };

  return (
    <View style={styles.pickerLayer}>
      <View style={styles.itemSheet}>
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
            <Text style={styles.title}>{t("missionSettingsSelectItems")}</Text>
            <View style={styles.headerSpacer} />
          </View>

          <View style={styles.itemSheetSummary}>
            <Text style={styles.itemSheetCount}>
              {t("missionSettingsSelectedCount", {
                count: selectedIds.length,
              })}
            </Text>
            <Pressable
              onPress={() =>
                onChangeSelectedIds(
                  allSelected ? [] : HOUSEHOLD_ITEMS.map((item) => item.id)
                )
              }
            >
              <Text style={styles.itemSheetAction}>
                {allSelected
                  ? t("missionSettingsDeselectAll")
                  : t("missionSettingsSelectAll")}
              </Text>
            </Pressable>
          </View>
          <Text style={styles.itemSheetDescription}>
            {t("missionSettingsRandomItemHint")}
          </Text>
          <Text style={styles.itemSectionTitle}>
            {t("missionSettingsHouseholdItems")}
          </Text>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.itemGrid,
              { paddingBottom: Math.max(insets.bottom + 116, 136) },
            ]}
          >
            {HOUSEHOLD_ITEMS.map((item) => {
              const isSelected = selectedIds.includes(item.id);

              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggleItem(item.id)}
                  style={({ pressed }) => [
                    styles.itemCard,
                    isSelected && styles.itemCardSelected,
                    pressed && styles.rowCardPressed,
                  ]}
                >
                  <Text style={styles.itemEmoji}>{item.emoji}</Text>
                  <Text style={styles.itemLabel}>{t(item.labelKey)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View
            style={[
              styles.actionBar,
              { paddingBottom: Math.max(insets.bottom + 10, 24) },
            ]}
          >
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.saveButton,
                pressed && styles.saveButtonPressed,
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
                <Text style={styles.saveButtonText}>
                  {t("missionSettingsDone")}
                </Text>
              </LinearGradient>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </View>
  );
}

function MissionVideoPreview({ missionId }: { missionId: string }) {
  const insets = useSafeAreaInsets();
  const [isOpen, setIsOpen] = useState(false);
  const filename = MISSION_VIDEO_FILENAMES[missionId];

  if (!MISSION_VIDEO_BASE_URL || !filename) {
    return null;
  }
  const videoSource = { uri: `${MISSION_VIDEO_BASE_URL}/${filename}` };

  return (
    <>
      <Pressable
        accessibilityLabel={t("missionSettingsExample")}
        accessibilityRole="button"
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [
          styles.videoPreviewCard,
          pressed && styles.videoPreviewCardPressed,
        ]}
      >
        <View style={styles.videoFrame}>
          <Video
            isLooping
            isMuted
            pointerEvents="none"
            resizeMode={ResizeMode.CONTAIN}
            shouldPlay={!isOpen}
            source={videoSource}
            style={styles.videoPreview}
            useNativeControls={false}
          />
        </View>
        <View style={styles.videoOpenButton}>
          <Play
            size={22}
            color={ONBOARDING_THEME.accentStrong}
            fill={ONBOARDING_THEME.accentStrong}
          />
        </View>
      </Pressable>

      <Modal
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
        presentationStyle="fullScreen"
        visible={isOpen}
      >
        <View
          style={[
            styles.videoModal,
            {
              paddingTop: Math.max(insets.top + 12, 28),
              paddingBottom: Math.max(insets.bottom + 18, 24),
            },
          ]}
        >
          <View style={styles.videoModalHeader}>
            <Pressable
              accessibilityLabel={t("commonClose")}
              onPress={() => setIsOpen(false)}
              style={({ pressed }) => [
                styles.videoModalClose,
                pressed && styles.closeButtonPressed,
              ]}
            >
              <X size={26} color={ONBOARDING_THEME.text} />
            </Pressable>
          </View>
          <View style={styles.videoModalFrame}>
            <Video
              isLooping
              isMuted
              resizeMode={ResizeMode.CONTAIN}
              shouldPlay
              source={videoSource}
              style={styles.videoModalPlayer}
              useNativeControls={false}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

function CounterControl({
  helperText,
  label,
  max,
  min,
  suffix,
  value,
  onChange,
}: {
  helperText?: string;
  label: string;
  max: number;
  min: number;
  suffix: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <View style={styles.counterCard}>
      <Text style={styles.counterLabel}>{label}</Text>
      <View style={styles.counterControls}>
        <Pressable
          accessibilityLabel={t("missionSettingsDecrease", { setting: label })}
          accessibilityRole="button"
          disabled={value <= min}
          onPress={() => onChange(Math.max(min, value - 1))}
          style={[styles.counterButton, value <= min && styles.counterButtonDisabled]}
        >
          <Minus size={18} color={ONBOARDING_THEME.textMuted} />
        </Pressable>
        <View style={styles.counterValueWrap}>
          <Text style={styles.counterValue}>{value}</Text>
          <Text style={styles.counterSuffix}>{suffix}</Text>
        </View>
        <Pressable
          accessibilityLabel={t("missionSettingsIncrease", { setting: label })}
          accessibilityRole="button"
          disabled={value >= max}
          onPress={() => onChange(Math.min(max, value + 1))}
          style={[styles.counterButton, value >= max && styles.counterButtonDisabled]}
        >
          <Plus size={18} color={ONBOARDING_THEME.textMuted} />
        </Pressable>
      </View>
      {helperText ? (
        <Text style={styles.counterHelperText}>{helperText}</Text>
      ) : null}
    </View>
  );
}

function DifficultySlider({
  levels,
  maxLabelKey,
  minLabelKey,
  value,
  onChange,
}: {
  levels: readonly { labelKey: string; value: string }[];
  maxLabelKey: string;
  minLabelKey: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const maxValue = levels.length - 1;
  const safeValue = Math.min(Math.max(value, 0), maxValue);
  const progressWidth: DimensionValue = `${(safeValue / maxValue) * 100}%`;
  const trackRef = useRef<View>(null);
  const trackMetricsRef = useRef({ pageX: 0, width: 0 });
  const latestOnChangeRef = useRef(onChange);
  const lastEmittedValueRef = useRef(safeValue);
  latestOnChangeRef.current = onChange;
  lastEmittedValueRef.current = safeValue;

  const emitValueFromTrackX = useCallback(
    (locationX: number, trackWidth: number) => {
      const nextValue = getDiscreteSliderIndex(
        locationX,
        trackWidth,
        levels.length
      );

      if (nextValue === lastEmittedValueRef.current) return;

      lastEmittedValueRef.current = nextValue;
      latestOnChangeRef.current(nextValue);
    },
    [levels.length]
  );
  const measureTrack = useCallback(() => {
    trackRef.current?.measureInWindow((pageX, _pageY, width) => {
      trackMetricsRef.current = { pageX, width };
    });
  }, []);
  const updateFromLocationX = useCallback(
    (locationX: number) => {
      emitValueFromTrackX(
        locationX,
        trackMetricsRef.current.width
      );
    },
    [emitValueFromTrackX]
  );
  const updateFromPageX = useCallback(
    (pageX: number, fallbackLocationX: number) => {
      const trackMetrics = trackMetricsRef.current;

      if (trackMetrics.width > 0 && Number.isFinite(pageX)) {
        emitValueFromTrackX(
          pageX - trackMetrics.pageX,
          trackMetrics.width
        );
        return;
      }

      updateFromLocationX(fallbackLocationX);
    },
    [emitValueFromTrackX, updateFromLocationX]
  );
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponderCapture: () => true,
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: (_, gestureState) =>
          Math.abs(gestureState.dx) >= Math.abs(gestureState.dy),
        onMoveShouldSetPanResponder: (_, gestureState) =>
          Math.abs(gestureState.dx) >= Math.abs(gestureState.dy),
        onPanResponderGrant: (event) => {
          measureTrack();
          updateFromLocationX(event.nativeEvent.locationX);
        },
        onPanResponderMove: (event, gestureState) => {
          updateFromPageX(
            gestureState.moveX,
            event.nativeEvent.locationX
          );
        },
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
      }),
    [measureTrack, updateFromLocationX, updateFromPageX]
  );

  return (
    <View style={styles.difficultyCard}>
      <View style={styles.difficultyHeader}>
        <SlidersHorizontal size={18} color={ONBOARDING_THEME.iconMuted} />
        <Text style={styles.difficultyTitle}>
          {t(levels[safeValue].labelKey)}
        </Text>
      </View>
      <View
        ref={trackRef}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        accessibilityRole="adjustable"
        accessibilityValue={{
          min: 0,
          max: maxValue,
          now: safeValue,
          text: t(levels[safeValue].labelKey),
        }}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === "increment") {
            onChange(Math.min(maxValue, safeValue + 1));
            return;
          }

          if (event.nativeEvent.actionName === "decrement") {
            onChange(Math.max(0, safeValue - 1));
          }
        }}
        hitSlop={{ top: 16, right: 8, bottom: 16, left: 8 }}
        onLayout={(event) => {
          trackMetricsRef.current.width = event.nativeEvent.layout.width;
          measureTrack();
        }}
        style={styles.sliderTrack}
        {...panResponder.panHandlers}
      >
        <View
          pointerEvents="none"
          style={[styles.sliderProgress, { width: progressWidth }]}
        />
        <View
          pointerEvents="none"
          style={[styles.sliderKnob, { left: progressWidth }]}
        />
        {levels.map((level, index) => (
          <View
            key={level.labelKey}
            pointerEvents="none"
            style={[
              styles.sliderStop,
              {
                left: `${(index / maxValue) * 100}%` as DimensionValue,
              },
            ]}
          >
            <View
              style={[
                styles.sliderDot,
                index <= safeValue && styles.sliderDotActive,
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.sliderLabels}>
        <Text style={styles.sliderLabel}>{t(minLabelKey)}</Text>
        <Text style={styles.sliderLabel}>{t(maxLabelKey)}</Text>
      </View>
    </View>
  );
}

function getMissionSettingsTitle(mission?: MissionItem) {
  const normalizedMissionId = normalizeMissionValue(mission?.id ?? "");

  switch (normalizedMissionId) {
    case "routine":
      return t("missionRoutineTitle");
    case "drink-water":
      return t("missionDrinkWaterTitle");
    case "stretch":
      return t("missionStretchTitle");
    case "wash-face":
      return t("missionWashFaceTitle");
    case "prepare-breakfast":
      return t("missionPrepareBreakfastTitle");
  }

  if (normalizedMissionId === "object-hunt") {
    return t("missionObjectHuntTitle");
  }

  if (normalizedMissionId === "wake-the-sun") {
    return t("missionWakeTheSunRuntimeTitle");
  }

  return mission?.title ?? t("alarmsChooseMission");
}

function getMissionSettingsHeadline(missionId: string) {
  switch (missionId) {
    case "drink-water":
      return t("missionDrinkWaterHeadline");
    case "wash-face":
      return t("missionWashFaceHeadline");
    case "prepare-breakfast":
      return t("missionPrepareBreakfastHeadline");
    case "sky-photo":
      return t("missionSkyPhotoHeadline");
    case "make-bed":
      return t("missionMakeBedHeadline");
    case "bible":
      return t("missionBibleHeadline");
    case "affirmation":
      return t("missionAffirmationHeadline");
    case "wake-the-sun":
      return t("missionWakeTheSunHeadline");
    default:
      return t("alarmsChooseMission");
  }
}

function getMissionSettingsDescription(missionId: string) {
  switch (missionId) {
    case "drink-water":
      return t("missionDrinkWaterDescription");
    case "wash-face":
      return t("missionWashFaceDescription");
    case "prepare-breakfast":
      return t("missionPrepareBreakfastDescription");
    case "sky-photo":
      return t("missionSkyPhotoDescription");
    case "make-bed":
      return t("missionMakeBedDescription");
    case "bible":
      return t("missionBibleDescription");
    case "affirmation":
      return t("missionAffirmationDescription");
    case "wake-the-sun":
      return t("missionWakeTheSunDescription");
    default:
      return "";
  }
}

const styles = StyleSheet.create({
  pickerLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    elevation: 20,
    justifyContent: "flex-end",
    backgroundColor: ONBOARDING_THEME.appOverlaySoft,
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
  title: {
    color: ONBOARDING_THEME.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: -0.3,
  },
  headerSpacer: {
    width: 54,
    height: 54,
  },
  missionSettingsContent: {
    paddingHorizontal: 24,
    paddingTop: 8,
    gap: 16,
  },
  videoPreviewCard: {
    height: 308,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    shadowColor: ONBOARDING_THEME.appShadow,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 1,
    shadowRadius: 28,
    elevation: 4,
    overflow: "hidden",
  },
  videoPreviewCardPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.94,
  },
  videoFrame: {
    width: "100%",
    height: "100%",
    backgroundColor: ONBOARDING_THEME.text,
  },
  videoPreview: {
    width: "100%",
    height: "100%",
  },
  videoOpenButton: {
    position: "absolute",
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 5,
  },
  videoModal: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.text,
    paddingHorizontal: 18,
  },
  videoModalHeader: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginBottom: 10,
  },
  videoModalClose: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  videoModalFrame: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 32,
    backgroundColor: ONBOARDING_THEME.text,
    overflow: "hidden",
  },
  videoModalPlayer: {
    width: "100%",
    height: "100%",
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
  settingInfoText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
  },
  routineList: {
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
    backgroundColor: ONBOARDING_THEME.surface,
  },
  routineRow: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 12,
    backgroundColor: ONBOARDING_THEME.surface,
    borderBottomWidth: 1,
    borderBottomColor: ONBOARDING_THEME.appDivider,
  },
  routineIconWrap: {
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
  },
  routineRowCopy: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  routineRowTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "700",
  },
  routineRowSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "600",
    marginTop: 2,
  },
  routineDragHandle: {
    width: 52,
    minHeight: 72,
    alignItems: "center",
    justifyContent: "center",
  },
  routineDeleteAction: {
    width: 104,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: ONBOARDING_THEME.danger,
  },
  routineDeleteText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "700",
  },
  addMissionButton: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 20,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  addMissionButtonText: {
    color: ONBOARDING_THEME.accentStrong,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "800",
  },
  routineMinimumHint: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600",
    textAlign: "center",
  },
  routinePickerGrid: {
    paddingHorizontal: 24,
    paddingTop: 10,
    gap: 12,
  },
  routinePickerCard: {
    minHeight: 92,
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 24,
    backgroundColor: ONBOARDING_THEME.appCardStrong,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  routinePickerIcon: {
    width: 62,
    height: 62,
    alignItems: "center",
    justifyContent: "center",
  },
  routinePickerCopy: {
    flex: 1,
    paddingHorizontal: 12,
  },
  routinePickerTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
  },
  routinePickerSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "500",
    marginTop: 3,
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
  rowCardPressed: {
    transform: [{ scale: 0.99 }],
    opacity: 0.9,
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
  counterHelperText: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "500",
    marginTop: 10,
    textAlign: "center",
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
    opacity: 0.42,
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
});
