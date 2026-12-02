import AVFoundation
import ExpoModulesCore
import ImageIO
import UIKit
import Vision

private enum MornixPosePalette {
  static let accent = UIColor(red: 1.0, green: 0.541, blue: 0.239, alpha: 1)
  static let accentStrong = UIColor(red: 1.0, green: 0.353, blue: 0.122, alpha: 1)
  static let success = UIColor(red: 0.133, green: 0.773, blue: 0.369, alpha: 1)
  static let skeleton = UIColor(white: 1, alpha: 0.96)
}

private final class MornixStretchCoachDisplayLinkProxy: NSObject {
  weak var target: MornixStretchCameraView?

  init(target: MornixStretchCameraView) {
    self.target = target
  }

  @objc func update(_ displayLink: CADisplayLink) {
    target?.updateCoachAnimation(displayLink)
  }
}

public final class MornixStretchCameraView: ExpoView, AVCaptureVideoDataOutputSampleBufferDelegate {
  public let onPoseStateChange = EventDispatcher()
  public let onError = EventDispatcher()

  private let session = AVCaptureSession()
  private let analysisQueue = DispatchQueue(label: "com.mornix.stretch.analysis")
  private let sessionQueue = DispatchQueue(label: "com.mornix.stretch.session")
  private let videoOutput = AVCaptureVideoDataOutput()
  private let skeletonLayer = CAShapeLayer()
  private let jointLayer = CAShapeLayer()
  private let coachBodyUnderlayLayer = CAShapeLayer()
  private let coachBodyLayer = CAShapeLayer()
  private let coachSkeletonLayer = CAShapeLayer()

