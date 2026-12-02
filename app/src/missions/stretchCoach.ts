import type { StretchExerciseId, StretchSide } from "./stretch";

export type StretchCoachJoint =
  | "nose"
  | "neck"
  | "root"
  | "leftShoulder"
  | "rightShoulder"
  | "leftElbow"
  | "rightElbow"
  | "leftWrist"
  | "rightWrist"
  | "leftHip"
  | "rightHip"
  | "leftKnee"
  | "rightKnee"
  | "leftAnkle"
  | "rightAnkle";

export type StretchCoachPoint = { x: number; y: number };
export type StretchCoachTemplate = Record<
  StretchCoachJoint,
  StretchCoachPoint
>;

export const STRETCH_COACH_JOINTS: StretchCoachJoint[] = [
  "nose",
  "neck",
  "root",
  "leftShoulder",
  "rightShoulder",
  "leftElbow",
  "rightElbow",
  "leftWrist",
  "rightWrist",
  "leftHip",
  "rightHip",
  "leftKnee",
  "rightKnee",
  "leftAnkle",
  "rightAnkle",
];

export const STRETCH_COACH_CONNECTIONS: [
  StretchCoachJoint,
  StretchCoachJoint,
][] = [
  ["nose", "neck"],
  ["neck", "leftShoulder"],
  ["leftShoulder", "leftElbow"],
  ["leftElbow", "leftWrist"],
  ["neck", "rightShoulder"],
  ["rightShoulder", "rightElbow"],
  ["rightElbow", "rightWrist"],
  ["neck", "root"],
  ["root", "leftHip"],
  ["leftHip", "leftKnee"],
  ["leftKnee", "leftAnkle"],
  ["root", "rightHip"],
  ["rightHip", "rightKnee"],
  ["rightKnee", "rightAnkle"],
  ["leftShoulder", "rightShoulder"],
  ["leftHip", "rightHip"],
];

const NEUTRAL_TEMPLATE: StretchCoachTemplate = {
  nose: { x: 0.5, y: 0.92 },
  neck: { x: 0.5, y: 0.82 },
  root: { x: 0.5, y: 0.53 },
  leftShoulder: { x: 0.42, y: 0.78 },
  rightShoulder: { x: 0.58, y: 0.78 },
  leftElbow: { x: 0.4, y: 0.65 },
  rightElbow: { x: 0.6, y: 0.65 },
  leftWrist: { x: 0.39, y: 0.52 },
  rightWrist: { x: 0.61, y: 0.52 },
  leftHip: { x: 0.46, y: 0.5 },
  rightHip: { x: 0.54, y: 0.5 },
  leftKnee: { x: 0.45, y: 0.27 },
  rightKnee: { x: 0.55, y: 0.27 },
  leftAnkle: { x: 0.44, y: 0.06 },
  rightAnkle: { x: 0.56, y: 0.06 },
};

export function getStretchCoachTemplates(
  exerciseId: StretchExerciseId,
  side: StretchSide | null
) {
  const start = createNeutralTemplate();
  const target = createNeutralTemplate();

  applyStartPose(start, exerciseId);
  applyTargetPose(target, exerciseId);

  if (side === "left") {
    return {
      start: mirrorTemplate(start),
      target: mirrorTemplate(target),
    };
  }

  return { start, target };
}

export function interpolateStretchCoachTemplate(
  start: StretchCoachTemplate,
  target: StretchCoachTemplate,
  progress: number
) {
  const safeProgress = Math.min(1, Math.max(0, progress));

  return Object.fromEntries(
    STRETCH_COACH_JOINTS.map((joint) => [
      joint,
      {
        x: start[joint].x + (target[joint].x - start[joint].x) * safeProgress,
        y: start[joint].y + (target[joint].y - start[joint].y) * safeProgress,
      },
    ])
  ) as StretchCoachTemplate;
}

