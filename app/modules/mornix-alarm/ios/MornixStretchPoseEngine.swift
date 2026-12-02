import CoreGraphics
import Foundation
import Vision

enum MornixStretchJoint: CaseIterable, Hashable {
  case nose
  case neck
  case root
  case leftShoulder
  case rightShoulder
  case leftElbow
  case rightElbow
  case leftWrist
  case rightWrist
  case leftHip
  case rightHip
  case leftKnee
  case rightKnee
  case leftAnkle
  case rightAnkle

  var visionName: VNHumanBodyPoseObservation.JointName {
    switch self {
    case .nose: return .nose
    case .neck: return .neck
    case .root: return .root
    case .leftShoulder: return .leftShoulder
    case .rightShoulder: return .rightShoulder
    case .leftElbow: return .leftElbow
    case .rightElbow: return .rightElbow
    case .leftWrist: return .leftWrist
    case .rightWrist: return .rightWrist
    case .leftHip: return .leftHip
    case .rightHip: return .rightHip
    case .leftKnee: return .leftKnee
    case .rightKnee: return .rightKnee
    case .leftAnkle: return .leftAnkle
    case .rightAnkle: return .rightAnkle
    }
  }
}

struct MornixStretchBodyPoint {
  let location: CGPoint
  let confidence: Float
}

struct MornixStretchPoseSnapshot {
  let points: [MornixStretchJoint: MornixStretchBodyPoint]
  let shoulderDepthDelta: CGFloat?

  func point(_ joint: MornixStretchJoint) -> CGPoint? {
    guard
      let point = points[joint],
      point.confidence >= 0.32,
      point.location.x.isFinite,
      point.location.y.isFinite
    else {
      return nil
    }

    return point.location
  }
}

enum MornixStretchCorrection: String {
  case steady
  case stepBack
  case raiseArms
  case bendDeeper
  case keepLegsStraight
  case lowerTorso
  case tiltHead
  case bringArmAcross
  case bendKnee
  case widenStance
  case rotateTorso
  case reachElbowUp
  case lowerHips
  case bringFeetTogether
}

struct MornixStretchPoseEvaluation {
  let score: CGFloat
  let correction: MornixStretchCorrection
  let hasRequiredJoints: Bool
}

enum MornixStretchPoseEngine {
  static let skeletonConnections: [(MornixStretchJoint, MornixStretchJoint)] = [
    (.nose, .neck),
    (.neck, .leftShoulder),
    (.leftShoulder, .leftElbow),
    (.leftElbow, .leftWrist),
    (.neck, .rightShoulder),
    (.rightShoulder, .rightElbow),
    (.rightElbow, .rightWrist),
    (.neck, .root),
    (.root, .leftHip),
    (.leftHip, .leftKnee),
    (.leftKnee, .leftAnkle),
    (.root, .rightHip),
    (.rightHip, .rightKnee),
    (.rightKnee, .rightAnkle),
    (.leftShoulder, .rightShoulder),
    (.leftHip, .rightHip),
  ]

  static func evaluate(
    exerciseId: String,
    side: String,
    snapshot: MornixStretchPoseSnapshot
  ) -> MornixStretchPoseEvaluation {
    let required = requiredJoints(exerciseId: exerciseId, side: side)

    guard required.allSatisfy({ snapshot.point($0) != nil }) else {
      return MornixStretchPoseEvaluation(
        score: 0,
        correction: .stepBack,
        hasRequiredJoints: false
      )
    }

    let evaluation: MornixStretchPoseEvaluation

    switch exerciseId {
    case "standing-side-bend":
      evaluation = evaluateSideBend(snapshot)
    case "standing-forward-fold":
      evaluation = evaluateForwardFold(snapshot)
    case "neck-side-stretch":
      evaluation = evaluateNeckStretch(snapshot, side: side)
    case "cross-body-shoulder-stretch":
      evaluation = evaluateCrossBodyShoulder(snapshot, side: side)
    case "standing-quadriceps-stretch":
      evaluation = evaluateQuadriceps(snapshot, side: side)
    case "standing-calf-stretch":
      evaluation = evaluateCalfStretch(snapshot, side: side)
    case "standing-torso-twist":
      evaluation = evaluateTorsoTwist(snapshot)
    case "overhead-triceps-stretch":
      evaluation = evaluateTriceps(snapshot, side: side)
    case "low-lunge":
      evaluation = evaluateLowLunge(snapshot, side: side)
    case "seated-butterfly-stretch":
      evaluation = evaluateButterfly(snapshot)
    default:
      evaluation = MornixStretchPoseEvaluation(
        score: 0,
        correction: .stepBack,
        hasRequiredJoints: false
      )
    }

    return evaluation
  }

