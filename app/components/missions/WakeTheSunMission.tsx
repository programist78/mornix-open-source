import { BlurView } from "expo-blur";
import { Audio, type AVPlaybackSource } from "expo-av";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Check, ChevronRight, RotateCcw, Sparkles } from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image as RNImage,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/Text";
import { t } from "@/const/translations";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import type { Alarm } from "@/src/alarm/alarm.types";
import type {
  MissionSession,
  MissionSettings,
  WakeTheSunMissionDifficulty,
} from "@/src/missions/mission.types";
import {
  normalizeWakeTheSunDifficulty,
  normalizeWakeTheSunObstacleCount,
} from "@/src/missions/settings";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

type WakeTheSunPhase = "start" | "playing" | "retry" | "success";
type GameLayout = {
  width: number;
  height: number;
};
type ObstaclePair = {
  id: number;
  x: number;
  gapY: number;
  passed: boolean;
};
type FlightTrailPoint = {
  x: number;
  y: number;
};
type GameWorld = {
  playerY: number;
  playerRotationDeg: number;
  trailPoints: FlightTrailPoint[];
  obstacles: ObstaclePair[];
  progress: number;
};
type WakeTheSunSoundCue = "tap" | "pass";
type WakeTheSunGameDifficulty = {
  gapHeight: number;
  gapOffsetRatios: readonly number[];
  gravity: number;
  maxGapOffset: number;
  maxGapOffsetRatio: number;
  obstacleSpeed: number;
  spawnIntervalMs: number;
  tapImpulse: number;
};

const MAX_FAILED_ATTEMPTS = 5;
const CHARACTER_SIZE = 58;
const CHARACTER_VISUAL_SIZE = 70;
const HITBOX_VERTICAL_INSET_RATIO = 0.2;
const HITBOX_REAR_INSET_RATIO = 0.3;
const HITBOX_FRONT_INSET_RATIO = 0;
const HITBOX_CONTACT_FORGIVENESS_RATIO = 0.1;
const OBSTACLE_WIDTH = 104;
const GAP_HEIGHT = 240;
const GRAVITY = 500;
const TAP_IMPULSE = -255;
const OBSTACLE_SPEED = 116;
const SPAWN_INTERVAL_MS = 1780;
const SUCCESS_DELAY_MS = 5000;
const SOFT_GAP_OFFSET_RATIOS = [0, -0.04, 0.035, -0.025, 0.045, -0.015];
const EXTREME_GAP_OFFSET_RATIOS = [
  0.16,
  -0.18,
  0.12,
  -0.15,
  0.19,
  -0.1,
  0.07,
  -0.2,
] as const;
const CLOUD_IMAGE_ASPECT_RATIO = 795 / 847;
const CLOUD_TILE_HEIGHT = Math.round(OBSTACLE_WIDTH * CLOUD_IMAGE_ASPECT_RATIO);
const CLOUD_TILE_STEP = Math.round(CLOUD_TILE_HEIGHT * 0.56);
const FLIGHT_TRAIL_ATTACH_OFFSET_X = 22;
const FLIGHT_TRAIL_LENGTH = 190;
const FLIGHT_TRAIL_MAX_POINTS = 36;
const FLIGHT_TRAIL_STRIPES = [
  { key: "blue", yOffset: -12, color: ONBOARDING_THEME.wakeSunBirdTrailBlue },
  {
    key: "blueSoft",
    yOffset: -6,
    color: ONBOARDING_THEME.wakeSunBirdTrailBlueSoft,
  },
  { key: "cream", yOffset: 0, color: ONBOARDING_THEME.wakeSunBirdTrailCream },
  { key: "peach", yOffset: 6, color: ONBOARDING_THEME.wakeSunBirdTrailPeach },
  {
    key: "orange",
    yOffset: 12,
    color: ONBOARDING_THEME.wakeSunBirdTrailOrange,
  },
] as const;

const SUNNY_IMAGES = {
  idle: require("@/assets/images/idle.png"),
  flying: require("@/assets/images/flying.png"),
  success: require("@/assets/images/success.png"),
};
const BACKGROUND_IMAGES = {
  start: require("@/assets/images/background_start_2.png"),
  startScreen: require("@/assets/images/background_start_screen.png"),
};
const CLOUD_IMAGE = require("@/assets/images/cloud.png");

const WAKE_THE_SUN_SOUND_ASSETS: Record<
  WakeTheSunSoundCue,
  AVPlaybackSource | null
> = {
  tap: require("@/assets/sounds/Jump27.wav"),
  pass: require("@/assets/sounds/Pickup7.wav"),
};

const WAKE_THE_SUN_GAME_DIFFICULTY: Record<
  WakeTheSunMissionDifficulty,
  WakeTheSunGameDifficulty
> = {
  EASY: {
    gapHeight: GAP_HEIGHT,
    gapOffsetRatios: SOFT_GAP_OFFSET_RATIOS,
    gravity: GRAVITY,
    maxGapOffset: 52,
    maxGapOffsetRatio: 0.08,
    obstacleSpeed: OBSTACLE_SPEED,
    spawnIntervalMs: SPAWN_INTERVAL_MS,
    tapImpulse: TAP_IMPULSE,
  },
  MEDIUM: {
    gapHeight: 222,
    gapOffsetRatios: SOFT_GAP_OFFSET_RATIOS,
    gravity: 520,
    maxGapOffset: 68,
    maxGapOffsetRatio: 0.1,
    obstacleSpeed: 128,
    spawnIntervalMs: 1680,
    tapImpulse: -262,
  },
  HARD: {
    gapHeight: 202,
    gapOffsetRatios: SOFT_GAP_OFFSET_RATIOS,
    gravity: 540,
    maxGapOffset: 84,
    maxGapOffsetRatio: 0.12,
    obstacleSpeed: 140,
    spawnIntervalMs: 1580,
    tapImpulse: -268,
  },
  EXTREME: {
    gapHeight: 138,
    gapOffsetRatios: EXTREME_GAP_OFFSET_RATIOS,
    gravity: 640,
    maxGapOffset: 132,
    maxGapOffsetRatio: 0.18,
    obstacleSpeed: 184,
    spawnIntervalMs: 1660,
    tapImpulse: -292,
  },
};