export function getStretchCoachFocusJoint(
  start: StretchCoachTemplate,
  target: StretchCoachTemplate
) {
  return STRETCH_COACH_JOINTS.reduce((focus, joint) => {
    const focusDistance = pointDistance(start[focus], target[focus]);
    const jointDistance = pointDistance(start[joint], target[joint]);
    return jointDistance > focusDistance ? joint : focus;
  }, STRETCH_COACH_JOINTS[0]);
}

function createNeutralTemplate(): StretchCoachTemplate {
  return Object.fromEntries(
    STRETCH_COACH_JOINTS.map((joint) => [
      joint,
      { ...NEUTRAL_TEMPLATE[joint] },
    ])
  ) as StretchCoachTemplate;
}

function applyTargetPose(
  points: StretchCoachTemplate,
  exerciseId: StretchExerciseId
) {
  switch (exerciseId) {
    case "standing-side-bend":
      assign(points, {
        nose: [0.34, 0.9],
        neck: [0.38, 0.81],
        leftShoulder: [0.32, 0.78],
        rightShoulder: [0.44, 0.76],
        leftElbow: [0.25, 0.88],
        rightElbow: [0.34, 0.91],
        leftWrist: [0.29, 0.98],
        rightWrist: [0.33, 0.98],
      });
      break;
    case "standing-forward-fold":
      assign(points, {
        nose: [0.48, 0.48],
        neck: [0.5, 0.56],
        leftShoulder: [0.44, 0.58],
        rightShoulder: [0.56, 0.58],
        leftElbow: [0.44, 0.39],
        rightElbow: [0.56, 0.39],
        leftWrist: [0.43, 0.2],
        rightWrist: [0.57, 0.2],
      });
      break;
    case "neck-side-stretch":
      assign(points, {
        nose: [0.42, 0.9],
        leftElbow: [0.29, 0.78],
        leftWrist: [0.39, 0.91],
      });
      break;
    case "cross-body-shoulder-stretch":
      assign(points, {
        rightElbow: [0.49, 0.72],
        rightWrist: [0.32, 0.74],
        leftElbow: [0.43, 0.67],
        leftWrist: [0.5, 0.72],
      });
      break;
    case "standing-quadriceps-stretch":
      assign(points, {
        rightKnee: [0.55, 0.28],
        rightAnkle: [0.67, 0.46],
        rightElbow: [0.62, 0.63],
        rightWrist: [0.67, 0.46],
        leftWrist: [0.38, 0.6],
      });
      break;
    case "standing-calf-stretch":
      assign(points, {
        root: [0.52, 0.48],
        leftHip: [0.47, 0.46],
        rightHip: [0.57, 0.45],
        leftKnee: [0.33, 0.25],
        leftAnkle: [0.18, 0.07],
        rightKnee: [0.67, 0.27],
        rightAnkle: [0.79, 0.07],
        leftWrist: [0.58, 0.38],
        rightWrist: [0.64, 0.34],
      });
      break;
    case "standing-torso-twist":
      assign(points, {
        leftElbow: [0.42, 0.72],
        rightElbow: [0.62, 0.72],
        leftWrist: [0.6, 0.72],
        rightWrist: [0.72, 0.72],
      });
      break;
    case "overhead-triceps-stretch":
      assign(points, {
        rightElbow: [0.52, 0.96],
        rightWrist: [0.51, 0.82],
        leftElbow: [0.42, 0.85],
        leftWrist: [0.52, 0.94],
      });
      break;
    case "low-lunge":
      assign(points, {
        root: [0.5, 0.44],
        leftHip: [0.45, 0.42],
        rightHip: [0.55, 0.42],
        leftKnee: [0.31, 0.09],
        leftAnkle: [0.17, 0.06],
        rightKnee: [0.66, 0.25],
        rightAnkle: [0.77, 0.06],
        leftWrist: [0.59, 0.37],
        rightWrist: [0.64, 0.37],
      });
      break;
    case "seated-butterfly-stretch":
      assign(points, {
        nose: [0.5, 0.8],
        neck: [0.5, 0.72],
        root: [0.5, 0.43],
        leftHip: [0.44, 0.4],
        rightHip: [0.56, 0.4],
        leftKnee: [0.27, 0.2],
        rightKnee: [0.73, 0.2],
        leftAnkle: [0.46, 0.1],
        rightAnkle: [0.54, 0.1],
        leftElbow: [0.42, 0.43],
        rightElbow: [0.58, 0.43],
        leftWrist: [0.47, 0.12],
        rightWrist: [0.53, 0.12],
      });
      break;
  }
}

