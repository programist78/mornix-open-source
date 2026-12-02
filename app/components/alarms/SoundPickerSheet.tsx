import { Check, Music2, Volume2, X } from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  GestureResponderEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { AlarmSound } from "@/api/createAlarm";
import Text from "@/components/Text";
import { t } from "@/const/translations";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { playSound, stopCurrentSound } from "@/utils/playSound";

const SOUND_OPTIONS: AlarmSound[] = [
  "CLASSIC",
  "SOFT_MORNING",
  "HAPPY_WAKE",
  "GET_UP",
  "EMERGENCY_SIREN",
  "MISSION_START",
];

const SOUND_ASSETS: Record<AlarmSound, number> = {
  CLASSIC: require("@/assets/sounds/CLASSIC.mp3"),
  SOFT_MORNING: require("@/assets/sounds/SOFT_MORNING.mp3"),
  HAPPY_WAKE: require("@/assets/sounds/HAPPY_WAKE.mp3"),
  GET_UP: require("@/assets/sounds/GET_UP.mp3"),
  EMERGENCY_SIREN: require("@/assets/sounds/EMERGENCY_SIREN.mp3"),
  MISSION_START: require("@/assets/sounds/MISSION_START.mp3"),
};

type SoundPickerSheetProps = {
  selectedSound: AlarmSound;
  visible: boolean;
  isSaving?: boolean;
  presentation?: "modal" | "inline";
  onClose: () => void;
  onSelect: (sound: AlarmSound) => void;
};

export function SoundPickerSheet({
  selectedSound,
  visible,
  isSaving = false,
  presentation = "modal",
  onClose,
  onSelect,
}: SoundPickerSheetProps) {
  const insets = useSafeAreaInsets();
  const [previewingSound, setPreviewingSound] = useState<AlarmSound | null>(
    null,
  );

  useEffect(() => {
    if (visible) return;

    stopCurrentSound().catch((error) => {
      console.warn("Failed to stop sound preview", error);
    });
    setPreviewingSound(null);
  }, [visible]);

  useEffect(() => {
    return () => {
      stopCurrentSound().catch((error) => {
        console.warn("Failed to unload sound preview", error);
      });
    };
  }, []);

  const playSoundPreview = async (
    event: GestureResponderEvent,
    sound: AlarmSound,
  ) => {
    event.stopPropagation();

    try {
      if (previewingSound === sound) {
        await stopCurrentSound();
        setPreviewingSound(null);
        return;
      }

      await stopCurrentSound();
      setPreviewingSound(sound);
      await playSound(SOUND_ASSETS[sound], () => {
        setPreviewingSound(null);
      });
    } catch (error) {
      console.warn("Failed to play sound preview", error);
      setPreviewingSound(null);
    }
  };

  if (!visible && presentation === "inline") return null;

  const content = (
    <View
      style={[
        styles.overlay,
        presentation === "inline" && styles.inlineOverlay,
      ]}
    >
      <View style={styles.sheet}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.header}>
            <Pressable
              disabled={isSaving}
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}
            >
              <X size={22} color={ONBOARDING_THEME.iconMuted} />
            </Pressable>
            <Text style={styles.title}>{t("alarmsChooseSound")}</Text>
            <View style={styles.headerSpacer} />
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.list,
              { paddingBottom: Math.max(insets.bottom + 20, 40) },
            ]}
          >
            {SOUND_OPTIONS.map((sound) => {
              const isSelected = sound === selectedSound;

              return (
                <Pressable
                  key={sound}
                  disabled={isSaving}
                  onPress={() => onSelect(sound)}
                  style={({ pressed }) => [
                    styles.row,
                    isSelected && styles.rowSelected,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <View style={styles.icon}>
                    <Music2 size={20} color={ONBOARDING_THEME.iconMuted} />
                  </View>
                  <Text style={styles.label}>{getAlarmSoundLabel(sound)}</Text>
                  <Pressable
                    disabled={isSaving}
                    hitSlop={10}
                    onPress={(event) => playSoundPreview(event, sound)}
                    style={({ pressed }) => [
                      styles.previewButton,
                      previewingSound === sound && styles.previewButtonActive,
                      pressed && !isSaving && styles.previewButtonPressed,
                    ]}
                  >
                    <Volume2
                      size={18}
                      color={
                        previewingSound === sound
                          ? ONBOARDING_THEME.surface
                          : ONBOARDING_THEME.iconMuted
                      }
                    />
                  </Pressable>
                  {isSelected ? (
                    isSaving ? (
                      <ActivityIndicator
                        size="small"
                        color={ONBOARDING_THEME.accentStrong}
                      />
                    ) : (
                      <Check size={20} color={ONBOARDING_THEME.accentStrong} />
                    )
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </SafeAreaView>
      </View>
    </View>
  );

  if (presentation === "inline") return content;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {content}
    </Modal>
  );
}

export function getAlarmSoundLabel(sound: AlarmSound) {
  switch (sound) {
    case "CLASSIC":
      return t("homeSoundClassic");
    case "SOFT_MORNING":
      return t("homeSoundSoftMorning");
    case "HAPPY_WAKE":
      return t("homeSoundHappyWake");
    case "GET_UP":
      return t("homeSoundGetUp");
    case "EMERGENCY_SIREN":
      return t("homeSoundEmergencySiren");
    case "MISSION_START":
      return t("homeSoundMissionStart");
    default:
      return t("homeNotSet");
  }
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: ONBOARDING_THEME.appOverlaySoft,
  },
  inlineOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 40,
    elevation: 40,
  },
  sheet: {
    height: "66%",
    overflow: "hidden",
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    backgroundColor: ONBOARDING_THEME.background,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  safeArea: {
    flex: 1,
  },
  header: {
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
    fontSize: 23,
    lineHeight: 29,
    fontWeight: "700",
    textAlign: "center",
  },
  list: {
    paddingHorizontal: 24,
    paddingTop: 4,
    gap: 10,
  },
  row: {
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
  rowSelected: {
    borderColor: ONBOARDING_THEME.borderStrong,
    backgroundColor: ONBOARDING_THEME.accentSoftest,
  },
  rowPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.9,
  },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.soundAccentSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  label: {
    flex: 1,
    color: ONBOARDING_THEME.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "600",
  },
  previewButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.soundAccentSoft,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.appCardBorder,
  },
  previewButtonActive: {
    backgroundColor: ONBOARDING_THEME.accentStrong,
    borderColor: ONBOARDING_THEME.accentStrong,
  },
  previewButtonPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.88,
  },
});