  static func guideTemplate(
    exerciseId: String,
    side: String
  ) -> [MornixStretchJoint: CGPoint] {
    var points = neutralTemplate()

    switch exerciseId {
    case "standing-side-bend":
      points[.nose] = CGPoint(x: 0.34, y: 0.90)
      points[.neck] = CGPoint(x: 0.38, y: 0.81)
      points[.leftShoulder] = CGPoint(x: 0.32, y: 0.78)
      points[.rightShoulder] = CGPoint(x: 0.44, y: 0.76)
      points[.leftElbow] = CGPoint(x: 0.25, y: 0.88)
      points[.rightElbow] = CGPoint(x: 0.34, y: 0.91)
      points[.leftWrist] = CGPoint(x: 0.29, y: 0.98)
      points[.rightWrist] = CGPoint(x: 0.33, y: 0.98)
    case "standing-forward-fold":
      points[.nose] = CGPoint(x: 0.48, y: 0.48)
      points[.neck] = CGPoint(x: 0.50, y: 0.56)
      points[.leftShoulder] = CGPoint(x: 0.44, y: 0.58)
      points[.rightShoulder] = CGPoint(x: 0.56, y: 0.58)
      points[.leftElbow] = CGPoint(x: 0.44, y: 0.39)
      points[.rightElbow] = CGPoint(x: 0.56, y: 0.39)
      points[.leftWrist] = CGPoint(x: 0.43, y: 0.20)
      points[.rightWrist] = CGPoint(x: 0.57, y: 0.20)
    case "neck-side-stretch":
      points[.nose] = CGPoint(x: 0.42, y: 0.90)
      points[.leftElbow] = CGPoint(x: 0.29, y: 0.78)
      points[.leftWrist] = CGPoint(x: 0.39, y: 0.91)
    case "cross-body-shoulder-stretch":
      points[.rightElbow] = CGPoint(x: 0.49, y: 0.72)
      points[.rightWrist] = CGPoint(x: 0.32, y: 0.74)
      points[.leftElbow] = CGPoint(x: 0.43, y: 0.67)
      points[.leftWrist] = CGPoint(x: 0.50, y: 0.72)
    case "standing-quadriceps-stretch":
      points[.rightKnee] = CGPoint(x: 0.55, y: 0.28)
      points[.rightAnkle] = CGPoint(x: 0.67, y: 0.46)
      points[.rightElbow] = CGPoint(x: 0.62, y: 0.63)
      points[.rightWrist] = CGPoint(x: 0.67, y: 0.46)
      points[.leftWrist] = CGPoint(x: 0.38, y: 0.60)
    case "standing-calf-stretch":
      points[.root] = CGPoint(x: 0.52, y: 0.48)
      points[.leftHip] = CGPoint(x: 0.47, y: 0.46)
      points[.rightHip] = CGPoint(x: 0.57, y: 0.45)
      points[.leftKnee] = CGPoint(x: 0.33, y: 0.25)
      points[.leftAnkle] = CGPoint(x: 0.18, y: 0.07)
      points[.rightKnee] = CGPoint(x: 0.67, y: 0.27)
      points[.rightAnkle] = CGPoint(x: 0.79, y: 0.07)
      points[.leftWrist] = CGPoint(x: 0.58, y: 0.38)
      points[.rightWrist] = CGPoint(x: 0.64, y: 0.34)
    case "standing-torso-twist":
      points[.leftElbow] = CGPoint(x: 0.42, y: 0.72)
      points[.rightElbow] = CGPoint(x: 0.62, y: 0.72)
      points[.leftWrist] = CGPoint(x: 0.60, y: 0.72)
      points[.rightWrist] = CGPoint(x: 0.72, y: 0.72)
    case "overhead-triceps-stretch":
      points[.rightElbow] = CGPoint(x: 0.52, y: 0.96)
      points[.rightWrist] = CGPoint(x: 0.51, y: 0.82)
      points[.leftElbow] = CGPoint(x: 0.42, y: 0.85)
      points[.leftWrist] = CGPoint(x: 0.52, y: 0.94)
    case "low-lunge":
      points[.root] = CGPoint(x: 0.50, y: 0.44)
      points[.leftHip] = CGPoint(x: 0.45, y: 0.42)
      points[.rightHip] = CGPoint(x: 0.55, y: 0.42)
      points[.leftKnee] = CGPoint(x: 0.31, y: 0.09)
      points[.leftAnkle] = CGPoint(x: 0.17, y: 0.06)
      points[.rightKnee] = CGPoint(x: 0.66, y: 0.25)
      points[.rightAnkle] = CGPoint(x: 0.77, y: 0.06)
      points[.leftWrist] = CGPoint(x: 0.59, y: 0.37)
      points[.rightWrist] = CGPoint(x: 0.64, y: 0.37)
    case "seated-butterfly-stretch":
      points[.nose] = CGPoint(x: 0.50, y: 0.80)
      points[.neck] = CGPoint(x: 0.50, y: 0.72)
      points[.root] = CGPoint(x: 0.50, y: 0.43)
      points[.leftHip] = CGPoint(x: 0.44, y: 0.40)
      points[.rightHip] = CGPoint(x: 0.56, y: 0.40)
      points[.leftKnee] = CGPoint(x: 0.27, y: 0.20)
      points[.rightKnee] = CGPoint(x: 0.73, y: 0.20)
      points[.leftAnkle] = CGPoint(x: 0.46, y: 0.10)
      points[.rightAnkle] = CGPoint(x: 0.54, y: 0.10)
      points[.leftElbow] = CGPoint(x: 0.42, y: 0.43)
      points[.rightElbow] = CGPoint(x: 0.58, y: 0.43)
      points[.leftWrist] = CGPoint(x: 0.47, y: 0.12)
      points[.rightWrist] = CGPoint(x: 0.53, y: 0.12)
    default:
      break
    }

    guard side == "left" else {
      return points
    }

    return Dictionary(uniqueKeysWithValues: points.map { joint, point in
      (joint, CGPoint(x: 1 - point.x, y: point.y))
    })
  }