export function WakeTheSunMission({
  alarm,
  completing,
  session,
  onComplete,
  onPersistSession,
}: {
  alarm: Alarm;
  completing: boolean;
  session: MissionSession;
  onComplete: () => Promise<void>;
  onPersistSession: (patch: Partial<MissionSession>) => Promise<MissionSession | null>;
}) {
  const insets = useSafeAreaInsets();
  const missionSettings = alarm.missionSettings as MissionSettings | null;
  const targetCount = normalizeWakeTheSunObstacleCount(
    missionSettings?.wakeTheSun?.obstacleCount
  );
  const difficulty = normalizeWakeTheSunDifficulty(
    missionSettings?.wakeTheSun?.difficulty
  );
  const difficultyConfig = WAKE_THE_SUN_GAME_DIFFICULTY[difficulty];
  const initialProgress = Math.min(
    targetCount,
    Math.max(0, Math.round(session.progress * targetCount))
  );
  const [phase, setPhase] = useState<WakeTheSunPhase>("start");
  const [layout, setLayout] = useState<GameLayout | null>(null);
  const [world, setWorld] = useState<GameWorld>({
    playerY: 0,
    playerRotationDeg: 0,
    trailPoints: [],
    obstacles: [],
    progress: initialProgress,
  });
  const [failedAttempts, setFailedAttempts] = useState(
    session.failedAttempts ?? 0
  );
  const shimmer = useRef(new Animated.Value(0)).current;
  const introReveal = useRef(new Animated.Value(0)).current;
  const introGlow = useRef(new Animated.Value(0)).current;
  const flightFlutter = useRef(new Animated.Value(0)).current;
  const flightTrailRef = useRef<FlightTrailPoint[]>([]);
  const playerYRef = useRef(0);
  const velocityRef = useRef(0);
  const obstaclesRef = useRef<ObstaclePair[]>([]);
  const progressRef = useRef(initialProgress);
  const failedAttemptsRef = useRef(session.failedAttempts ?? 0);
  const frameRef = useRef<number | null>(null);
  const lastFrameAtRef = useRef<number | null>(null);
  const lastSpawnAtRef = useRef(0);
  const nextObstacleIdRef = useRef(1);
  const isPlayingRef = useRef(false);
  const completeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const effectSoundsRef = useRef<Audio.Sound[]>([]);

  const playerX = useMemo(() => {
    return getPlayerXForLayout(layout);
  }, [layout]);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [shimmer]);

  useEffect(() => {
    const flutterAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(flightFlutter, {
          toValue: 1,
          duration: 260,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(flightFlutter, {
          toValue: 0,
          duration: 260,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );

    flutterAnimation.start();
    return () => flutterAnimation.stop();
  }, [flightFlutter]);

  useEffect(() => {
    Animated.timing(introReveal, {
      toValue: 1,
      duration: 760,
      easing: Easing.out(Easing.back(1.25)),
      useNativeDriver: true,
    }).start();

    const glowAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(introGlow, {
          toValue: 1,
          duration: 1450,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(introGlow, {
          toValue: 0,
          duration: 1450,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );

    glowAnimation.start();
    return () => glowAnimation.stop();
  }, [introGlow, introReveal]);

  useEffect(() => {
    return () => {
      stopLoop();
      if (completeTimeoutRef.current) clearTimeout(completeTimeoutRef.current);
      effectSoundsRef.current.forEach((sound) => {
        sound.unloadAsync().catch((error) => {
          console.warn("Failed to unload Wake the Sun effect sound", error);
        });
      });
      effectSoundsRef.current = [];
    };
  }, []);

  const playEffectSound = useCallback((cue: WakeTheSunSoundCue) => {
    const source = WAKE_THE_SUN_SOUND_ASSETS[cue];
    if (!source) return;

    Audio.Sound.createAsync(source, { shouldPlay: true })
      .then(({ sound }) => {
        effectSoundsRef.current = [...effectSoundsRef.current, sound];
        sound.setOnPlaybackStatusUpdate((status) => {
          if (!status.isLoaded || !status.didJustFinish) return;

          effectSoundsRef.current = effectSoundsRef.current.filter(
            (effectSound) => effectSound !== sound
          );
          sound.unloadAsync().catch((error) => {
            console.warn("Failed to unload Wake the Sun effect sound", error);
          });
        });
      })
      .catch((error) => {
        console.warn(`Failed to play Wake the Sun ${cue} sound`, error);
      });
  }, []);

  const resetWorld = useCallback(
    (nextProgress = 0) => {
      if (!layout) return;

      playerYRef.current = Math.round(layout.height * 0.5);
      velocityRef.current = 0;
      obstaclesRef.current = [];
      flightTrailRef.current = createInitialFlightTrail(
        playerX,
        playerYRef.current
      );
      progressRef.current = nextProgress;
      lastSpawnAtRef.current = 0;
      lastFrameAtRef.current = null;
      setWorld({
        playerY: playerYRef.current,
        playerRotationDeg: 0,
        trailPoints: flightTrailRef.current,
        obstacles: [],
        progress: nextProgress,
      });
    },
    [layout, playerX]
  );

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextLayout = {
        width: Math.round(event.nativeEvent.layout.width),
        height: Math.round(event.nativeEvent.layout.height),
      };

      setLayout((current) => {
        if (
          current?.width === nextLayout.width &&
          current?.height === nextLayout.height
        ) {
          return current;
        }

        const nextPlayerX = getPlayerXForLayout(nextLayout);
        playerYRef.current = Math.round(nextLayout.height * 0.5);
        flightTrailRef.current = createInitialFlightTrail(
          nextPlayerX,
          playerYRef.current
        );
        setWorld((currentWorld) => ({
          ...currentWorld,
          playerY: playerYRef.current,
          playerRotationDeg: 0,
          trailPoints: flightTrailRef.current,
        }));
        return nextLayout;
      });
    },
    []
  );

  const startMission = () => {
    if (!layout || completing) return;

    resetWorld(0);
    setPhase("playing");
    isPlayingRef.current = true;
    frameRef.current = requestAnimationFrame(stepGame);
  };

  const retryMission = () => {
    startMission();
  };

  const handleTap = useCallback(() => {
    if (phase !== "playing" || completing) return;

    velocityRef.current = difficultyConfig.tapImpulse;
    setWorld((current) => ({
      ...current,
      playerRotationDeg: getFlightRotationDeg(velocityRef.current),
    }));
    playEffectSound("tap");
  }, [completing, difficultyConfig.tapImpulse, phase, playEffectSound]);

  function stopLoop() {
    isPlayingRef.current = false;

    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }

  const completeSuccessScreen = useCallback(() => {
    if (completeTimeoutRef.current) {
      clearTimeout(completeTimeoutRef.current);
      completeTimeoutRef.current = null;
    }

    onComplete().catch((error) => {
      console.warn("Failed to complete Wake the Sun mission", error);
    });
  }, [onComplete]);

  const finishMission = useCallback(async () => {
    stopLoop();
    setPhase("success");
    await onPersistSession({ progress: 1 });

    completeTimeoutRef.current = setTimeout(() => {
      completeTimeoutRef.current = null;
      completeSuccessScreen();
    }, SUCCESS_DELAY_MS);
  }, [completeSuccessScreen, onPersistSession]);

  const failAttempt = useCallback(async () => {
    stopLoop();
    const nextFailedAttempts = failedAttemptsRef.current + 1;
    analytics.capture(ANALYTICS_EVENTS.missionAttemptFailed, {
      mission_type: "wake-the-sun",
      failure_reason: "obstacle_collision",
      difficulty,
      attempt_number: nextFailedAttempts,
    });
    failedAttemptsRef.current = nextFailedAttempts;
    setFailedAttempts(nextFailedAttempts);
    progressRef.current = 0;
    obstaclesRef.current = [];
    flightTrailRef.current = [];
    setWorld((current) => ({
      ...current,
      obstacles: [],
      playerRotationDeg: 0,
      trailPoints: [],
      progress: 0,
    }));

    await onPersistSession({
      failedAttempts: nextFailedAttempts,
      progress: 0,
    });

    if (nextFailedAttempts >= MAX_FAILED_ATTEMPTS) {
      await onComplete();
      return;
    }

    setPhase("retry");
  }, [difficulty, onComplete, onPersistSession]);

  function stepGame(timestamp: number) {
    if (!layout || !isPlayingRef.current) return;

    const lastFrameAt = lastFrameAtRef.current ?? timestamp;
    const deltaSeconds = Math.min(0.034, (timestamp - lastFrameAt) / 1000);
    lastFrameAtRef.current = timestamp;

    velocityRef.current += difficultyConfig.gravity * deltaSeconds;
    playerYRef.current += velocityRef.current * deltaSeconds;
    const nextTrailPoints = createNextFlightTrail(
      flightTrailRef.current,
      playerX,
      playerYRef.current,
      difficultyConfig.obstacleSpeed * deltaSeconds
    );
    flightTrailRef.current = nextTrailPoints;

    if (timestamp - lastSpawnAtRef.current > difficultyConfig.spawnIntervalMs) {
      lastSpawnAtRef.current = timestamp;
      obstaclesRef.current = [
        ...obstaclesRef.current,
        createObstaclePair(layout, nextObstacleIdRef.current++, difficultyConfig),
      ];
    }

    let didHit = isOutOfBounds(playerX, playerYRef.current, layout.height);
    let nextProgress = progressRef.current;
    let passedThisFrame = 0;
    const nextObstacles = obstaclesRef.current
      .map((obstacle) => {
        const nextObstacle = {
          ...obstacle,
          x: obstacle.x - difficultyConfig.obstacleSpeed * deltaSeconds,
        };

        if (!nextObstacle.passed && nextObstacle.x + OBSTACLE_WIDTH < playerX) {
          nextObstacle.passed = true;
          passedThisFrame += 1;
          nextProgress += 1;
        }

        if (
          doesCollideWithObstacle(
            playerX,
            playerYRef.current,
            nextObstacle,
            difficultyConfig.gapHeight
          )
        ) {
          didHit = true;
        }

        return nextObstacle;
      })
      .filter((obstacle) => obstacle.x + OBSTACLE_WIDTH > -24);

    obstaclesRef.current = nextObstacles;

    if (nextProgress !== progressRef.current) {
      progressRef.current = nextProgress;
      for (let index = 0; index < passedThisFrame; index += 1) {
        playEffectSound("pass");
      }
      onPersistSession({
        progress: Math.min(1, nextProgress / targetCount),
      }).catch((error) => {
        console.warn("Failed to persist Wake the Sun progress", error);
      });
    }

    setWorld({
      playerY: playerYRef.current,
      playerRotationDeg: getFlightRotationDeg(velocityRef.current),
      trailPoints: nextTrailPoints,
      obstacles: nextObstacles,
      progress: Math.min(nextProgress, targetCount),
    });

    if (didHit) {
      failAttempt().catch((error) => {
        console.warn("Failed to handle Wake the Sun retry", error);
      });
      return;
    }

    if (nextProgress >= targetCount) {
      finishMission().catch((error) => {
        console.warn("Failed to finish Wake the Sun mission", error);
      });
      return;
    }

    frameRef.current = requestAnimationFrame(stepGame);
  }

  const shimmerTranslateX = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [-80, 180],
  });
  const flightBob = flightFlutter.interpolate({
    inputRange: [0, 1],
    outputRange: [-1.5, 1.5],
  });
  const flightWingScale = flightFlutter.interpolate({
    inputRange: [0, 1],
    outputRange: [0.97, 1.04],
  });
  const currentImage =
    phase === "start"
      ? SUNNY_IMAGES.idle
      : phase === "success"
        ? SUNNY_IMAGES.success
        : SUNNY_IMAGES.flying;

  return (
    <View style={styles.screen}>
      <Pressable
        onLayout={handleLayout}
        onPress={handleTap}
        style={styles.scene}
      >
        {phase === "start" ? (
          <StartMissionScreen
            completing={completing}
            introGlow={introGlow}
            introReveal={introReveal}
            shimmerTranslateX={shimmerTranslateX}
            targetCount={targetCount}
            topInset={insets.top}
            onStart={startMission}
          />
        ) : phase === "success" ? (
          <SuccessMissionScreen
            completing={completing}
            introGlow={introGlow}
            introReveal={introReveal}
            topInset={insets.top}
            onComplete={completeSuccessScreen}
          />
        ) : (
          <>
            <SceneBackdrop />
            <MornixBrandIsland top={insets.top + 18} />
            {phase === "playing" ? (
              <View
                pointerEvents="none"
                style={[
                  styles.progressCounterWrap,
                  { bottom: Math.max(insets.bottom + 82, 98) },
                ]}
              >
                <BlurView
                  intensity={24}
                  tint="dark"
                  style={styles.progressCounterGlass}
                >
                  <Text style={styles.progressCounterText}>
                    {t("missionProgressCount", {
                      current: Math.min(world.progress, targetCount),
                      total: targetCount,
                    })}
                  </Text>
                </BlurView>
              </View>
            ) : null}

            {layout && phase === "playing"
              ? world.obstacles.map((obstacle) => (
                  <CloudObstacle
                    key={obstacle.id}
                    gapHeight={difficultyConfig.gapHeight}
                    obstacle={obstacle}
                    sceneHeight={layout.height}
                  />
                ))
              : null}

            {layout && phase === "playing" ? (
              <>
                <FlightEffects
                  flightFlutter={flightFlutter}
                  playerX={playerX}
                  playerY={world.playerY}
                  rotationDeg={world.playerRotationDeg}
                  trailPoints={world.trailPoints}
                />
                <Animated.Image
                  source={currentImage}
                  style={[
                    styles.sunny,
                    {
                      left: playerX - CHARACTER_VISUAL_SIZE / 2,
                      top: world.playerY - CHARACTER_VISUAL_SIZE / 2,
                      transform: [
                        { translateY: flightBob },
                        { rotate: `${world.playerRotationDeg}deg` },
                        { scaleY: flightWingScale },
                      ],
                    },
                  ]}
                  resizeMode="contain"
                />
              </>
            ) : null}

            {phase !== "playing" ? (
              <View style={styles.overlay}>
                <BlurView intensity={44} tint="light" style={styles.overlayCard}>
                  <View pointerEvents="none" style={styles.cardAtmosphere}>
                    <LinearGradient
                      colors={[
                        ONBOARDING_THEME.glassFillStrong,
                        ONBOARDING_THEME.accentSoftest,
                        ONBOARDING_THEME.surfaceMuted,
                      ]}
                      locations={[0, 0.54, 1]}
                      style={StyleSheet.absoluteFill}
                    />
                    <View style={styles.cardSunWash} />
                    <View style={styles.cardGlowSweep} />
                    <View style={styles.cardHorizonBack} />
                    <View style={styles.cardHorizonFront} />
                  </View>
                  {phase === "retry" ? (
                    <RetryCard
                      completing={completing}
                      failedAttempts={failedAttempts}
                      shimmerTranslateX={shimmerTranslateX}
                      onRetry={retryMission}
                    />
                  ) : null}
                </BlurView>
              </View>
            ) : null}
          </>
        )}
      </Pressable>
    </View>
  );
}

function FlightEffects({
  flightFlutter,
  playerX,
  playerY,
  rotationDeg,
  trailPoints,
}: {
  flightFlutter: Animated.Value;
  playerX: number;
  playerY: number;
  rotationDeg: number;
  trailPoints: FlightTrailPoint[];
}) {
  const trailOpacity = flightFlutter.interpolate({
    inputRange: [0, 1],
    outputRange: [0.78, 1],
  });
  const sparkScale = flightFlutter.interpolate({
    inputRange: [0, 1],
    outputRange: [0.82, 1.16],
  });
  const trailShift = flightFlutter.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -4],
  });
  const hasTrail = trailPoints.length > 1;

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.flightEffects, { opacity: trailOpacity }]}
    >
      {hasTrail ? (
        <Svg
          pointerEvents="none"
          width="100%"
          height="100%"
          style={StyleSheet.absoluteFillObject}
        >
          {FLIGHT_TRAIL_STRIPES.map((stripe) => (
            <Path
              key={stripe.key}
              d={createSmoothTrailPath(trailPoints, stripe.yOffset)}
              fill="none"
              stroke={stripe.color}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={7}
            />
          ))}
        </Svg>
      ) : null}
      <Animated.View
        style={[
          styles.flightRibbonConnector,
          {
            left: playerX - 42,
            top: playerY - 12,
            opacity: hasTrail ? 0.62 : 0,
            transform: [
              { translateX: trailShift },
              { rotate: `${rotationDeg}deg` },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.flightSpark,
          styles.flightSparkOne,
          {
            left: playerX - 88,
            top: playerY - 30,
            transform: [{ translateX: trailShift }, { scale: sparkScale }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.flightSpark,
          styles.flightSparkTwo,
          {
            left: playerX - 104,
            top: playerY + 20,
            transform: [{ translateX: trailShift }, { scale: sparkScale }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.flightSpark,
          styles.flightSparkThree,
          {
            left: playerX - 62,
            top: playerY - 2,
            transform: [{ translateX: trailShift }, { scale: sparkScale }],
          },
        ]}
      />
    </Animated.View>
  );
}

function SceneBackdrop() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <ExpoImage
        source={BACKGROUND_IMAGES.start}
        style={[StyleSheet.absoluteFill, styles.sceneBackgroundImage]}
        contentFit="cover"
      />
    </View>
  );
}

function MornixBrandIsland({
  tone = "light",
  top,
}: {
  tone?: "light" | "dark";
  top: number;
}) {
  const isDark = tone === "dark";

  return (
    <View pointerEvents="none" style={[styles.brandIslandWrap, { top }]}>
      <BlurView
        intensity={isDark ? 18 : 28}
        tint={isDark ? "light" : "dark"}
        style={[styles.brandIsland, isDark && styles.brandIslandDark]}
      >
        <View
          style={[
            styles.brandIslandHighlight,
            isDark && styles.brandIslandHighlightDark,
          ]}
        />
        <Text style={[styles.brandTitle, isDark && styles.brandTitleDark]}>
          {t("appName")}
        </Text>
      </BlurView>
    </View>
  );
}

function StartMissionScreen({
  completing,
  introGlow,
  introReveal,
  shimmerTranslateX,
  targetCount,
  topInset,
  onStart,
}: {
  completing: boolean;
  introGlow: Animated.Value;
  introReveal: Animated.Value;
  shimmerTranslateX: Animated.AnimatedInterpolation<string | number>;
  targetCount: number;
  topInset: number;
  onStart: () => void;
}) {
  const sunnyScale = introReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [0.82, 1],
  });
  const sunnyTranslateY = introReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [24, 0],
  });
  const glowScale = introGlow.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1.08],
  });
  const glowOpacity = introGlow.interpolate({
    inputRange: [0, 1],
    outputRange: [0.42, 0.72],
  });

  return (
    <View style={styles.startScreen}>
      <ExpoImage
        source={BACKGROUND_IMAGES.start}
        style={[StyleSheet.absoluteFill, styles.startBackgroundImage]}
        contentFit="cover"
      />
      <MornixBrandIsland top={topInset + 48} />
      <View style={[styles.startContent, { paddingTop: topInset + 166 }]}>
        <View style={styles.startSunnyStage}>
          <Animated.View
            style={[
              styles.startSunnyAura,
              {
                opacity: glowOpacity,
                transform: [{ scale: glowScale }],
              },
            ]}
          />
          <View style={styles.startSunnyRingOuter} />
          <View style={styles.startSunnyRingInner} />
          <Animated.View
            style={[
              styles.startSunnyImageWrap,
              {
                opacity: introReveal,
                transform: [
                  { translateY: sunnyTranslateY },
                  { scale: sunnyScale },
                ],
              },
            ]}
          >
            <RNImage
              source={SUNNY_IMAGES.flying}
              style={styles.startSunnyImage}
              resizeMode="contain"
            />
          </Animated.View>
        </View>
        <Text style={styles.startTitle}>{t("missionWakeTheSunRuntimeTitle")}</Text>
        <Text style={styles.startSubtitle}>
          {t("missionWakeTheSunStartHeroSubtitle", {
            count: targetCount,
          })}
        </Text>
        <Pressable
          disabled={completing}
          onPress={onStart}
          style={({ pressed }) => [
            styles.startButton,
            pressed && !completing && styles.ctaButtonPressed,
            completing && styles.ctaButtonDisabled,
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
            style={styles.startButtonGradient}
          >
            <Animated.View
              pointerEvents="none"
              style={[
                styles.ctaShimmer,
                {
                  transform: [
                    { translateX: shimmerTranslateX },
                    { rotate: "18deg" },
                  ],
                },
              ]}
            />
            <View style={styles.startButtonHighlight} />
            <Sparkles size={26} color={ONBOARDING_THEME.surface} />
            <Text style={styles.startButtonText}>
              {t("missionWakeTheSunStartButton")}
            </Text>
            <ChevronRight size={28} color={ONBOARDING_THEME.surface} />
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

function SuccessMissionScreen({
  completing,
  introGlow,
  introReveal,
  onComplete,
  topInset,
}: {
  completing: boolean;
  introGlow: Animated.Value;
  introReveal: Animated.Value;
  onComplete: () => void;
  topInset: number;
}) {
  const sunnyScale = introReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [0.82, 1],
  });
  const sunnyTranslateY = introReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [24, 0],
  });
  const glowScale = introGlow.interpolate({
    inputRange: [0, 1],
    outputRange: [0.94, 1.08],
  });
  const glowOpacity = introGlow.interpolate({
    inputRange: [0, 1],
    outputRange: [0.42, 0.72],
  });

  return (
    <View style={styles.startScreen}>
      <ExpoImage
        source={BACKGROUND_IMAGES.start}
        style={[StyleSheet.absoluteFill, styles.startBackgroundImage]}
        contentFit="cover"
      />
      <MornixBrandIsland top={topInset + 48} />
      <View style={[styles.startContent, { paddingTop: topInset + 166 }]}>
        <View style={styles.startSunnyStage}>
          <Animated.View
            style={[
              styles.startSunnyAura,
              {
                opacity: glowOpacity,
                transform: [{ scale: glowScale }],
              },
            ]}
          />
          <View style={styles.startSunnyRingOuter} />
          <View style={styles.startSunnyRingInner} />
          <Animated.View
            style={[
              styles.startSunnyImageWrap,
              {
                opacity: introReveal,
                transform: [
                  { translateY: sunnyTranslateY },
                  { scale: sunnyScale },
                ],
              },
            ]}
          >
            <RNImage
              source={SUNNY_IMAGES.flying}
              style={styles.startSunnyImage}
              resizeMode="contain"
            />
          </Animated.View>
        </View>
        <Text style={styles.successTitle}>{t("missionWakeTheSunSuccessTitle")}</Text>
        <Text style={styles.successSubtitle}>
          {t("missionWakeTheSunSuccessSubtitle")}
        </Text>
        <Pressable
          disabled={completing}
          onPress={onComplete}
          style={({ pressed }) => [
            styles.successDismissButton,
            pressed && !completing && styles.ctaButtonPressed,
            completing && styles.ctaButtonDisabled,
          ]}
        >
          <LinearGradient
            colors={[
              ONBOARDING_THEME.gradientStart,
              ONBOARDING_THEME.gradientMiddle,
              ONBOARDING_THEME.gradientEnd,
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.successDismissGradient}
          >
            <View style={styles.successDismissHighlight} />
            <Check size={20} color={ONBOARDING_THEME.surface} />
            <Text style={styles.successDismissText}>
              {t("missionWakeTheSunAlarmDismissed")}
            </Text>
          </LinearGradient>
        </Pressable>
        {completing ? (
          <ActivityIndicator
            color={ONBOARDING_THEME.text}
            style={styles.successLoader}
          />
        ) : null}
      </View>
    </View>
  );
}

