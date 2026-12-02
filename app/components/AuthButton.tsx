import { KeyRound } from "lucide-react-native";
import { ActivityIndicator, Pressable, StyleSheet } from "react-native";
import Text from "@/components/Text";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";

export default function AuthButton({
  label,
  loading,
  disabled,
  onPress,
}: {
  label: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const inactive = loading || disabled;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.authButton,
        pressed && !inactive && styles.authButtonPressed,
        inactive && styles.authButtonDisabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={ONBOARDING_THEME.text} />
      ) : (
        <>
          <KeyRound size={25} color={ONBOARDING_THEME.text} />
          <Text style={styles.authButtonText}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  authButton: {
    minHeight: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    borderColor: ONBOARDING_THEME.borderStrong,
    backgroundColor: ONBOARDING_THEME.glassFillStrong,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 2,
  },
  authButtonPressed: {
    opacity: 0.76,
    transform: [{ scale: 0.985 }],
  },
  authButtonDisabled: {
    opacity: 0.52,
  },
  authButtonText: {
    color: ONBOARDING_THEME.text,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "700",
  },
});