function applyStartPose(
  points: StretchCoachTemplate,
  exerciseId: StretchExerciseId
) {
  switch (exerciseId) {
    case "standing-side-bend":
      assign(points, {
        leftElbow: [0.45, 0.91],
        rightElbow: [0.55, 0.91],
        leftWrist: [0.49, 0.99],
        rightWrist: [0.51, 0.99],
      });
      break;
    case "neck-side-stretch":
      assign(points, {
        leftElbow: [0.31, 0.78],
        leftWrist: [0.48, 0.91],
      });
      break;
    case "cross-body-shoulder-stretch":
      assign(points, {
        leftElbow: [0.34, 0.73],
        leftWrist: [0.24, 0.73],
        rightElbow: [0.66, 0.73],
        rightWrist: [0.76, 0.73],
      });
      break;
    case "standing-calf-stretch":
      assign(points, {
        leftAnkle: [0.34, 0.06],
        rightAnkle: [0.66, 0.06],
        leftWrist: [0.46, 0.48],
        rightWrist: [0.54, 0.48],
      });
      break;
    case "standing-torso-twist":
      assign(points, {
        leftElbow: [0.44, 0.72],
        rightElbow: [0.56, 0.72],
        leftWrist: [0.48, 0.72],
        rightWrist: [0.52, 0.72],
      });
      break;
    case "low-lunge":
      assign(points, {
        root: [0.5, 0.51],
        leftHip: [0.45, 0.48],
        rightHip: [0.55, 0.48],
        leftKnee: [0.35, 0.27],
        rightKnee: [0.65, 0.27],
        leftAnkle: [0.24, 0.06],
        rightAnkle: [0.76, 0.06],
        leftWrist: [0.45, 0.46],
        rightWrist: [0.55, 0.46],
      });
      break;
    case "seated-butterfly-stretch":
      assign(points, {
        nose: [0.5, 0.8],
        neck: [0.5, 0.72],
        root: [0.5, 0.43],
        leftShoulder: [0.42, 0.68],
        rightShoulder: [0.58, 0.68],
        leftElbow: [0.4, 0.52],
        rightElbow: [0.6, 0.52],
        leftWrist: [0.39, 0.37],
        rightWrist: [0.61, 0.37],
        leftHip: [0.44, 0.4],
        rightHip: [0.56, 0.4],
        leftKnee: [0.37, 0.23],
        rightKnee: [0.63, 0.23],
        leftAnkle: [0.32, 0.08],
        rightAnkle: [0.68, 0.08],
      });
      break;
  }
}

function assign(
  template: StretchCoachTemplate,
  points: Partial<Record<StretchCoachJoint, [number, number]>>
) {
  Object.entries(points).forEach(([joint, point]) => {
    if (!point) return;
    template[joint as StretchCoachJoint] = { x: point[0], y: point[1] };
  });
}

function mirrorTemplate(template: StretchCoachTemplate) {
  return Object.fromEntries(
    STRETCH_COACH_JOINTS.map((joint) => [
      joint,
      { x: 1 - template[joint].x, y: template[joint].y },
    ])
  ) as StretchCoachTemplate;
}

function pointDistance(first: StretchCoachPoint, second: StretchCoachPoint) {
  return Math.hypot(second.x - first.x, second.y - first.y);
}