function RetryCard({
  completing,
  failedAttempts,
  shimmerTranslateX,
  onRetry,
}: {
  completing: boolean;
  failedAttempts: number;
  shimmerTranslateX: Animated.AnimatedInterpolation<string | number>;
  onRetry: () => void;
}) {
  return (
    <>
      <View style={styles.resultHero}>
        <View style={styles.resultHeroGlow} />
        <RNImage
          source={SUNNY_IMAGES.flying}
          style={[styles.cardSunny, styles.cardSunnyArt]}
          resizeMode="contain"
        />
      </View>
      <View style={styles.cardCopy}>
        <Text style={styles.cardTitle}>{t("missionWakeTheSunRetryTitle")}</Text>
        <Text style={styles.cardSubtitle}>
          {t("missionWakeTheSunRetrySubtitle", {
            remaining: String(Math.max(0, MAX_FAILED_ATTEMPTS - failedAttempts)),
          })}
        </Text>
      </View>
      <GlassGradientButton
        disabled={completing}
        icon="retry"
        label={t("missionWakeTheSunRetryButton")}
        shimmerTranslateX={shimmerTranslateX}
        onPress={onRetry}
      />
    </>
  );
}

function GlassGradientButton({
  disabled,
  icon,
  label,
  shimmerTranslateX,
  onPress,
}: {
  disabled: boolean;
  icon: "check" | "retry";
  label: string;
  shimmerTranslateX: Animated.AnimatedInterpolation<string | number>;
  onPress: () => void;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.ctaButton,
        pressed && !disabled && styles.ctaButtonPressed,
        disabled && styles.ctaButtonDisabled,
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
        style={styles.ctaGradient}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ctaShimmer,
            {
              transform: [
                { translateX: shimmerTranslateX },
                { rotate: "18deg" },
              ],
            },
          ]}
        />
        <View style={styles.ctaHighlight} />
        {icon === "retry" ? (
          <RotateCcw size={20} color={ONBOARDING_THEME.surface} />
        ) : (
          <Check size={20} color={ONBOARDING_THEME.surface} />
        )}
        <Text style={styles.ctaText}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