  static func coachStartTemplate(
    exerciseId: String,
    side: String
  ) -> [MornixStretchJoint: CGPoint] {
    var points = neutralTemplate()

    switch exerciseId {
    case "standing-side-bend":
      points[.leftElbow] = CGPoint(x: 0.45, y: 0.91)
      points[.rightElbow] = CGPoint(x: 0.55, y: 0.91)
      points[.leftWrist] = CGPoint(x: 0.49, y: 0.99)
      points[.rightWrist] = CGPoint(x: 0.51, y: 0.99)
    case "neck-side-stretch":
      points[.leftElbow] = CGPoint(x: 0.31, y: 0.78)
      points[.leftWrist] = CGPoint(x: 0.48, y: 0.91)
    case "cross-body-shoulder-stretch":
      points[.leftElbow] = CGPoint(x: 0.34, y: 0.73)
      points[.leftWrist] = CGPoint(x: 0.24, y: 0.73)
      points[.rightElbow] = CGPoint(x: 0.66, y: 0.73)
      points[.rightWrist] = CGPoint(x: 0.76, y: 0.73)
    case "standing-calf-stretch":
      points[.leftAnkle] = CGPoint(x: 0.34, y: 0.06)
      points[.rightAnkle] = CGPoint(x: 0.66, y: 0.06)
      points[.leftWrist] = CGPoint(x: 0.46, y: 0.48)
      points[.rightWrist] = CGPoint(x: 0.54, y: 0.48)
    case "standing-torso-twist":
      points[.leftElbow] = CGPoint(x: 0.44, y: 0.72)
      points[.rightElbow] = CGPoint(x: 0.56, y: 0.72)
      points[.leftWrist] = CGPoint(x: 0.48, y: 0.72)
      points[.rightWrist] = CGPoint(x: 0.52, y: 0.72)
    case "low-lunge":
      points[.root] = CGPoint(x: 0.50, y: 0.51)
      points[.leftHip] = CGPoint(x: 0.45, y: 0.48)
      points[.rightHip] = CGPoint(x: 0.55, y: 0.48)
      points[.leftKnee] = CGPoint(x: 0.35, y: 0.27)
      points[.rightKnee] = CGPoint(x: 0.65, y: 0.27)
      points[.leftAnkle] = CGPoint(x: 0.24, y: 0.06)
      points[.rightAnkle] = CGPoint(x: 0.76, y: 0.06)
      points[.leftWrist] = CGPoint(x: 0.45, y: 0.46)
      points[.rightWrist] = CGPoint(x: 0.55, y: 0.46)
    case "seated-butterfly-stretch":
      points[.nose] = CGPoint(x: 0.50, y: 0.80)
      points[.neck] = CGPoint(x: 0.50, y: 0.72)
      points[.root] = CGPoint(x: 0.50, y: 0.43)
      points[.leftShoulder] = CGPoint(x: 0.42, y: 0.68)
      points[.rightShoulder] = CGPoint(x: 0.58, y: 0.68)
      points[.leftElbow] = CGPoint(x: 0.40, y: 0.52)
      points[.rightElbow] = CGPoint(x: 0.60, y: 0.52)
      points[.leftWrist] = CGPoint(x: 0.39, y: 0.37)
      points[.rightWrist] = CGPoint(x: 0.61, y: 0.37)
      points[.leftHip] = CGPoint(x: 0.44, y: 0.40)
      points[.rightHip] = CGPoint(x: 0.56, y: 0.40)
      points[.leftKnee] = CGPoint(x: 0.37, y: 0.23)
      points[.rightKnee] = CGPoint(x: 0.63, y: 0.23)
      points[.leftAnkle] = CGPoint(x: 0.32, y: 0.08)
      points[.rightAnkle] = CGPoint(x: 0.68, y: 0.08)
    default:
      break
    }

    guard side == "left" else {
      return points
    }

    return Dictionary(uniqueKeysWithValues: points.map { joint, point in
      (joint, CGPoint(x: 1 - point.x, y: point.y))
    })
  }

