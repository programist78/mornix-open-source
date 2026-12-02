import * as Haptics from "expo-haptics";
import { Check } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import Text from "@/components/Text";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import { OnboardingOption } from "@/types/onboarding";
import LiquidGlassSurface from "./LiquidGlassSurface";

interface AlarmOptionCardProps {
  option: OnboardingOption;
  selected?: boolean;
  onPress: () => void;
}

export default function AlarmOptionCard({
  option,
  selected = false,
  onPress,
}: AlarmOptionCardProps) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.pressable,
        pressed && styles.pressed,
      ]}
    >
      <LiquidGlassSurface
        intensity={selected ? "prominent" : "subtle"}
        interactive
        style={[styles.card, selected && styles.selectedCard]}
        contentStyle={styles.cardContent}
      >
        <View style={styles.copy}>
          <Text style={styles.label}>{option.label}</Text>
          {option.description ? (
            <Text style={styles.description}>{option.description}</Text>
          ) : null}
        </View>
        <View style={[styles.check, selected && styles.checkSelected]}>
          {selected ? (
            <Check size={18} color={ONBOARDING_THEME.darkButtonText} />
          ) : null}
        </View>
      </LiquidGlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    width: "100%",
  },
  pressed: {
    transform: [{ scale: 0.985 }],
  },
  card: {
    minHeight: 62,
    borderRadius: 26,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.glassStroke,
  },
  selectedCard: {
    borderWidth: 2,
    borderColor: ONBOARDING_THEME.accentStrong,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
  copy: {
    flex: 1,
    gap: 4,
  },
  label: {
    color: ONBOARDING_THEME.text,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600",
  },
  description: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 20,
  },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: ONBOARDING_THEME.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ONBOARDING_THEME.surfaceMuted,
  },
  checkSelected: {
    backgroundColor: ONBOARDING_THEME.accentStrong,
    borderColor: ONBOARDING_THEME.accentStrong,
  },
});