function CloudObstacle({
  gapHeight,
  obstacle,
  sceneHeight,
}: {
  gapHeight: number;
  obstacle: ObstaclePair;
  sceneHeight: number;
}) {
  const gapTop = obstacle.gapY - gapHeight / 2;
  const gapBottom = obstacle.gapY + gapHeight / 2;
  const topHeight = Math.max(54, gapTop);
  const bottomHeight = Math.max(54, sceneHeight - gapBottom);

  return (
    <>
      <SleepyCloud
        height={topHeight}
        side="top"
        x={obstacle.x}
      />
      <SleepyCloud
        height={bottomHeight}
        side="bottom"
        x={obstacle.x}
        y={gapBottom}
      />
    </>
  );
}

function SleepyCloud({
  height,
  side,
  x,
  y = 0,
}: {
  height: number;
  side: "top" | "bottom";
  x: number;
  y?: number;
}) {
  const tileCount = Math.max(
    3,
    Math.ceil((height + CLOUD_TILE_HEIGHT) / CLOUD_TILE_STEP)
  );

  return (
    <View
      pointerEvents="none"
      style={[
        styles.cloudColumn,
        {
          height,
          left: x,
          top: y,
        },
      ]}
    >
      {Array.from({ length: tileCount }).map((_, index) => (
        <ExpoImage
          key={`${side}-${index}`}
          source={CLOUD_IMAGE}
          style={[
            styles.cloudTile,
            {
              top:
                side === "top"
                  ? height - CLOUD_TILE_HEIGHT - index * CLOUD_TILE_STEP
                  : index * CLOUD_TILE_STEP,
            },
            index % 2 === 1 && styles.cloudTileOffset,
          ]}
          contentFit="contain"
        />
      ))}
    </View>
  );
}