  private struct Criterion {
    let score: CGFloat
    let correction: MornixStretchCorrection
  }

  private static func evaluateSideBend(
    _ snapshot: MornixStretchPoseSnapshot
  ) -> MornixStretchPoseEvaluation {
    let lean = angleFromVertical(snapshot.point(.root)!, snapshot.point(.neck)!)
    let wristLift = min(snapshot.point(.leftWrist)!.y, snapshot.point(.rightWrist)!.y)
      - max(snapshot.point(.leftShoulder)!.y, snapshot.point(.rightShoulder)!.y)
    let torso = torsoLength(snapshot)
    let leftElbow = jointAngle(
      snapshot.point(.leftShoulder)!,
      snapshot.point(.leftElbow)!,
      snapshot.point(.leftWrist)!
    )
    let rightElbow = jointAngle(
      snapshot.point(.rightShoulder)!,
      snapshot.point(.rightElbow)!,
      snapshot.point(.rightWrist)!
    )
    let leftKnee = jointAngle(
      snapshot.point(.leftHip)!,
      snapshot.point(.leftKnee)!,
      snapshot.point(.leftAnkle)!
    )
    let rightKnee = jointAngle(
      snapshot.point(.rightHip)!,
      snapshot.point(.rightKnee)!,
      snapshot.point(.rightAnkle)!
    )

    return result([
      Criterion(score: atLeast(lean, 12, fade: 10), correction: .bendDeeper),
      Criterion(score: atLeast(wristLift / torso, 0.42, fade: 0.42), correction: .raiseArms),
      Criterion(score: atLeast(min(leftElbow, rightElbow), 142, fade: 34), correction: .raiseArms),
      Criterion(score: atLeast(min(leftKnee, rightKnee), 145, fade: 35), correction: .keepLegsStraight),
    ])
  }

  private static func evaluateForwardFold(
    _ snapshot: MornixStretchPoseSnapshot
  ) -> MornixStretchPoseEvaluation {
    let torso = torsoLength(snapshot)
    let shoulderY = average(snapshot.point(.leftShoulder)!.y, snapshot.point(.rightShoulder)!.y)
    let hipY = average(snapshot.point(.leftHip)!.y, snapshot.point(.rightHip)!.y)
    let wristY = average(snapshot.point(.leftWrist)!.y, snapshot.point(.rightWrist)!.y)
    let kneeY = average(snapshot.point(.leftKnee)!.y, snapshot.point(.rightKnee)!.y)
    let leftKnee = jointAngle(snapshot.point(.leftHip)!, snapshot.point(.leftKnee)!, snapshot.point(.leftAnkle)!)
    let rightKnee = jointAngle(snapshot.point(.rightHip)!, snapshot.point(.rightKnee)!, snapshot.point(.rightAnkle)!)

    return result([
      Criterion(score: atMost((shoulderY - hipY) / torso, 0.72, fade: 0.6), correction: .lowerTorso),
      Criterion(score: atMost((wristY - kneeY) / torso, 0.18, fade: 0.75), correction: .lowerTorso),
      Criterion(score: atLeast(min(leftKnee, rightKnee), 140, fade: 38), correction: .keepLegsStraight),
    ])
  }

