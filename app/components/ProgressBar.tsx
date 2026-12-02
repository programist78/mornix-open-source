import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";

interface ProgressBarProps {
  progress: number;
  height?: number;
}

export default function ProgressBar({ progress, height = 4 }: ProgressBarProps) {
  const animatedWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(animatedWidth, {
      toValue: progress,
      useNativeDriver: false,
      tension: 50,
      friction: 7,
    }).start();
  }, [progress, animatedWidth]);

  const widthInterpolated = animatedWidth.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={[styles.container, { height }]}>
      <Animated.View
        style={[
          styles.progress,
          {
            width: widthInterpolated,
            height,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: ONBOARDING_THEME.progressTrack,
    borderRadius: 8,
    overflow: 'hidden',
  },
  progress: {
    backgroundColor: ONBOARDING_THEME.progressFill,
    borderRadius: 8,
  },
});