function createObstaclePair(
  layout: GameLayout,
  id: number,
  difficultyConfig: WakeTheSunGameDifficulty
): ObstaclePair {
  const safeTop = difficultyConfig.gapHeight / 2 + 64;
  const safeBottom = layout.height - difficultyConfig.gapHeight / 2 - 54;
  const centerY = layout.height * 0.52;
  const maxOffset = Math.min(
    layout.height * difficultyConfig.maxGapOffsetRatio,
    difficultyConfig.maxGapOffset
  );
  const offsetRatio =
    difficultyConfig.gapOffsetRatios[
      (id - 1) % difficultyConfig.gapOffsetRatios.length
    ];
  const offset = offsetRatio * layout.height;
  const gapY = clamp(
    centerY + clamp(offset, -maxOffset, maxOffset),
    safeTop,
    safeBottom
  );

  return {
    id,
    x: layout.width + OBSTACLE_WIDTH,
    gapY,
    passed: false,
  };
}

function getPlayerXForLayout(layout: GameLayout | null) {
  return layout ? Math.max(58, Math.round(layout.width * 0.24)) : 76;
}

function createInitialFlightTrail(
  playerX: number,
  playerY: number
): FlightTrailPoint[] {
  return [{ x: playerX - FLIGHT_TRAIL_ATTACH_OFFSET_X, y: playerY }];
}