  private static func evaluateNeckStretch(
    _ snapshot: MornixStretchPoseSnapshot,
    side: String
  ) -> MornixStretchPoseEvaluation {
    let selectedWrist = snapshot.point(sideJoint(side, left: .leftWrist, right: .rightWrist))!
    let headTilt = angleFromVertical(snapshot.point(.neck)!, snapshot.point(.nose)!)
    let shoulderDelta = abs(snapshot.point(.leftShoulder)!.y - snapshot.point(.rightShoulder)!.y)
    let torso = torsoLength(snapshot)

    return result([
      Criterion(score: atLeast(headTilt, 10, fade: 10), correction: .tiltHead),
      Criterion(score: atMost(distance(selectedWrist, snapshot.point(.nose)!) / torso, 0.95, fade: 0.9), correction: .tiltHead),
      Criterion(score: atMost(shoulderDelta / torso, 0.24, fade: 0.3), correction: .steady),
    ])
  }

  private static func evaluateCrossBodyShoulder(
    _ snapshot: MornixStretchPoseSnapshot,
    side: String
  ) -> MornixStretchPoseEvaluation {
    let shoulder = sideJoint(side, left: .leftShoulder, right: .rightShoulder)
    let oppositeShoulder = sideJoint(side, left: .rightShoulder, right: .leftShoulder)
    let elbow = sideJoint(side, left: .leftElbow, right: .rightElbow)
    let wrist = sideJoint(side, left: .leftWrist, right: .rightWrist)
    let supportWrist = sideJoint(side, left: .rightWrist, right: .leftWrist)
    let torso = torsoLength(snapshot)

    return result([
      Criterion(
        score: atMost(distance(snapshot.point(wrist)!, snapshot.point(oppositeShoulder)!) / torso, 1.0, fade: 0.9),
        correction: .bringArmAcross
      ),
      Criterion(
        score: atLeast(jointAngle(snapshot.point(shoulder)!, snapshot.point(elbow)!, snapshot.point(wrist)!), 128, fade: 42),
        correction: .bringArmAcross
      ),
      Criterion(
        score: atMost(distance(snapshot.point(supportWrist)!, snapshot.point(elbow)!) / torso, 0.85, fade: 0.8),
        correction: .bringArmAcross
      ),
    ])
  }

  private static func evaluateQuadriceps(
    _ snapshot: MornixStretchPoseSnapshot,
    side: String
  ) -> MornixStretchPoseEvaluation {
    let hip = sideJoint(side, left: .leftHip, right: .rightHip)
    let knee = sideJoint(side, left: .leftKnee, right: .rightKnee)
    let ankle = sideJoint(side, left: .leftAnkle, right: .rightAnkle)
    let otherHip = sideJoint(side, left: .rightHip, right: .leftHip)
    let otherKnee = sideJoint(side, left: .rightKnee, right: .leftKnee)
    let otherAnkle = sideJoint(side, left: .rightAnkle, right: .leftAnkle)
    let selectedWrist = sideJoint(side, left: .leftWrist, right: .rightWrist)
    let torso = torsoLength(snapshot)

    return result([
      Criterion(score: atMost(jointAngle(snapshot.point(hip)!, snapshot.point(knee)!, snapshot.point(ankle)!), 82, fade: 55), correction: .bendKnee),
      Criterion(score: atMost(distance(snapshot.point(ankle)!, snapshot.point(hip)!) / torso, 1.15, fade: 0.9), correction: .bendKnee),
      Criterion(score: atLeast(jointAngle(snapshot.point(otherHip)!, snapshot.point(otherKnee)!, snapshot.point(otherAnkle)!), 145, fade: 35), correction: .steady),
      Criterion(score: atMost(distance(snapshot.point(selectedWrist)!, snapshot.point(ankle)!) / torso, 0.85, fade: 0.8), correction: .bendKnee),
    ])
  }

