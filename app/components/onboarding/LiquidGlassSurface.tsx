import { BlurView } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { ReactNode } from "react";
import {
  Platform,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";

interface LiquidGlassSurfaceProps {
  children?: ReactNode;
  intensity?: "subtle" | "regular" | "prominent";
  interactive?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

const canUseNativeGlass = () => {
  if (Platform.OS !== "ios") return false;
  if (!isGlassEffectAPIAvailable()) return false;
  return isLiquidGlassAvailable();
};

export default function LiquidGlassSurface({
  children,
  intensity = "regular",
  interactive = false,
  style,
  contentStyle,
}: LiquidGlassSurfaceProps) {
  const nativeGlass = canUseNativeGlass();
  const tintColor =
    intensity === "prominent"
      ? ONBOARDING_THEME.glassTint
      : ONBOARDING_THEME.glassFill;

  if (nativeGlass) {
    return (
      <GlassView
        isInteractive={interactive}
        tintColor={tintColor}
        glassEffectStyle={intensity === "subtle" ? "clear" : "regular"}
        style={[styles.surface, style]}
      >
        <View style={[styles.content, contentStyle]}>{children}</View>
      </GlassView>
    );
  }

  return (
    <View style={[styles.surface, style]}>
      <BlurView
        intensity={intensity === "prominent" ? 36 : intensity === "regular" ? 24 : 14}
        tint="light"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[
          intensity === "prominent"
            ? "rgba(255,179,71,0.42)"
            : "rgba(255,255,255,0.76)",
          intensity === "prominent"
            ? "rgba(255,90,31,0.20)"
            : "rgba(255,247,237,0.54)",
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.content, contentStyle]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    overflow: "hidden",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 32,
    elevation: 5,
  },
  content: {
    flex: 1,
  },
});