function createNextFlightTrail(
  points: FlightTrailPoint[],
  playerX: number,
  playerY: number,
  scrollDistance: number
): FlightTrailPoint[] {
  const attachX = playerX - FLIGHT_TRAIL_ATTACH_OFFSET_X;
  const oldestX = attachX - FLIGHT_TRAIL_LENGTH;
  const shiftedPoints = points
    .map((point) => ({ x: point.x - scrollDistance, y: point.y }))
    .filter((point) => point.x >= oldestX);

  return [...shiftedPoints, { x: attachX, y: playerY }].slice(
    -FLIGHT_TRAIL_MAX_POINTS
  );
}

function createSmoothTrailPath(
  points: FlightTrailPoint[],
  yOffset: number
): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M ${points[0].x} ${points[0].y + yOffset}`;
  }

  let path = `M ${points[0].x} ${points[0].y + yOffset}`;

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const middleX = (previous.x + current.x) / 2;
    const middleY = (previous.y + current.y) / 2 + yOffset;

    path += ` Q ${previous.x} ${previous.y + yOffset} ${middleX} ${middleY}`;
  }

  const lastPoint = points[points.length - 1];
  return `${path} L ${lastPoint.x} ${lastPoint.y + yOffset}`;
}

function getCharacterHitbox(playerX: number, playerY: number) {
  const halfSize = CHARACTER_SIZE / 2;
  const contactForgiveness =
    CHARACTER_VISUAL_SIZE * HITBOX_CONTACT_FORGIVENESS_RATIO;

  return {
    left:
      playerX -
      halfSize +
      CHARACTER_SIZE * HITBOX_REAR_INSET_RATIO +
      contactForgiveness,
    right:
      playerX +
      halfSize -
      CHARACTER_SIZE * HITBOX_FRONT_INSET_RATIO -
      contactForgiveness,
    top:
      playerY -
      halfSize +
      CHARACTER_SIZE * HITBOX_VERTICAL_INSET_RATIO +
      contactForgiveness,
    bottom:
      playerY +
      halfSize -
      CHARACTER_SIZE * HITBOX_VERTICAL_INSET_RATIO -
      contactForgiveness,
  };
}

function isOutOfBounds(playerX: number, playerY: number, sceneHeight: number) {
  const hitbox = getCharacterHitbox(playerX, playerY);

  return hitbox.top < 0 || hitbox.bottom > sceneHeight;
}

function getFlightRotationDeg(velocity: number) {
  return clamp(velocity / 10, -28, 34);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function doesCollideWithObstacle(
  playerX: number,
  playerY: number,
  obstacle: ObstaclePair,
  gapHeight: number
) {
  const hitbox = getCharacterHitbox(playerX, playerY);
  const overlapsX =
    hitbox.right > obstacle.x && hitbox.left < obstacle.x + OBSTACLE_WIDTH;

  if (!overlapsX) return false;

  const gapTop = obstacle.gapY - gapHeight / 2;
  const gapBottom = obstacle.gapY + gapHeight / 2;

  return (
    hitbox.top < gapTop ||
    hitbox.bottom > gapBottom
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
  },
  startScreen: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
    backgroundColor: ONBOARDING_THEME.text,
  },
  startBackgroundImage: {
    width: "100%",
    height: "100%",
  },
  startContent: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 24,
    paddingBottom: 28,
  },
  startSunnyStage: {
    width: 320,
    height: 320,
    maxWidth: "100%",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  startSunnyAura: {
    position: "absolute",
    width: 256,
    height: 256,
    borderRadius: 128,
    backgroundColor: ONBOARDING_THEME.wakeSunStartGlow,
    shadowColor: ONBOARDING_THEME.gradientStart,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.56,
    shadowRadius: 38,
  },
  startSunnyRingOuter: {
    position: "absolute",
    width: 300,
    height: 300,
    borderRadius: 150,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.wakeSunStartGlassStroke,
  },
  startSunnyRingInner: {
    position: "absolute",
    width: 236,
    height: 236,
    borderRadius: 118,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.wakeSunStartGlassStroke,
    backgroundColor: ONBOARDING_THEME.wakeSunStartGlowSoft,
  },
  startSunnyImageWrap: {
    width: 294,
    height: 294,
    alignItems: "center",
    justifyContent: "center",
  },
  startSunnyImage: {
    width: 294,
    height: 294,
  },
  startTitle: {
    color: ONBOARDING_THEME.wakeSunStartText,
    fontSize: 48,
    lineHeight: 54,
    fontWeight: "800",
    textAlign: "center",
    textShadowColor: ONBOARDING_THEME.wakeSunStartShadow,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 18,
  },
  successTitle: {
    color: ONBOARDING_THEME.wakeSunStartText,
    fontSize: 48,
    lineHeight: 54,
    fontWeight: "800",
    textAlign: "center",
    textShadowColor: ONBOARDING_THEME.wakeSunStartShadow,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 18,
  },
  startSubtitle: {
    maxWidth: 330,
    marginTop: 12,
    color: ONBOARDING_THEME.wakeSunStartTextMuted,
    fontSize: 19,
    lineHeight: 26,
    fontWeight: "700",
    textAlign: "center",
  },
  successSubtitle: {
    maxWidth: 330,
    marginTop: 12,
    color: ONBOARDING_THEME.wakeSunStartTextMuted,
    fontSize: 19,
    lineHeight: 26,
    fontWeight: "700",
    textAlign: "center",
  },
  startGoalPill: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    marginTop: 18,
    paddingHorizontal: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.wakeSunStartGlassStroke,
    backgroundColor: ONBOARDING_THEME.wakeSunStartPillFill,
  },
  startGoalText: {
    color: ONBOARDING_THEME.wakeSunStartText,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "700",
  },
  successLoader: {
    marginTop: 20,
  },
  successDismissButton: {
    overflow: "hidden",
    width: "74%",
    maxWidth: 320,
    marginTop: 22,
    borderRadius: 30,
    shadowColor: ONBOARDING_THEME.wakeSunStartGlow,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 10,
  },
  successDismissGradient: {
    minHeight: 58,
    overflow: "hidden",
    borderRadius: 30,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 22,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.wakeSunCloudHighlight,
  },
  successDismissHighlight: {
    position: "absolute",
    top: 5,
    left: 18,
    right: 18,
    height: 18,
    borderRadius: 14,
    backgroundColor: ONBOARDING_THEME.wakeSunCloudHighlight,
  },
  successDismissText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "900",
    textAlign: "center",
  },
  startButton: {
    width: "78%",
    maxWidth: 340,
    marginTop: 28,
    borderRadius: 38,
    shadowColor: ONBOARDING_THEME.wakeSunStartGlow,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 10,
  },
  startButtonGradient: {
    minHeight: 70,
    overflow: "hidden",
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 18,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.wakeSunStartTextMuted,
  },
  startButtonHighlight: {
    position: "absolute",
    top: 5,
    left: 22,
    right: 22,
    height: 22,
    borderRadius: 18,
    backgroundColor: ONBOARDING_THEME.wakeSunCloudHighlight,
  },
  startButtonText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: "900",
    textAlign: "center",
  },
  brandIslandWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 12,
    alignItems: "center",
  },
  brandIsland: {
    overflow: "hidden",
    minWidth: 164,
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 29,
    paddingHorizontal: 28,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.wakeSunStartGlassStroke,
    backgroundColor: ONBOARDING_THEME.wakeSunStartGlassFill,
    shadowColor: ONBOARDING_THEME.wakeSunStartShadow,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 1,
    shadowRadius: 24,
    elevation: 8,
  },
  brandIslandDark: {
    borderColor: ONBOARDING_THEME.wakeSunFinalGlassStroke,
    backgroundColor: ONBOARDING_THEME.wakeSunFinalGlassFill,
    shadowColor: ONBOARDING_THEME.wakeSunFinalShadow,
  },
  brandIslandHighlight: {
    position: "absolute",
    top: 5,
    left: 18,
    right: 18,
    height: 16,
    borderRadius: 14,
    backgroundColor: ONBOARDING_THEME.wakeSunCloudHighlight,
  },
  brandIslandHighlightDark: {
    backgroundColor: ONBOARDING_THEME.surface,
  },
  brandTitle: {
    color: ONBOARDING_THEME.wakeSunStartText,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
    textAlign: "center",
  },
  brandTitleDark: {
    color: ONBOARDING_THEME.wakeSunFinalText,
  },
  progressCounterWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 8,
    alignItems: "center",
  },
  progressCounterGlass: {
    overflow: "hidden",
    minWidth: 72,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.wakeSunStartGlassStroke,
    backgroundColor: ONBOARDING_THEME.wakeSunStartGlassFill,
  },
  progressCounterText: {
    color: ONBOARDING_THEME.wakeSunStartText,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "900",
    textAlign: "center",
    textShadowColor: ONBOARDING_THEME.wakeSunStartShadow,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
  },
  scene: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: ONBOARDING_THEME.backgroundSoft,
  },
  sceneBackgroundImage: {
    width: "100%",
    height: "100%",
  },
  sunny: {
    position: "absolute",
    width: CHARACTER_VISUAL_SIZE,
    height: CHARACTER_VISUAL_SIZE,
    zIndex: 6,
  },
  flightEffects: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 4,
  },
  flightRibbonConnector: {
    position: "absolute",
    width: 28,
    height: 24,
    borderRadius: 14,
    backgroundColor: ONBOARDING_THEME.wakeSunBirdTrailBlueSoft,
  },
  flightSpark: {
    position: "absolute",
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.gradientStart,
  },
  flightSparkOne: {
    opacity: 0.72,
  },
  flightSparkTwo: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: ONBOARDING_THEME.surface,
    opacity: 0.7,
  },
  flightSparkThree: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: ONBOARDING_THEME.gradientMiddle,
    opacity: 0.78,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },
  overlayCard: {
    overflow: "hidden",
    width: "100%",
    maxWidth: 336,
    minHeight: 360,
    alignItems: "center",
    justifyContent: "center",
    gap: 17,
    borderRadius: 34,
    paddingHorizontal: 25,
    paddingTop: 28,
    paddingBottom: 25,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    backgroundColor: ONBOARDING_THEME.glassFill,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.22,
    shadowRadius: 34,
    elevation: 10,
  },
  cardAtmosphere: {
    ...StyleSheet.absoluteFillObject,
  },
  cardSunWash: {
    position: "absolute",
    top: 48,
    alignSelf: "center",
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: ONBOARDING_THEME.glow,
    opacity: 0.52,
  },
  cardGlowSweep: {
    position: "absolute",
    top: 14,
    right: 30,
    width: 70,
    height: 440,
    borderRadius: 44,
    backgroundColor: ONBOARDING_THEME.wakeSunRay,
    opacity: 0.2,
    transform: [{ rotate: "14deg" }],
  },
  cardHorizonBack: {
    position: "absolute",
    left: -72,
    right: -72,
    bottom: -132,
    height: 170,
    borderTopLeftRadius: 172,
    borderTopRightRadius: 172,
    backgroundColor: ONBOARDING_THEME.wakeSunHorizonBack,
  },
  cardHorizonFront: {
    position: "absolute",
    left: -104,
    right: -104,
    bottom: -152,
    height: 152,
    borderTopLeftRadius: 180,
    borderTopRightRadius: 180,
    backgroundColor: ONBOARDING_THEME.wakeSunHorizonFront,
  },
  cardSunny: {
    width: 126,
    height: 126,
  },
  cardSunnyArt: {
    transform: [{ translateX: -8 }, { translateY: -2 }],
  },
  resultHero: {
    width: 172,
    height: 146,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: -3,
  },
  resultHeroGlow: {
    position: "absolute",
    width: 154,
    height: 154,
    borderRadius: 77,
    backgroundColor: ONBOARDING_THEME.glow,
    opacity: 0.48,
  },
  cardCopy: {
    width: "100%",
    gap: 9,
    alignItems: "center",
  },
  cardTitle: {
    color: ONBOARDING_THEME.text,
    fontSize: 28,
    lineHeight: 32,
    fontWeight: "800",
    textAlign: "center",
  },
  cardSubtitle: {
    color: ONBOARDING_THEME.textMuted,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "700",
    textAlign: "center",
  },
  ctaButton: {
    width: "92%",
    alignSelf: "center",
    marginTop: 2,
    borderRadius: 22,
    shadowColor: ONBOARDING_THEME.shadow,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 8,
  },
  ctaButtonPressed: {
    transform: [{ scale: 0.98 }],
  },
  ctaButtonDisabled: {
    opacity: 0.58,
  },
  ctaGradient: {
    minHeight: 54,
    overflow: "hidden",
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
  },
  ctaShimmer: {
    position: "absolute",
    top: -28,
    bottom: -28,
    width: 46,
    opacity: 0.28,
    backgroundColor: ONBOARDING_THEME.surface,
  },
  ctaHighlight: {
    position: "absolute",
    top: 2,
    left: 8,
    right: 8,
    height: 20,
    borderRadius: 16,
    backgroundColor: ONBOARDING_THEME.wakeSunCloudHighlight,
  },
  ctaText: {
    color: ONBOARDING_THEME.surface,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "900",
  },
  cloudColumn: {
    position: "absolute",
    width: OBSTACLE_WIDTH,
    overflow: "visible",
  },
  cloudTile: {
    position: "absolute",
    left: -6,
    width: OBSTACLE_WIDTH + 12,
    height: CLOUD_TILE_HEIGHT,
  },
  cloudTileOffset: {
    left: -12,
  },
});
