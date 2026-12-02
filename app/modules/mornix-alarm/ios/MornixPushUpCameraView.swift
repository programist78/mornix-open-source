import AVFoundation
import ExpoModulesCore
import ImageIO
import UIKit
import Vision

public final class MornixPushUpCameraView: ExpoView, AVCaptureVideoDataOutputSampleBufferDelegate {
  public let onBodyStateChange = EventDispatcher()
  public let onRepCountChange = EventDispatcher()
  public let onCompleted = EventDispatcher()
  public let onError = EventDispatcher()

  public var targetCount = 15 {
    didSet {
      if repCount >= targetCount {
        completeSession()
      }
    }
  }

  private let session = AVCaptureSession()
  private let analysisQueue = DispatchQueue(label: "com.mornix.pose.analysis")
  private let sessionQueue = DispatchQueue(label: "com.mornix.pose.session")
  private let videoOutput = AVCaptureVideoDataOutput()
  private var previewLayer: AVCaptureVideoPreviewLayer?
  private var isConfigured = false
  private var isActive = false
  private var analysisStartDate = Date.distantFuture
  private var lastAnalysisTime = Date.distantPast
  private var lastBodySeenAt = Date.distantPast
  private var state = "WAITING_FOR_BODY"
  private var repCount = 0
  private var topBaselineY: CGFloat?
  private var calibrationSamples: [CGFloat] = []

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .black
    clipsToBounds = true
  }

  deinit {
    isActive = false
    videoOutput.setSampleBufferDelegate(nil, queue: nil)
    stopSession()
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    previewLayer?.frame = bounds
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()

    if window == nil {
      stopSession()
      return
    }

    startSession()
  }

  private func startSession() {
    sessionQueue.async { [weak self] in
      guard let self else {
        return
      }

      do {
        self.isActive = true

        if !self.isConfigured {
          try self.configureSession()
        }

        if !self.session.isRunning {
          self.analysisStartDate = Date().addingTimeInterval(0.8)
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

  private func configureSession() throws {
    guard AVCaptureDevice.authorizationStatus(for: .video) == .authorized else {
      throw NSError(
        domain: "MornixPose",
        code: 401,
        userInfo: [
          NSLocalizedDescriptionKey: "Camera permission is required"
        ]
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

    session.inputs.forEach { input in
      session.removeInput(input)
    }

    session.outputs.forEach { output in
      session.removeOutput(output)
    }

    guard let camera = AVCaptureDevice.default(
      .builtInWideAngleCamera,
      for: .video,
      position: .front
    ) else {
      throw NSError(
        domain: "MornixPose",
        code: 404,
        userInfo: [
          NSLocalizedDescriptionKey: "Front camera is unavailable"
        ]
      )
    }

    let input = try AVCaptureDeviceInput(device: camera)

    if session.canAddInput(input) {
      session.addInput(input)
    } else {
      throw NSError(
        domain: "MornixPose",
        code: 500,
        userInfo: [
          NSLocalizedDescriptionKey: "Could not add front camera input"
        ]
      )
    }

    videoOutput.alwaysDiscardsLateVideoFrames = true
    videoOutput.videoSettings = [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA
    ]
    videoOutput.setSampleBufferDelegate(self, queue: analysisQueue)

    if session.canAddOutput(videoOutput) {
      session.addOutput(videoOutput)
    } else {
      throw NSError(
        domain: "MornixPose",
        code: 500,
        userInfo: [
          NSLocalizedDescriptionKey: "Could not add camera output"
        ]
      )
    }

    session.commitConfiguration()
    didCommitConfiguration = true

    if let connection = videoOutput.connection(with: .video) {
      if connection.isVideoMirroringSupported {
        connection.automaticallyAdjustsVideoMirroring = false
        connection.isVideoMirrored = true
      }

      if connection.isVideoOrientationSupported {
        connection.videoOrientation = .portrait
      }
    }

    DispatchQueue.main.async { [weak self] in
      guard let self else {
        return
      }

      let previewLayer = AVCaptureVideoPreviewLayer(session: self.session)
      previewLayer.videoGravity = .resizeAspectFill
      previewLayer.frame = self.bounds

      if let connection = previewLayer.connection {
        if connection.isVideoMirroringSupported {
          connection.automaticallyAdjustsVideoMirroring = false
          connection.isVideoMirrored = true
        }

        if connection.isVideoOrientationSupported {
          connection.videoOrientation = .portrait
        }
      }

      self.previewLayer?.removeFromSuperlayer()
      self.layer.insertSublayer(previewLayer, at: 0)
      self.previewLayer = previewLayer
    }

    isConfigured = true
  }

  public func captureOutput(
    _ output: AVCaptureOutput,
    didOutput sampleBuffer: CMSampleBuffer,
    from connection: AVCaptureConnection
  ) {
    guard isActive else {
      return
    }

    let now = Date()

    guard now >= analysisStartDate, now.timeIntervalSince(lastAnalysisTime) >= 0.22 else {
      return
    }

    lastAnalysisTime = now

    autoreleasepool {
      let request = VNDetectHumanBodyPoseRequest()
      let handler = VNImageRequestHandler(
        cmSampleBuffer: sampleBuffer,
        orientation: .leftMirrored,
        options: [:]
      )

      do {
        try handler.perform([request])

        guard let observation = request.results?.first else {
          handleBodyLost(now: now)
          return
        }

        try handleObservation(observation, now: now)
      } catch {
        emitError(error.localizedDescription)
      }
    }
  }

  private func handleObservation(
    _ observation: VNHumanBodyPoseObservation,
    now: Date
  ) throws {
    let points = try observation.recognizedPoints(.all)

    guard
      let leftShoulder = validPoint(points[.leftShoulder]),
      let rightShoulder = validPoint(points[.rightShoulder]),
      let leftElbow = validPoint(points[.leftElbow]),
      let rightElbow = validPoint(points[.rightElbow]),
      let leftWrist = validPoint(points[.leftWrist]),
      let rightWrist = validPoint(points[.rightWrist]),
      let leftHip = validPoint(points[.leftHip]),
      let rightHip = validPoint(points[.rightHip])
    else {
      handleBodyLost(now: now)
      return
    }

    lastBodySeenAt = now

    let shoulderY = (leftShoulder.location.y + rightShoulder.location.y) / 2
    let wristY = (leftWrist.location.y + rightWrist.location.y) / 2
    let hipY = (leftHip.location.y + rightHip.location.y) / 2
    let elbowY = (leftElbow.location.y + rightElbow.location.y) / 2

    if state == "WAITING_FOR_BODY" {
      calibrationSamples = []
      topBaselineY = nil
      setState("CALIBRATING_TOP")
    }

    if state == "CALIBRATING_TOP" {
      calibrationSamples.append(shoulderY)

      if calibrationSamples.count >= 8 {
        topBaselineY = calibrationSamples.reduce(0, +) / CGFloat(calibrationSamples.count)
        setState("READY_UP")
      }

      return
    }

    guard let topBaselineY else {
      setState("CALIBRATING_TOP")
      return
    }

    let shoulderDrop = topBaselineY - shoulderY
    let elbowsBelowShoulders = elbowY < shoulderY - 0.02
    let handsBelowShoulders = wristY < shoulderY - 0.08
    let hipsVisibleBelowShoulders = hipY < shoulderY - 0.05
    let downDetected = shoulderDrop > 0.075 && elbowsBelowShoulders && handsBelowShoulders
    let upDetected = shoulderDrop < 0.035 && hipsVisibleBelowShoulders

    if state == "READY_UP" && downDetected {
      setState("DOWN")
      return
    }

    if state == "DOWN" && upDetected {
      repCount += 1
      emitRepCount()

      if repCount >= targetCount {
        completeSession()
        return
      }

      setState("READY_UP")
    }
  }

  private func validPoint(_ point: VNRecognizedPoint?) -> VNRecognizedPoint? {
    guard let point, point.confidence >= 0.5 else {
      return nil
    }

    return point
  }

  private func handleBodyLost(now: Date) {
    if now.timeIntervalSince(lastBodySeenAt) > 1.0 && state != "WAITING_FOR_BODY" {
      setState("WAITING_FOR_BODY")
    }
  }

  private func setState(_ nextState: String) {
    guard state != nextState else {
      return
    }

    state = nextState

    DispatchQueue.main.async { [weak self] in
      guard let self else {
        return
      }

      self.onBodyStateChange([
        "state": nextState
      ])
    }
  }

  private func emitRepCount() {
    let count = repCount
    let target = targetCount

    DispatchQueue.main.async { [weak self] in
      guard let self else {
        return
      }

      self.onRepCountChange([
        "count": count,
        "targetCount": target
      ])
    }
  }

  private func completeSession() {
    guard state != "COMPLETED" else {
      return
    }

    setState("COMPLETED")

    let count = repCount
    let target = targetCount

    DispatchQueue.main.async { [weak self] in
      guard let self else {
        return
      }

      self.onCompleted([
        "count": count,
        "targetCount": target
      ])
    }

    stopSession()
  }

  private func emitError(_ message: String) {
    DispatchQueue.main.async { [weak self] in
      guard let self else {
        return
      }

      self.onError([
        "message": message
      ])
    }
  }
}
