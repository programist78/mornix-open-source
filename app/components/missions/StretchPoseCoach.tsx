import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Ellipse, Path } from "react-native-svg";
import { ONBOARDING_THEME } from "@/constants/onboardingTheme";
import type {
  StretchCoachPoint,
  StretchCoachTemplate,
} from "@/src/missions/stretchCoach";
import {
  getStretchCoachTemplates,
  interpolateStretchCoachTemplate,
  STRETCH_COACH_CONNECTIONS,
} from "@/src/missions/stretchCoach";
import type {
  StretchExerciseId,
  StretchSide,
} from "@/src/missions/stretch";

const COACH_VIEWBOX_WIDTH = 100;
const COACH_VIEWBOX_HEIGHT = 160;
const COACH_TICK_MS = 34;

export function StretchPoseCoach({
  exerciseId,
  paused,
  side,
}: {
  exerciseId: StretchExerciseId;
  paused: boolean;
  side: StretchSide | null;
}) {
  const { height, width } = useWindowDimensions();
  const [elapsedMs, setElapsedMs] = useState(0);
  const templates = useMemo(
    () => getStretchCoachTemplates(exerciseId, side),
    [exerciseId, side]
  );

  useEffect(() => {
    setElapsedMs(0);
  }, [exerciseId, side]);

  useEffect(() => {
    if (paused) return;

    let lastTick = Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      const deltaMs = Math.min(80, Math.max(0, now - lastTick));
      lastTick = now;
      setElapsedMs((current) => current + deltaMs);
    }, COACH_TICK_MS);

    return () => clearInterval(interval);
  }, [paused]);

  const animation = getCoachAnimation(elapsedMs, width, height);
  const pose = interpolateStretchCoachTemplate(
    templates.start,
    templates.target,
    animation.poseProgress
  );
  const skeletonPath = buildSkeletonPath(pose);
  const body = buildBodyShape(pose);
  const bodyWidth = animation.isMini ? 6.2 : 5.4;
  const bodyUnderlayWidth = bodyWidth + 3;

  return (
    <View
      accessibilityElementsHidden
      pointerEvents="none"
      style={[
        styles.coach,
        {
          height: animation.rect.height,
          left: animation.rect.x,
          top: animation.rect.y,
          width: animation.rect.width,
        },
      ]}
    >
      {animation.isMini ? <View style={styles.miniGlass} /> : null}
      <Svg
        height="100%"
        preserveAspectRatio="none"
        viewBox={`0 0 ${COACH_VIEWBOX_WIDTH} ${COACH_VIEWBOX_HEIGHT}`}
        width="100%"
      >
        <Path
          d={body.limbs}
          fill="none"
          stroke={ONBOARDING_THEME.surface}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={bodyUnderlayWidth}
        />
        <Path
          d={body.limbs}
          fill="none"
          stroke={ONBOARDING_THEME.accentStrong}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={bodyWidth}
        />
        <Path
          d={body.torso}
          fill={ONBOARDING_THEME.surface}
          stroke={ONBOARDING_THEME.surface}
          strokeLinejoin="round"
          strokeWidth={3.2}
        />
        <Path
          d={body.torso}
          fill={ONBOARDING_THEME.accentStrong}
          stroke={ONBOARDING_THEME.accentStrong}
          strokeLinejoin="round"
          strokeWidth={1.2}
        />
        <Ellipse
          cx={body.head.x}
          cy={body.head.y}
          fill={ONBOARDING_THEME.surface}
          rx={body.head.rx + 1.6}
          ry={body.head.ry + 1.6}
        />
        <Ellipse
          cx={body.head.x}
          cy={body.head.y}
          fill={ONBOARDING_THEME.accentStrong}
          rx={body.head.rx}
          ry={body.head.ry}
        />
        <Path
          d={skeletonPath}
          fill="none"
          opacity={0.68}
          stroke={ONBOARDING_THEME.surface}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={animation.isMini ? 1.05 : 0.82}
        />
      </Svg>
    </View>
  );
}

