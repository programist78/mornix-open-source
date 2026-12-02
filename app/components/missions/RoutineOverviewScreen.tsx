import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Check } from "lucide-react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import Text from "@/components/Text";
import LiquidGlassSurface from "@/components/onboarding/LiquidGlassSurface";
import { t } from "@/const/translations";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";

export type RoutineOverviewItem = {
  icon: number;
  key: string;
  subtitle: string | null;
  title: string;
};

export function RoutineOverviewScreen({
  disabled,
  items,
  loading,
  onStart,
}: {
  disabled: boolean;
  items: RoutineOverviewItem[];
  loading: boolean;
  onStart: () => void;
}) {
  const { height } = useWindowDimensions();
  const compact = height < 760;
  const nodeSize = compact ? 78 : 92;
  const shortRoutine = items.length <= 2;
  const stepHeight = compact
    ? shortRoutine
      ? 120
      : 96
    : shortRoutine
      ? 148
      : items.length === 3
        ? 126
        : 127;
  const tailLength =
    items.length === 1
      ? compact
        ? 116
        : 150
      : items.length === 2
        ? compact
          ? 70
          : 86
        : items.length === 3
          ? 56
          : 34;
  const routeHeight =
    stepHeight / 2 +
    Math.max(0, items.length - 1) * stepHeight +
    nodeSize / 2 +
    tailLength +
    12;
  const [routeWidth, setRouteWidth] = useState(0);
  const routePulse = useRef(new Animated.Value(0.36)).current;
  const leftNodeCenter =
    routeWidth > 0 ? Math.max(nodeSize / 2, routeWidth * 0.24) : nodeSize / 2;
  const rightNodeCenter =
    routeWidth > 0
      ? Math.min(routeWidth - nodeSize / 2, routeWidth * 0.69)
      : nodeSize / 2;
  const leftNodePadding = Math.max(0, leftNodeCenter - nodeSize / 2);
  const rightNodePadding = Math.max(
    0,
    routeWidth - rightNodeCenter - nodeSize / 2
  );
  const geometry = useMemo(
    () =>
      buildRouteGeometry(
        routeWidth,
        items.length,
        stepHeight,
        nodeSize,
        tailLength,
        leftNodeCenter,
        rightNodeCenter
      ),
    [
      items.length,
      leftNodeCenter,
      nodeSize,
      rightNodeCenter,
      routeWidth,
      stepHeight,
      tailLength,
    ]
  );

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(routePulse, {
          toValue: 0.78,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(routePulse, {
          toValue: 0.36,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [routePulse]);

  const handleRouteLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    setRouteWidth((current) => (current === nextWidth ? current : nextWidth));
  };

  return (
    <View style={styles.screen}>
      <Image
        contentFit="cover"
        pointerEvents="none"
        source={require("@/assets/images/mission-default-background.png")}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safeArea}>
        <View style={[styles.header, compact && styles.headerCompact]}>
          <Image
            contentFit="cover"
            contentPosition="bottom right"
            source={require("@/assets/images/header-icon.png")}
            style={[styles.brandIcon, compact && styles.brandIconCompact]}
          />
          <Text style={[styles.brandText, compact && styles.brandTextCompact]}>
            {t("appName")}
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          style={styles.scroll}
        >
          <View style={[styles.titleBlock, compact && styles.titleBlockCompact]}>
            <Text style={styles.title}>{t("missionRoutineTitle")}</Text>
            <Text style={styles.missionCount}>
              {t("missionRoutineMissionCount", { count: items.length })}
            </Text>
          </View>

          {items.length ? (
            <View
              onLayout={handleRouteLayout}
              style={[styles.route, { height: routeHeight }]}
            >
              {geometry ? (
                <>
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.routeCanvas, { opacity: routePulse }]}
                  >
                    <Svg height={routeHeight} width={routeWidth}>
                      <Path
                        d={geometry.path}
                        fill="none"
                        stroke={ONBOARDING_THEME.glow}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={18}
                      />
                    </Svg>
                  </Animated.View>

                  <Svg
                    height={routeHeight}
                    pointerEvents="none"
                    style={styles.routeCanvas}
                    width={routeWidth}
                  >
                    <Defs>
                      <SvgLinearGradient
                        id="routineRouteGradient"
                        x1="0%"
                        x2="100%"
                        y1="0%"
                        y2="0%"
                      >
                        <Stop
                          offset="0%"
                          stopColor={ONBOARDING_THEME.gradientStart}
                        />
                        <Stop
                          offset="52%"
                          stopColor={ONBOARDING_THEME.gradientMiddle}
                        />
                        <Stop
                          offset="100%"
                          stopColor={ONBOARDING_THEME.gradientEnd}
                        />
                      </SvgLinearGradient>
                    </Defs>
                    <Path
                      d={geometry.path}
                      fill="none"
                      stroke="url(#routineRouteGradient)"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={7.5}
                    />
                    <Circle
                      cx={geometry.firstExit.x}
                      cy={geometry.firstExit.y}
                      fill={ONBOARDING_THEME.surface}
                      r={6}
                      stroke={ONBOARDING_THEME.gradientStart}
                      strokeWidth={2}
                    />
                    <Circle
                      cx={geometry.end.x}
                      cy={geometry.end.y}
                      fill={ONBOARDING_THEME.surface}
                      r={7}
                      stroke={ONBOARDING_THEME.gradientStart}
                      strokeWidth={3}
                    />
                  </Svg>
                </>
              ) : null}

              {items.map((item, index) => {
                const nodeOnLeft = index % 2 === 0;
                const availableCardWidth = Math.max(
                  151,
                  routeWidth -
                    nodeSize -
                    (nodeOnLeft ? leftNodePadding : rightNodePadding) -
                    12
                );
                const cardWidth = Math.min(
                  availableCardWidth,
                  Math.max(151, 79 + item.title.length * 7)
                );
                const accessibilityLabel = [
                  `${index + 1}. ${item.title}`,
                  item.subtitle,
                ]
                  .filter(Boolean)
                  .join(". ");

                return (
                  <View
                    accessible
                    accessibilityLabel={accessibilityLabel}
                    key={item.key}
                    style={[
                      styles.routeRow,
                      { height: stepHeight },
                      nodeOnLeft
                        ? { paddingLeft: leftNodePadding }
                        : { paddingRight: rightNodePadding },
                      !nodeOnLeft && styles.routeRowReverse,
                    ]}
                  >
                    <View
                      style={[
                        styles.nodeWrap,
                        { height: nodeSize, width: nodeSize },
                      ]}
                    >
                      <Image
                        accessibilityElementsHidden
                        contentFit="contain"
                        source={item.icon}
                        style={StyleSheet.absoluteFill}
                      />
                    </View>

                    <LiquidGlassSurface
                      intensity="regular"
                      style={[
                        styles.missionCard,
                        { width: cardWidth },
                        compact && styles.missionCardCompact,
                      ]}
                      contentStyle={styles.missionCardContent}
                    >
                      <View style={styles.stepBadge}>
                        <Text style={styles.stepBadgeText}>{index + 1}</Text>
                      </View>
                      <View style={styles.missionCopy}>
                        <Text
                          adjustsFontSizeToFit
                          minimumFontScale={0.78}
                          numberOfLines={1}
                          style={styles.missionTitle}
                        >
                          {item.title}
                        </Text>
                        {item.subtitle ? (
                          <Text numberOfLines={1} style={styles.missionSubtitle}>
                            {item.subtitle}
                          </Text>
                        ) : null}
                      </View>
                    </LiquidGlassSurface>
                  </View>
                );
              })}
            </View>
          ) : (
            <Text style={styles.emptyText}>{t("missionRoutineEmpty")}</Text>
          )}
        </ScrollView>

        <View style={[styles.footer, compact && styles.footerCompact]}>
          <RoutineStartButton
            disabled={disabled}
            label={t("missionRoutineStart")}
            loading={loading}
            onPress={onStart}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

function RoutineStartButton({
  disabled,
  label,
  loading,
  onPress,
}: {
  disabled: boolean;
  label: string;
  loading: boolean;
  onPress: () => void;
}) {
  const { width } = useWindowDimensions();
  const shimmerProgress = useRef(new Animated.Value(0)).current;
  const pressBloom = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerProgress, {
          toValue: 1,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(shimmerProgress, {
          toValue: 0,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [shimmerProgress]);

  const shimmerTranslateX = shimmerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-width, width],
  });
  const bloomOpacity = pressBloom.interpolate({
    inputRange: [0, 0.54, 1],
    outputRange: [0, 0.46, 0.28],
  });
  const bloomScale = pressBloom.interpolate({
    inputRange: [0, 1],
    outputRange: [0.58, 1.46],
  });

  const handlePressIn = () => {
    pressBloom.stopAnimation();
    pressBloom.setValue(0);
    Animated.timing(pressBloom, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.timing(pressBloom, {
      toValue: 0,
      duration: 520,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={({ pressed }) => [
        styles.startButton,
        pressed && !disabled && styles.startButtonPressed,
        disabled && styles.startButtonDisabled,
      ]}
    >
      <View pointerEvents="none" style={styles.startButtonGlow} />
      <LiquidGlassSurface
        intensity="prominent"
        interactive
        style={styles.startButtonGlass}
        contentStyle={styles.startButtonContent}
      >
        <LinearGradient
          colors={[
            ONBOARDING_THEME.gradientStart,
            ONBOARDING_THEME.gradientMiddle,
            ONBOARDING_THEME.gradientEnd,
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.startButtonBloom,
            {
              opacity: bloomOpacity,
              transform: [{ scaleX: bloomScale }, { scaleY: bloomScale }],
            },
          ]}
        >
          <LinearGradient
            colors={[
              ONBOARDING_THEME.glassStroke,
              ONBOARDING_THEME.gradientStart,
              ONBOARDING_THEME.gradientEnd,
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.startButtonShimmer,
            {
              transform: [
                { translateX: shimmerTranslateX },
                { rotate: "12deg" },
              ],
            },
          ]}
        >
          <LinearGradient
            colors={[
              ONBOARDING_THEME.glassFill,
              ONBOARDING_THEME.glassStroke,
              ONBOARDING_THEME.glassFill,
            ]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <View pointerEvents="none" style={styles.startButtonHighlight} />
        {loading ? null : (
          <Check
            color={ONBOARDING_THEME.surface}
            size={27}
            strokeWidth={2.6}
          />
        )}
        <Text style={styles.startButtonText}>{label}</Text>
      </LiquidGlassSurface>
    </Pressable>
  );
}

function buildRouteGeometry(
  width: number,
  count: number,
  stepHeight: number,
  nodeSize: number,
  tailLength: number,
  leftNodeCenter: number,
  rightNodeCenter: number
) {
  if (width <= 0 || count <= 0) return null;

  const centerY = stepHeight / 2;
  const centerX = (index: number) =>
    index % 2 === 0 ? leftNodeCenter : rightNodeCenter;
  const firstExit = {
    x: centerX(0),
    y: centerY + nodeSize / 2 - 5,
  };
  let path = `M ${firstExit.x} ${firstExit.y}`;
  let previous = firstExit;

  for (let index = 1; index < count; index += 1) {
    const next = {
      x: centerX(index),
      y: centerY + index * stepHeight,
    };
    const verticalDistance = next.y - previous.y;
    path += ` C ${previous.x} ${previous.y + verticalDistance * 0.54}, ${next.x} ${next.y - verticalDistance * 0.54}, ${next.x} ${next.y}`;
    previous = next;
  }

  const lastOnLeft = (count - 1) % 2 === 0;
  const end = {
    x: previous.x + (lastOnLeft ? nodeSize * 0.44 : -nodeSize * 0.44),
    y:
      centerY +
      (count - 1) * stepHeight +
      nodeSize / 2 +
      tailLength,
  };
  path += ` C ${previous.x} ${previous.y + tailLength * 0.5}, ${end.x} ${end.y - tailLength * 0.34}, ${end.x} ${end.y}`;

  return { end, firstExit, path };
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.background,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 24,
    paddingTop: 5,
  },
  headerCompact: {
    minHeight: 58,
  },
  brandIcon: {
    width: 54,
    height: 54,
    borderRadius: 17,
  },
  brandIconCompact: {
    width: 48,
    height: 48,
    borderRadius: 15,
  },
  brandText: {
    color: ONBOARDING_THEME.text,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: "900",
  },
  brandTextCompact: {
    fontSize: 27,
    lineHeight: 34,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingBottom: 8,
  },
  titleBlock: {
    gap: 4,
    paddingTop: 18,
    paddingBottom: 0,
  },
  titleBlockCompact: {
    paddingTop: 10,
    paddingBottom: 4,
  },
  title: {
    color: ONBOARDING_THEME.text,
    fontSize: 33,
    lineHeight: 40,
    fontWeight: "800",
  },
  missionCount: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
  },
  route: {
    position: "relative",
    width: "100%",
  },
  routeCanvas: {
    ...StyleSheet.absoluteFillObject,
  },
  routeRow: {
    zIndex: 2,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  routeRowReverse: {
    flexDirection: "row-reverse",
  },
  nodeWrap: {
    zIndex: 3,
    flexShrink: 0,
    shadowColor: ONBOARDING_THEME.gradientStart,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.34,
    shadowRadius: 18,
  },
  missionCard: {
    minWidth: 0,
    height: 46,
    flexShrink: 1,
    borderRadius: 12,
    backgroundColor: ONBOARDING_THEME.appCard,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
  },
  missionCardCompact: {
    height: 44,
    borderRadius: 11,
  },
  missionCardContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
  },
  stepBadge: {
    width: 26,
    height: 26,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: ONBOARDING_THEME.gradientMiddle,
  },
  stepBadgeText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 16,
    lineHeight: 19,
    fontWeight: "900",
  },
  missionCopy: {
    minWidth: 0,
    flex: 1,
    gap: 1,
  },
  missionTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "900",
  },
  missionSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "700",
  },
  emptyText: {
    flexGrow: 1,
    paddingTop: 36,
    color: ONBOARDING_THEME.textMuted,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "700",
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 22,
  },
  footerCompact: {
    paddingTop: 6,
    paddingBottom: 4,
  },
  startButton: {
    height: 64,
    borderRadius: 32,
    shadowColor: ONBOARDING_THEME.gradientStart,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
  },
  startButtonPressed: {
    transform: [{ scale: 0.985 }],
  },
  startButtonDisabled: {
    opacity: 0.52,
  },
  startButtonGlow: {
    position: "absolute",
    top: 10,
    right: 14,
    bottom: -8,
    left: 14,
    borderRadius: 28,
    backgroundColor: ONBOARDING_THEME.glow,
  },
  startButtonGlass: {
    height: 64,
    borderRadius: 32,
  },
  startButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  startButtonBloom: {
    position: "absolute",
    top: -18,
    left: "18%",
    width: "64%",
    height: 102,
    borderRadius: 52,
  },
  startButtonShimmer: {
    position: "absolute",
    top: -36,
    left: -72,
    width: 66,
    height: 138,
    opacity: 0.06,
  },
  startButtonHighlight: {
    position: "absolute",
    top: 1,
    right: 22,
    left: 22,
    height: 1,
    backgroundColor: ONBOARDING_THEME.glassStroke,
  },
  startButtonText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 21,
    lineHeight: 27,
    fontWeight: "900",
  },
});