  private static func evaluateCalfStretch(
    _ snapshot: MornixStretchPoseSnapshot,
    side: String
  ) -> MornixStretchPoseEvaluation {
    let hip = sideJoint(side, left: .leftHip, right: .rightHip)
    let knee = sideJoint(side, left: .leftKnee, right: .rightKnee)
    let ankle = sideJoint(side, left: .leftAnkle, right: .rightAnkle)
    let otherHip = sideJoint(side, left: .rightHip, right: .leftHip)
    let otherKnee = sideJoint(side, left: .rightKnee, right: .leftKnee)
    let otherAnkle = sideJoint(side, left: .rightAnkle, right: .leftAnkle)
    let torso = torsoLength(snapshot)
    let stance = distance(snapshot.point(.leftAnkle)!, snapshot.point(.rightAnkle)!) / torso

    return result([
      Criterion(score: inRange(jointAngle(snapshot.point(hip)!, snapshot.point(knee)!, snapshot.point(ankle)!), 72, 132, fade: 34), correction: .bendKnee),
      Criterion(score: atLeast(jointAngle(snapshot.point(otherHip)!, snapshot.point(otherKnee)!, snapshot.point(otherAnkle)!), 142, fade: 38), correction: .keepLegsStraight),
      Criterion(score: atLeast(stance, 1.45, fade: 0.9), correction: .widenStance),
    ])
  }

  private static func evaluateTorsoTwist(
    _ snapshot: MornixStretchPoseSnapshot
  ) -> MornixStretchPoseEvaluation {
    let torso = torsoLength(snapshot)
    let wristMidpoint = midpoint(snapshot.point(.leftWrist)!, snapshot.point(.rightWrist)!)
    let root = snapshot.point(.root)!
    let armOffset = abs(wristMidpoint.x - root.x) / torso
    let shoulderMidpoint = midpoint(snapshot.point(.leftShoulder)!, snapshot.point(.rightShoulder)!)
    let shoulderOffset = abs(shoulderMidpoint.x - root.x) / torso
    let depthScore = snapshot.shoulderDepthDelta.map {
      atLeast($0, 0.075, fade: 0.075)
    } ?? atLeast(shoulderOffset, 0.10, fade: 0.16)

    return result([
      Criterion(score: atLeast(armOffset, 0.52, fade: 0.5), correction: .rotateTorso),
      Criterion(score: depthScore, correction: .rotateTorso),
    ])
  }

  private static func evaluateTriceps(
    _ snapshot: MornixStretchPoseSnapshot,
    side: String
  ) -> MornixStretchPoseEvaluation {
    let shoulder = sideJoint(side, left: .leftShoulder, right: .rightShoulder)
    let elbow = sideJoint(side, left: .leftElbow, right: .rightElbow)
    let wrist = sideJoint(side, left: .leftWrist, right: .rightWrist)
    let supportWrist = sideJoint(side, left: .rightWrist, right: .leftWrist)
    let torso = torsoLength(snapshot)

    return result([
      Criterion(score: atLeast((snapshot.point(elbow)!.y - snapshot.point(shoulder)!.y) / torso, 0.52, fade: 0.45), correction: .reachElbowUp),
      Criterion(score: atMost(distance(snapshot.point(wrist)!, snapshot.point(.neck)!) / torso, 0.72, fade: 0.65), correction: .reachElbowUp),
      Criterion(score: atMost(distance(snapshot.point(supportWrist)!, snapshot.point(elbow)!) / torso, 0.72, fade: 0.65), correction: .reachElbowUp),
    ])
  }

  private static func evaluateLowLunge(
    _ snapshot: MornixStretchPoseSnapshot,
    side: String
  ) -> MornixStretchPoseEvaluation {
    let hip = sideJoint(side, left: .leftHip, right: .rightHip)
    let knee = sideJoint(side, left: .leftKnee, right: .rightKnee)
    let ankle = sideJoint(side, left: .leftAnkle, right: .rightAnkle)
    let otherHip = sideJoint(side, left: .rightHip, right: .leftHip)
    let otherKnee = sideJoint(side, left: .rightKnee, right: .leftKnee)
    let otherAnkle = sideJoint(side, left: .rightAnkle, right: .leftAnkle)
    let torso = torsoLength(snapshot)
    let stance = distance(snapshot.point(.leftAnkle)!, snapshot.point(.rightAnkle)!) / torso

    return result([
      Criterion(score: inRange(jointAngle(snapshot.point(hip)!, snapshot.point(knee)!, snapshot.point(ankle)!), 68, 126, fade: 38), correction: .bendKnee),
      Criterion(score: inRange(jointAngle(snapshot.point(otherHip)!, snapshot.point(otherKnee)!, snapshot.point(otherAnkle)!), 55, 130, fade: 45), correction: .lowerHips),
      Criterion(score: atLeast(stance, 1.35, fade: 0.9), correction: .widenStance),
      Criterion(score: atMost(angleFromVertical(snapshot.point(.root)!, snapshot.point(.neck)!), 24, fade: 24), correction: .steady),
    ])
  }