function getCoachAnimation(elapsedMs: number, width: number, height: number) {
  const largeRect = {
    x: width * 0.16,
    y: height * 0.2,
    width: width * 0.68,
    height: height * 0.52,
  };
  const miniHeight = Math.min(190, height * 0.22);
  const miniBottom = Math.max(225, height * 0.27);
  const miniRect = {
    x: 4,
    y: height - miniBottom - miniHeight,
    width: Math.min(130, width * 0.32),
    height: miniHeight,
  };

  if (elapsedMs < 200) {
    return { isMini: false, poseProgress: 0, rect: largeRect };
  }

  if (elapsedMs < 1200) {
    return {
      isMini: false,
      poseProgress: smoothStep((elapsedMs - 200) / 1000),
      rect: largeRect,
    };
  }

  if (elapsedMs < 2000) {
    return { isMini: false, poseProgress: 1, rect: largeRect };
  }

  if (elapsedMs < 2450) {
    const shrinkProgress = smoothStep((elapsedMs - 2000) / 450);
    return {
      isMini: false,
      poseProgress: 1,
      rect: interpolateRect(largeRect, miniRect, shrinkProgress),
    };
  }

  return {
    isMini: true,
    poseProgress: coachLoopProgress(elapsedMs - 2450),
    rect: miniRect,
  };
}

function coachLoopProgress(elapsedMs: number) {
  const phase = (elapsedMs % 3200) / 3200;

  if (phase < 0.48) return 1;
  if (phase < 0.62) return 1 - smoothStep((phase - 0.48) / 0.14);
  if (phase < 0.72) return 0;
  if (phase < 0.94) return smoothStep((phase - 0.72) / 0.22);
  return 1;
}

function buildSkeletonPath(template: StretchCoachTemplate) {
  return STRETCH_COACH_CONNECTIONS.map(([startJoint, endJoint]) => {
    const start = coachPoint(template[startJoint]);
    const end = coachPoint(template[endJoint]);
    return `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
  }).join(" ");
}

function buildBodyShape(template: StretchCoachTemplate) {
  const limbConnections = [
    ["leftShoulder", "leftElbow"],
    ["leftElbow", "leftWrist"],
    ["rightShoulder", "rightElbow"],
    ["rightElbow", "rightWrist"],
    ["leftHip", "leftKnee"],
    ["leftKnee", "leftAnkle"],
    ["rightHip", "rightKnee"],
    ["rightKnee", "rightAnkle"],
    ["nose", "neck"],
  ] as const;
  const limbs = limbConnections
    .map(([startJoint, endJoint]) => {
      const start = coachPoint(template[startJoint]);
      const end = coachPoint(template[endJoint]);
      return `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
    })
    .join(" ");
  const leftShoulder = coachPoint(template.leftShoulder);
  const rightShoulder = coachPoint(template.rightShoulder);
  const rightHip = coachPoint(template.rightHip);
  const leftHip = coachPoint(template.leftHip);
  const nose = coachPoint(template.nose);
  const neck = coachPoint(template.neck);
  const shoulderWidth = Math.hypot(
    rightShoulder.x - leftShoulder.x,
    rightShoulder.y - leftShoulder.y
  );
  const headRadius = Math.min(6.2, Math.max(4.2, shoulderWidth * 0.34));
  const dx = nose.x - neck.x;
  const dy = nose.y - neck.y;
  const directionLength = Math.max(1, Math.hypot(dx, dy));

  return {
    limbs,
    torso: [
      `M ${leftShoulder.x} ${leftShoulder.y}`,
      `L ${rightShoulder.x} ${rightShoulder.y}`,
      `L ${rightHip.x} ${rightHip.y}`,
      `L ${leftHip.x} ${leftHip.y} Z`,
    ].join(" "),
    head: {
      x: nose.x + (dx / directionLength) * headRadius * 0.3,
      y: nose.y + (dy / directionLength) * headRadius * 0.3,
      rx: headRadius,
      ry: headRadius * 1.16,
    },
  };
}

function coachPoint(point: StretchCoachPoint) {
  return {
    x: point.x * COACH_VIEWBOX_WIDTH,
    y: (1 - point.y) * COACH_VIEWBOX_HEIGHT,
  };
}

function interpolateRect(
  start: { x: number; y: number; width: number; height: number },
  end: { x: number; y: number; width: number; height: number },
  progress: number
) {
  return {
    x: start.x + (end.x - start.x) * progress,
    y: start.y + (end.y - start.y) * progress,
    width: start.width + (end.width - start.width) * progress,
    height: start.height + (end.height - start.height) * progress,
  };
}

function smoothStep(value: number) {
  const safeValue = Math.min(1, Math.max(0, value));
  return safeValue * safeValue * (3 - 2 * safeValue);
}

const styles = StyleSheet.create({
  coach: {
    position: "absolute",
    zIndex: 3,
  },
  miniGlass: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    borderColor: ONBOARDING_THEME.glassStroke,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.42)",
    shadowColor: ONBOARDING_THEME.gradientStart,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
});