  private var previewLayer: AVCaptureVideoPreviewLayer?
  private var coachDisplayLink: CADisplayLink?
  private var coachAnimationStartedAt = CACurrentMediaTime()
  private var isConfigured = false
  private var isVisible = false
  private var isActive = false
  private var isPaused = false
  private var cameraPosition: AVCaptureDevice.Position = .front
  private var exerciseId = "standing-side-bend"
  private var side = "right"
  private var analysisStartDate = Date.distantFuture
  private var lastAnalysisTime = Date.distantPast
  private var lastEventTime = Date.distantPast
  private var lastBodySeenAt = Date.distantPast
  private var poseState = "SEARCHING"
  private var validFrameCount = 0
  private var invalidFrameCount = 0
  private var smoothedPoints: [MornixStretchJoint: MornixStretchBodyPoint] = [:]

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .black
    clipsToBounds = true
    configureOverlayLayers()
    startCoachAnimation()
  }

  deinit {
    coachDisplayLink?.invalidate()
    isActive = false
    videoOutput.setSampleBufferDelegate(nil, queue: nil)
    session.stopRunning()
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    previewLayer?.frame = bounds
    [skeletonLayer, jointLayer, coachBodyUnderlayLayer, coachBodyLayer, coachSkeletonLayer].forEach {
      $0.frame = bounds
    }
    drawCoach(at: CACurrentMediaTime())
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()
    isVisible = window != nil

    if isVisible && !isPaused {
      startSession()
    } else {
      stopSession()
    }
  }

  public func setExerciseId(_ value: String) {
    guard exerciseId != value else {
      return
    }

    exerciseId = value
    resetPoseTracking(restartCoach: true)
  }

  public func setSide(_ value: String) {
    let normalized = value == "left" ? "left" : "right"
    guard side != normalized else {
      return
    }

    side = normalized
    resetPoseTracking(restartCoach: true)
  }

  public func setPaused(_ value: Bool) {
    guard isPaused != value else {
      return
    }

    isPaused = value
    resetPoseTracking(restartCoach: false)

    if value {
      stopSession()
    } else if isVisible {
      startSession()
    }
  }

  public func setCameraPosition(_ value: String) {
    let nextPosition: AVCaptureDevice.Position = value == "back" ? .back : .front
    guard cameraPosition != nextPosition else {
      return
    }

    cameraPosition = nextPosition
    reconfigureSession()
  }

  private func configureOverlayLayers() {
    skeletonLayer.fillColor = UIColor.clear.cgColor
    skeletonLayer.strokeColor = MornixPosePalette.skeleton.cgColor
    skeletonLayer.lineWidth = 3
    skeletonLayer.lineCap = .round
    skeletonLayer.lineJoin = .round
    skeletonLayer.shadowColor = MornixPosePalette.accent.cgColor
    skeletonLayer.shadowOpacity = 0.95
    skeletonLayer.shadowRadius = 8

    jointLayer.fillColor = UIColor(white: 1, alpha: 0.96).cgColor
    jointLayer.strokeColor = MornixPosePalette.accent.cgColor
    jointLayer.lineWidth = 2
    jointLayer.shadowColor = MornixPosePalette.accent.cgColor
    jointLayer.shadowOpacity = 0.9
    jointLayer.shadowRadius = 7

    coachBodyUnderlayLayer.fillColor = UIColor(white: 1, alpha: 0.9).cgColor
    coachBodyUnderlayLayer.strokeColor = UIColor(white: 1, alpha: 0.9).cgColor
    coachBodyUnderlayLayer.lineCap = .round
    coachBodyUnderlayLayer.lineJoin = .round

    coachBodyLayer.fillColor = MornixPosePalette.accentStrong.withAlphaComponent(0.86).cgColor
    coachBodyLayer.strokeColor = MornixPosePalette.accentStrong.cgColor
    coachBodyLayer.lineCap = .round
    coachBodyLayer.lineJoin = .round
    coachBodyLayer.shadowColor = MornixPosePalette.accentStrong.cgColor
    coachBodyLayer.shadowOpacity = 0.55
    coachBodyLayer.shadowRadius = 5

    coachSkeletonLayer.fillColor = UIColor.clear.cgColor
    coachSkeletonLayer.strokeColor = UIColor(white: 1, alpha: 0.82).cgColor
    coachSkeletonLayer.lineWidth = 1.4
    coachSkeletonLayer.lineCap = .round
    coachSkeletonLayer.lineJoin = .round

    layer.addSublayer(skeletonLayer)
    layer.addSublayer(jointLayer)
    layer.addSublayer(coachBodyUnderlayLayer)
    layer.addSublayer(coachBodyLayer)
    layer.addSublayer(coachSkeletonLayer)
  }

  private func startCoachAnimation() {
    coachAnimationStartedAt = CACurrentMediaTime()
    coachDisplayLink?.invalidate()
    let proxy = MornixStretchCoachDisplayLinkProxy(target: self)
    let displayLink = CADisplayLink(target: proxy, selector: #selector(MornixStretchCoachDisplayLinkProxy.update(_:)))
    displayLink.preferredFrameRateRange = CAFrameRateRange(minimum: 20, maximum: 30, preferred: 30)
    displayLink.add(to: .main, forMode: .common)
    coachDisplayLink = displayLink
  }

  fileprivate func updateCoachAnimation(_ displayLink: CADisplayLink) {
    guard window != nil, !bounds.isEmpty else {
      return
    }
    drawCoach(at: displayLink.timestamp)
  }

  private func startSession() {
    sessionQueue.async { [weak self] in
      guard let self, self.isVisible, !self.isPaused else {
        return
      }

      do {
        if !self.isConfigured {
          try self.configureSession()
        }

        self.isActive = true
        self.analysisStartDate = Date().addingTimeInterval(0.8)

        if !self.session.isRunning {
          self.session.startRunning()
        }
      } catch {
        self.emitError(error.localizedDescription)
      }
    }
  }

  private func stopSession() {
    sessionQueue.async { [weak self] in
      guard let self else {
        return
      }

      self.isActive = false
      if self.session.isRunning {
        self.session.stopRunning()
      }
    }
  }

  private func reconfigureSession() {
    sessionQueue.async { [weak self] in
      guard let self else {
        return
      }

      self.isActive = false
      if self.session.isRunning {
        self.session.stopRunning()
      }
      self.isConfigured = false

      guard self.isVisible, !self.isPaused else {
        return
      }

      do {
        try self.configureSession()
        self.isActive = true
        self.analysisStartDate = Date().addingTimeInterval(0.8)
        self.session.startRunning()
      } catch {
        self.emitError(error.localizedDescription)
      }
    }
  }

  private func configureSession() throws {
    guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized else {
      throw NSError(
        domain: "MornixPose",
        code: 401,
        userInfo: [NSLocalizedDescriptionKey: "Camera permission is required"]
      )
    }

    session.beginConfiguration()
    var didCommitConfiguration = false
    defer {
      if !didCommitConfiguration {
        session.commitConfiguration()
      }
    }

    if session.canSetSessionPreset(.medium) {
      session.sessionPreset = .medium
    }

    session.inputs.forEach(session.removeInput)
    session.outputs.forEach(session.removeOutput)

    guard let camera = AVCaptureDevice.default(
      .builtInWideAngleCamera,
      for: .video,
      position: cameraPosition
    ) else {
      throw NSError(
        domain: "MornixPose",
        code: 404,
        userInfo: [NSLocalizedDescriptionKey: "Requested camera is unavailable"]
      )
    }

    let input = try AVCaptureDeviceInput(device: camera)
    guard session.canAddInput(input) else {
      throw NSError(
        domain: "MornixPose",
        code: 500,
        userInfo: [NSLocalizedDescriptionKey: "Could not add camera input"]
      )
    }
    session.addInput(input)

    videoOutput.alwaysDiscardsLateVideoFrames = true
    videoOutput.videoSettings = [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA
    ]
    videoOutput.setSampleBufferDelegate(self, queue: analysisQueue)

    guard session.canAddOutput(videoOutput) else {
      throw NSError(
        domain: "MornixPose",
        code: 500,
        userInfo: [NSLocalizedDescriptionKey: "Could not add camera output"]
      )
    }
    session.addOutput(videoOutput)

    session.commitConfiguration()
    didCommitConfiguration = true
    updateVideoConnections()

    DispatchQueue.main.async { [weak self] in
      guard let self else {
        return
      }

      let previewLayer = AVCaptureVideoPreviewLayer(session: self.session)
      previewLayer.videoGravity = .resizeAspectFill
      previewLayer.frame = self.bounds
      self.applyConnectionSettings(previewLayer.connection)
      self.previewLayer?.removeFromSuperlayer()
      self.layer.insertSublayer(previewLayer, at: 0)
      self.previewLayer = previewLayer
    }

    isConfigured = true
  }

  private func updateVideoConnections() {
    applyConnectionSettings(videoOutput.connection(with: .video))
  }

  private func applyConnectionSettings(_ connection: AVCaptureConnection?) {
    guard let connection else {
      return
    }

    if connection.isVideoMirroringSupported {
      // AVFoundation raises an exception if mirroring is set while it still
      // manages mirroring automatically.
      connection.automaticallyAdjustsVideoMirroring = false
      connection.isVideoMirrored = cameraPosition == .front
    }
    if connection.isVideoOrientationSupported {
      connection.videoOrientation = .portrait
    }
  }

  public func captureOutput(
    _ output: AVCaptureOutput,
    didOutput sampleBuffer: CMSampleBuffer,
    from connection: AVCaptureConnection
  ) {
    guard isActive, !isPaused else {
      return
    }

    let now = Date()
    guard now >= analysisStartDate, now.timeIntervalSince(lastAnalysisTime) >= 0.12 else {
      return
    }
    lastAnalysisTime = now

    autoreleasepool {
      let request = VNDetectHumanBodyPoseRequest()
      let orientation: CGImagePropertyOrientation = cameraPosition == .front
        ? .leftMirrored
        : .right
      let handler = VNImageRequestHandler(
        cmSampleBuffer: sampleBuffer,
        orientation: orientation,
        options: [:]
      )

      do {
        var shoulderDepthDelta: CGFloat?
        try handler.perform([request])

        if #available(iOS 17.0, *), exerciseId == "standing-torso-twist" {
          let request3D = VNDetectHumanBodyPose3DRequest()
          if
            (try? handler.perform([request3D])) != nil,
            let observation = request3D.results?.first,
            let leftShoulder = try? observation.cameraRelativePosition(.leftShoulder),
            let rightShoulder = try? observation.cameraRelativePosition(.rightShoulder)
          {
            shoulderDepthDelta = abs(
              CGFloat(leftShoulder.columns.3.z - rightShoulder.columns.3.z)
            )
          }
        }

        guard let observation = request.results?.first else {
          handleBodyLost(now: now)
          return
        }

        try handleObservation(
          observation,
          shoulderDepthDelta: shoulderDepthDelta,
          now: now
        )
      } catch {
        emitError(error.localizedDescription)
      }
    }
  }

  private func handleObservation(
    _ observation: VNHumanBodyPoseObservation,
    shoulderDepthDelta: CGFloat?,
    now: Date
  ) throws {
    let recognizedPoints = try observation.recognizedPoints(.all)
    var nextPoints: [MornixStretchJoint: MornixStretchBodyPoint] = [:]

    for joint in MornixStretchJoint.allCases {
      guard let point = recognizedPoints[joint.visionName], point.confidence >= 0.18 else {
        continue
      }

      let previous = smoothedPoints[joint]?.location
      let location = previous.map {
        CGPoint(
          x: $0.x * 0.58 + point.location.x * 0.42,
          y: $0.y * 0.58 + point.location.y * 0.42
        )
      } ?? point.location
      nextPoints[joint] = MornixStretchBodyPoint(
        location: location,
        confidence: point.confidence
      )
    }

    smoothedPoints = nextPoints
    lastBodySeenAt = now
    let snapshot = MornixStretchPoseSnapshot(
      points: nextPoints,
      shoulderDepthDelta: shoulderDepthDelta
    )
    let evaluation = MornixStretchPoseEngine.evaluate(
      exerciseId: exerciseId,
      side: side,
      snapshot: snapshot
    )
    updateState(evaluation: evaluation, now: now)

    DispatchQueue.main.async { [weak self] in
      self?.draw(snapshot: snapshot, evaluation: evaluation)
    }
  }

  private func updateState(
    evaluation: MornixStretchPoseEvaluation,
    now: Date
  ) {
    let previousState = poseState

    if !evaluation.hasRequiredJoints {
      validFrameCount = 0
      invalidFrameCount += 1
      if invalidFrameCount >= 2 {
        poseState = "SEARCHING"
      }
    } else if evaluation.score >= 0.68 || (poseState == "HOLDING" && evaluation.score >= 0.56) {
      invalidFrameCount = 0
      validFrameCount += 1
      if validFrameCount >= 2 {
        poseState = "HOLDING"
      } else if poseState != "HOLDING" {
        poseState = "ALIGNING"
      }
    } else {
      validFrameCount = 0
      invalidFrameCount += 1
      if invalidFrameCount >= 2 {
        poseState = "ALIGNING"
      }
    }

    let stateChanged = previousState != poseState
    guard stateChanged || now.timeIntervalSince(lastEventTime) >= 0.2 else {
      return
    }
    lastEventTime = now

    let state = poseState
    DispatchQueue.main.async { [weak self] in
      guard let self else {
        return
      }

      self.onPoseStateChange([
        "state": state,
        "score": Double(evaluation.score),
        "correction": evaluation.correction.rawValue,
      ])
    }
  }

  private func handleBodyLost(now: Date) {
    guard now.timeIntervalSince(lastBodySeenAt) > 0.7 else {
      return
    }

    poseState = "SEARCHING"
    validFrameCount = 0
    invalidFrameCount = 0
    smoothedPoints = [:]

    DispatchQueue.main.async { [weak self] in
      guard let self else {
        return
      }

      self.clearCurrentOverlay()
      self.onPoseStateChange([
        "state": "SEARCHING",
        "score": 0,
        "correction": MornixStretchCorrection.stepBack.rawValue,
      ])
    }
  }

  private func draw(
    snapshot: MornixStretchPoseSnapshot,
    evaluation: MornixStretchPoseEvaluation
  ) {
    guard let previewLayer else {
      return
    }

    let converted = Dictionary(uniqueKeysWithValues: snapshot.points.map { joint, bodyPoint in
      let capturePoint = CGPoint(x: bodyPoint.location.x, y: 1 - bodyPoint.location.y)
      return (joint, previewLayer.layerPointConverted(fromCaptureDevicePoint: capturePoint))
    })
    let skeletonPath = UIBezierPath()

    for connection in MornixStretchPoseEngine.skeletonConnections {
      guard let start = converted[connection.0], let end = converted[connection.1] else {
        continue
      }
      skeletonPath.move(to: start)
      skeletonPath.addLine(to: end)
    }

    let jointsPath = UIBezierPath()
    for point in converted.values {
      jointsPath.append(UIBezierPath(ovalIn: CGRect(x: point.x - 4, y: point.y - 4, width: 8, height: 8)))
    }

    let holding = poseState == "HOLDING"
    CATransaction.begin()
    CATransaction.setAnimationDuration(0.16)
    skeletonLayer.strokeColor = (holding ? MornixPosePalette.success : MornixPosePalette.skeleton).cgColor
    skeletonLayer.shadowColor = (holding ? MornixPosePalette.success : MornixPosePalette.accent).cgColor
    jointLayer.strokeColor = (holding ? MornixPosePalette.success : MornixPosePalette.accent).cgColor
    skeletonLayer.path = skeletonPath.cgPath
    jointLayer.path = jointsPath.cgPath
    CATransaction.commit()
  }

  private func drawCoach(at timestamp: CFTimeInterval) {
    guard !bounds.isEmpty else {
      return
    }

    let elapsed = max(0, timestamp - coachAnimationStartedAt)
    let largeRect = CGRect(
      x: bounds.width * 0.16,
      y: bounds.height * 0.20,
      width: bounds.width * 0.68,
      height: bounds.height * 0.52
    )
    let miniHeight = min(190, bounds.height * 0.22)
    let miniRect = CGRect(
      x: 4,
      y: bounds.height - max(225, bounds.height * 0.27) - miniHeight,
      width: min(130, bounds.width * 0.32),
      height: miniHeight
    )

    let poseProgress: CGFloat
    let coachRect: CGRect
    let isMini: Bool

    if UIAccessibility.isReduceMotionEnabled {
      poseProgress = coachLoopProgress(elapsed: elapsed)
      coachRect = miniRect
      isMini = true
    } else if elapsed < 0.20 {
      poseProgress = 0
      coachRect = largeRect
      isMini = false
    } else if elapsed < 1.20 {
      poseProgress = smoothStep(CGFloat((elapsed - 0.20) / 1.0))
      coachRect = largeRect
      isMini = false
    } else if elapsed < 2.0 {
      poseProgress = 1
      coachRect = largeRect
      isMini = false
    } else if elapsed < 2.45 {
      poseProgress = 1
      coachRect = interpolateRect(
        from: largeRect,
        to: miniRect,
        progress: smoothStep(CGFloat((elapsed - 2.0) / 0.45))
      )
      isMini = false
    } else {
      poseProgress = coachLoopProgress(elapsed: elapsed - 2.45)
      coachRect = miniRect
      isMini = true
    }

    let startTemplate = MornixStretchPoseEngine.coachStartTemplate(
      exerciseId: exerciseId,
      side: side
    )
    let targetTemplate = MornixStretchPoseEngine.guideTemplate(
      exerciseId: exerciseId,
      side: side
    )
    let currentTemplate = interpolateTemplate(
      from: startTemplate,
      to: targetTemplate,
      progress: poseProgress
    )
    let converted = Dictionary(uniqueKeysWithValues: currentTemplate.map { joint, point in
      (joint, coachPoint(point, in: coachRect))
    })
    let bodyPath = coachBodyPath(points: converted, isMini: isMini)
    let skeletonPath = UIBezierPath()

    for connection in MornixStretchPoseEngine.skeletonConnections {
      guard let start = converted[connection.0], let end = converted[connection.1] else {
        continue
      }
      skeletonPath.move(to: start)
      skeletonPath.addLine(to: end)
    }

    CATransaction.begin()
    CATransaction.setDisableActions(true)
    let bodyWidth: CGFloat = isMini ? 7.5 : 13
    coachBodyUnderlayLayer.lineWidth = bodyWidth + (isMini ? 3 : 5)
    coachBodyUnderlayLayer.path = bodyPath.cgPath
    coachBodyLayer.lineWidth = bodyWidth
    coachBodyLayer.path = bodyPath.cgPath
    coachSkeletonLayer.lineWidth = isMini ? 1.15 : 1.8
    coachSkeletonLayer.opacity = isMini ? 0.7 : 0.62
    coachSkeletonLayer.path = skeletonPath.cgPath
    CATransaction.commit()
  }

  private func coachLoopProgress(elapsed: CFTimeInterval) -> CGFloat {
    let phase = CGFloat(elapsed.truncatingRemainder(dividingBy: 3.2) / 3.2)

    if phase < 0.48 {
      return 1
    }
    if phase < 0.62 {
      return 1 - smoothStep((phase - 0.48) / 0.14)
    }
    if phase < 0.72 {
      return 0
    }
    if phase < 0.94 {
      return smoothStep((phase - 0.72) / 0.22)
    }
    return 1
  }

  private func interpolateTemplate(
    from start: [MornixStretchJoint: CGPoint],
    to end: [MornixStretchJoint: CGPoint],
    progress: CGFloat
  ) -> [MornixStretchJoint: CGPoint] {
    Dictionary(uniqueKeysWithValues: MornixStretchJoint.allCases.compactMap { joint in
      guard let startPoint = start[joint], let endPoint = end[joint] else {
        return nil
      }
      return (
        joint,
        CGPoint(
          x: startPoint.x + (endPoint.x - startPoint.x) * progress,
          y: startPoint.y + (endPoint.y - startPoint.y) * progress
        )
      )
    })
  }

  private func interpolateRect(
    from start: CGRect,
    to end: CGRect,
    progress: CGFloat
  ) -> CGRect {
    CGRect(
      x: start.minX + (end.minX - start.minX) * progress,
      y: start.minY + (end.minY - start.minY) * progress,
      width: start.width + (end.width - start.width) * progress,
      height: start.height + (end.height - start.height) * progress
    )
  }

  private func coachPoint(_ point: CGPoint, in rect: CGRect) -> CGPoint {
    CGPoint(
      x: rect.minX + point.x * rect.width,
      y: rect.maxY - point.y * rect.height
    )
  }

  private func coachBodyPath(
    points: [MornixStretchJoint: CGPoint],
    isMini: Bool
  ) -> UIBezierPath {
    let path = UIBezierPath()
    let limbConnections: [(MornixStretchJoint, MornixStretchJoint)] = [
      (.leftShoulder, .leftElbow),
      (.leftElbow, .leftWrist),
      (.rightShoulder, .rightElbow),
      (.rightElbow, .rightWrist),
      (.leftHip, .leftKnee),
      (.leftKnee, .leftAnkle),
      (.rightHip, .rightKnee),
      (.rightKnee, .rightAnkle),
      (.nose, .neck),
    ]

    for (startJoint, endJoint) in limbConnections {
      guard let start = points[startJoint], let end = points[endJoint] else {
        continue
      }
      path.move(to: start)
      path.addLine(to: end)
    }

    if
      let leftShoulder = points[.leftShoulder],
      let rightShoulder = points[.rightShoulder],
      let rightHip = points[.rightHip],
      let leftHip = points[.leftHip]
    {
      path.move(to: leftShoulder)
      path.addLine(to: rightShoulder)
      path.addLine(to: rightHip)
      path.addLine(to: leftHip)
      path.close()
    }

    if let nose = points[.nose], let neck = points[.neck] {
      let shoulderWidth: CGFloat
      if let leftShoulder = points[.leftShoulder], let rightShoulder = points[.rightShoulder] {
        shoulderWidth = hypot(
          rightShoulder.x - leftShoulder.x,
          rightShoulder.y - leftShoulder.y
        )
      } else {
        shoulderWidth = isMini ? 20 : 34
      }
      let radius = max(isMini ? 4.5 : 7.5, min(isMini ? 7 : 12, shoulderWidth * 0.34))
      let dx = nose.x - neck.x
      let dy = nose.y - neck.y
      let length = max(1, hypot(dx, dy))
      let center = CGPoint(
        x: nose.x + dx / length * radius * 0.34,
        y: nose.y + dy / length * radius * 0.34
      )
      path.append(UIBezierPath(ovalIn: CGRect(
        x: center.x - radius,
        y: center.y - radius * 1.12,
        width: radius * 2,
        height: radius * 2.24
      )))
    }

    return path
  }

  private func smoothStep(_ value: CGFloat) -> CGFloat {
    let clamped = min(1, max(0, value))
    return clamped * clamped * (3 - 2 * clamped)
  }

  private func resetPoseTracking(restartCoach: Bool) {
    analysisQueue.async { [weak self] in
      guard let self else {
        return
      }
      self.poseState = "SEARCHING"
      self.validFrameCount = 0
      self.invalidFrameCount = 0
      self.smoothedPoints = [:]
      self.lastBodySeenAt = Date.distantPast
      self.lastEventTime = Date.distantPast
    }

    DispatchQueue.main.async { [weak self] in
      guard let self else {
        return
      }
      self.clearCurrentOverlay()
      if restartCoach {
        self.coachAnimationStartedAt = CACurrentMediaTime()
        self.drawCoach(at: self.coachAnimationStartedAt)
      }
    }
  }

  private func clearCurrentOverlay() {
    skeletonLayer.path = nil
    jointLayer.path = nil
  }

  private func emitError(_ message: String) {
    DispatchQueue.main.async { [weak self] in
      self?.onError(["message": message])
    }
  }
}