  private static func evaluateButterfly(
    _ snapshot: MornixStretchPoseSnapshot
  ) -> MornixStretchPoseEvaluation {
    let torso = torsoLength(snapshot)
    let ankleDistance = distance(snapshot.point(.leftAnkle)!, snapshot.point(.rightAnkle)!) / torso
    let kneeDistance = distance(snapshot.point(.leftKnee)!, snapshot.point(.rightKnee)!) / torso

    return result([
      Criterion(score: atMost(ankleDistance, 0.82, fade: 0.75), correction: .bringFeetTogether),
      Criterion(score: atLeast(kneeDistance, 1.35, fade: 0.9), correction: .lowerHips),
      Criterion(score: atMost(angleFromVertical(snapshot.point(.root)!, snapshot.point(.neck)!), 22, fade: 24), correction: .steady),
    ])
  }

  private static func requiredJoints(
    exerciseId: String,
    side: String
  ) -> [MornixStretchJoint] {
    switch exerciseId {
    case "standing-side-bend":
      return [.neck, .root, .leftShoulder, .rightShoulder, .leftElbow, .rightElbow, .leftWrist, .rightWrist, .leftHip, .rightHip, .leftKnee, .rightKnee, .leftAnkle, .rightAnkle]
    case "standing-forward-fold":
      return [.leftShoulder, .rightShoulder, .leftWrist, .rightWrist, .leftHip, .rightHip, .leftKnee, .rightKnee, .leftAnkle, .rightAnkle]
    case "neck-side-stretch":
      return [.nose, .neck, .leftShoulder, .rightShoulder, sideJoint(side, left: .leftWrist, right: .rightWrist)]
    case "cross-body-shoulder-stretch":
      return [.neck, .root, .leftShoulder, .rightShoulder, .leftElbow, .rightElbow, .leftWrist, .rightWrist]
    case "standing-quadriceps-stretch":
      return [.neck, .root, .leftHip, .rightHip, .leftKnee, .rightKnee, .leftAnkle, .rightAnkle, sideJoint(side, left: .leftWrist, right: .rightWrist)]
    case "standing-calf-stretch":
      return [.root, .leftHip, .rightHip, .leftKnee, .rightKnee, .leftAnkle, .rightAnkle]
    case "standing-torso-twist":
      return [.neck, .root, .leftShoulder, .rightShoulder, .leftElbow, .rightElbow, .leftWrist, .rightWrist, .leftHip, .rightHip]
    case "overhead-triceps-stretch":
      return [.neck, .leftShoulder, .rightShoulder, .leftElbow, .rightElbow, .leftWrist, .rightWrist]
    case "low-lunge":
      return [.neck, .root, .leftHip, .rightHip, .leftKnee, .rightKnee, .leftAnkle, .rightAnkle]
    case "seated-butterfly-stretch":
      return [.neck, .root, .leftHip, .rightHip, .leftKnee, .rightKnee, .leftAnkle, .rightAnkle]
    default:
      return [.neck, .root]
    }
  }

  private static func neutralTemplate() -> [MornixStretchJoint: CGPoint] {
    [
      .nose: CGPoint(x: 0.50, y: 0.92),
      .neck: CGPoint(x: 0.50, y: 0.82),
      .root: CGPoint(x: 0.50, y: 0.53),
      .leftShoulder: CGPoint(x: 0.42, y: 0.78),
      .rightShoulder: CGPoint(x: 0.58, y: 0.78),
      .leftElbow: CGPoint(x: 0.40, y: 0.65),
      .rightElbow: CGPoint(x: 0.60, y: 0.65),
      .leftWrist: CGPoint(x: 0.39, y: 0.52),
      .rightWrist: CGPoint(x: 0.61, y: 0.52),
      .leftHip: CGPoint(x: 0.46, y: 0.50),
      .rightHip: CGPoint(x: 0.54, y: 0.50),
      .leftKnee: CGPoint(x: 0.45, y: 0.27),
      .rightKnee: CGPoint(x: 0.55, y: 0.27),
      .leftAnkle: CGPoint(x: 0.44, y: 0.06),
      .rightAnkle: CGPoint(x: 0.56, y: 0.06),
    ]
  }

  private static func result(_ criteria: [Criterion]) -> MornixStretchPoseEvaluation {
    let score = criteria.reduce(0) { $0 + $1.score } / CGFloat(max(1, criteria.count))
    let weakest = criteria.min { $0.score < $1.score }

    return MornixStretchPoseEvaluation(
      score: min(1, max(0, score)),
      correction: score >= 0.82 ? .steady : weakest?.correction ?? .steady,
      hasRequiredJoints: true
    )
  }

  private static func torsoLength(_ snapshot: MornixStretchPoseSnapshot) -> CGFloat {
    if let neck = snapshot.point(.neck), let root = snapshot.point(.root) {
      return max(0.08, distance(neck, root))
    }

    if
      let leftShoulder = snapshot.point(.leftShoulder),
      let rightShoulder = snapshot.point(.rightShoulder),
      let leftHip = snapshot.point(.leftHip),
      let rightHip = snapshot.point(.rightHip)
    {
      let shoulderMidpoint = midpoint(leftShoulder, rightShoulder)
      let hipMidpoint = midpoint(leftHip, rightHip)
      return max(0.08, distance(shoulderMidpoint, hipMidpoint))
    }

    // Neck and triceps stretches often hide the hips from Vision. Shoulder
    // width remains stable enough to normalize upper-body measurements.
    if
      let leftShoulder = snapshot.point(.leftShoulder),
      let rightShoulder = snapshot.point(.rightShoulder)
    {
      return max(0.08, distance(leftShoulder, rightShoulder) * 2.25)
    }

    // Lower-body exercises can temporarily lose the shoulders while both hips
    // remain visible. Keep evaluation alive instead of crashing the capture queue.
    if
      let leftHip = snapshot.point(.leftHip),
      let rightHip = snapshot.point(.rightHip)
    {
      return max(0.08, distance(leftHip, rightHip) * 2.8)
    }

    return 0.24
  }

  private static func sideJoint(
    _ side: String,
    left: MornixStretchJoint,
    right: MornixStretchJoint
  ) -> MornixStretchJoint {
    side == "left" ? left : right
  }

  private static func distance(_ first: CGPoint, _ second: CGPoint) -> CGFloat {
    hypot(first.x - second.x, first.y - second.y)
  }

  private static func midpoint(_ first: CGPoint, _ second: CGPoint) -> CGPoint {
    CGPoint(x: average(first.x, second.x), y: average(first.y, second.y))
  }

  private static func average(_ first: CGFloat, _ second: CGFloat) -> CGFloat {
    (first + second) / 2
  }

  private static func angleFromVertical(_ bottom: CGPoint, _ top: CGPoint) -> CGFloat {
    abs(atan2(top.x - bottom.x, top.y - bottom.y) * 180 / .pi)
  }

  private static func jointAngle(_ first: CGPoint, _ center: CGPoint, _ last: CGPoint) -> CGFloat {
    let firstVector = CGVector(dx: first.x - center.x, dy: first.y - center.y)
    let lastVector = CGVector(dx: last.x - center.x, dy: last.y - center.y)
    let dot = firstVector.dx * lastVector.dx + firstVector.dy * lastVector.dy
    let magnitude = max(
      0.0001,
      hypot(firstVector.dx, firstVector.dy) * hypot(lastVector.dx, lastVector.dy)
    )
    let cosine = min(1, max(-1, dot / magnitude))
    return acos(cosine) * 180 / .pi
  }

  private static func atLeast(_ value: CGFloat, _ target: CGFloat, fade: CGFloat) -> CGFloat {
    value >= target ? 1 : max(0, 1 - (target - value) / max(0.001, fade))
  }

  private static func atMost(_ value: CGFloat, _ target: CGFloat, fade: CGFloat) -> CGFloat {
    value <= target ? 1 : max(0, 1 - (value - target) / max(0.001, fade))
  }

  private static func inRange(
    _ value: CGFloat,
    _ minimum: CGFloat,
    _ maximum: CGFloat,
    fade: CGFloat
  ) -> CGFloat {
    if value < minimum {
      return max(0, 1 - (minimum - value) / max(0.001, fade))
    }

    if value > maximum {
      return max(0, 1 - (value - maximum) / max(0.001, fade))
    }

    return 1
  }
}
