import ExpoModulesCore
import Foundation
import AVFoundation
import OSLog
import UIKit
import UserNotifications

#if canImport(AppIntents)
import AppIntents
#endif

#if canImport(AlarmKit)
import ActivityKit
import AlarmKit
import SwiftUI
#endif

private let alarmKitIntentLogger = Logger(
  subsystem: "com.mornix",
  category: "AlarmKitIntent"
)

private enum PendingAlarmKitActionStore {
  private static let key = "mornix:pending-alarmkit-action:v1"

  static func write(alarmId: String, action: String) {
    let payload: [String: Any] = [
      "alarmId": alarmId,
      "action": action,
      "createdAtISO": ISO8601DateFormatter().string(from: Date()),
    ]

    UserDefaults.standard.set(payload, forKey: key)
    UserDefaults.standard.synchronize()
  }

  static func consume() -> [String: Any]? {
    guard let payload = UserDefaults.standard.dictionary(forKey: key) else {
      return nil
    }

    UserDefaults.standard.removeObject(forKey: key)
    UserDefaults.standard.synchronize()
    return payload
  }
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
private struct MornixAlarmKitMetadata: AlarmMetadata {
  let appAlarmId: String
  let soundName: String
}

@available(iOS 26.0, *)
private func stopAlarmKitAlertIfPossible(alarmKitID: String) {
  guard let alarmKitUUID = UUID(uuidString: alarmKitID) else {
    alarmKitIntentLogger.error("Cannot stop AlarmKit alert: invalid id \(alarmKitID, privacy: .public)")
    return
  }

  do {
    try AlarmManager.shared.stop(id: alarmKitUUID)
    alarmKitIntentLogger.info("Stopped AlarmKit alert \(alarmKitID, privacy: .public)")
  } catch {
    alarmKitIntentLogger.error(
      "Failed to stop AlarmKit alert \(alarmKitID, privacy: .public): \(error.localizedDescription, privacy: .public)"
    )
  }
}

@available(iOS 26.0, *)
public enum MornixAlarmIntentBridge {
  public typealias IntentFactory = (
    _ alarmID: String,
    _ alarmKitID: String
  ) -> any LiveActivityIntent

  private static var startMissionFactory: IntentFactory?
  private static var stopToMissionFactory: IntentFactory?

  public static func register(
    startMission: @escaping IntentFactory,
    stopToMission: @escaping IntentFactory
  ) {
    startMissionFactory = startMission
    stopToMissionFactory = stopToMission
    alarmKitIntentLogger.info("Registered app-target AlarmKit intent factories")
  }

  static func makeStartMissionIntent(
    alarmID: String,
    alarmKitID: String
  ) -> (any LiveActivityIntent)? {
    startMissionFactory?(alarmID, alarmKitID)
  }

  static func makeStopToMissionIntent(
    alarmID: String,
    alarmKitID: String
  ) -> (any LiveActivityIntent)? {
    stopToMissionFactory?(alarmID, alarmKitID)
  }

  public static func handleStartMission(
    alarmID: String,
    alarmKitID: String
  ) {
    handle(alarmID: alarmID, alarmKitID: alarmKitID, action: "startMission")
  }

  public static func handleStopToMission(
    alarmID: String,
    alarmKitID: String
  ) {
    handle(alarmID: alarmID, alarmKitID: alarmKitID, action: "stopToMission")
  }

  private static func handle(
    alarmID: String,
    alarmKitID: String,
    action: String
  ) {
    alarmKitIntentLogger.info(
      "App-target intent invoked for alarm \(alarmID, privacy: .public), action \(action, privacy: .public)"
    )
    PendingAlarmKitActionStore.write(alarmId: alarmID, action: action)
    alarmKitIntentLogger.info(
      "Stored \(action, privacy: .public) action for alarm \(alarmID, privacy: .public)"
    )
    stopAlarmKitAlertIfPossible(alarmKitID: alarmKitID)
  }
}
#endif

public class MornixAlarmModule: Module {
  private var player: AVAudioPlayer?
  private var pendingAlarmId: String?
  private var shutdownWarningTask: UIBackgroundTaskIdentifier = .invalid
  private var shutdownWarningCancellationWorkItem: DispatchWorkItem?
  private var shutdownWarningConfiguration: ShutdownWarningConfiguration?

  private struct ShutdownWarningConfiguration {
    let identifier: String
    let title: String
    let body: String
    let delaySeconds: Double
    let isEnabled: Bool
  }

  public func definition() -> ModuleDefinition {
    Name("MornixAlarm")

    AsyncFunction("getPermissionAsync") {
      return Self.currentAlarmKitPermissionSnapshot()
    }

    AsyncFunction("requestPermissionAsync") { () async throws in
      return try await Self.requestAlarmKitPermissionSnapshot()
    }

    AsyncFunction("isAlarmKitAvailable") {
      return Self.isNativeAlarmKitAvailable()
    }

    AsyncFunction("getAlarmKitAuthorizationStatus") {
      let snapshot = Self.currentAlarmKitPermissionSnapshot()
      return snapshot["status"] as? String ?? "unavailable"
    }

    AsyncFunction("requestAlarmKitAuthorization") { () async throws in
      let snapshot = try await Self.requestAlarmKitPermissionSnapshot()
      return snapshot["status"] as? String ?? "unavailable"
    }

    AsyncFunction("scheduleAlarmKit") { (input: [String: Any]) async throws in
      return try await Self.scheduleAlarmKit(input: input)
    }

    AsyncFunction("cancelAlarmKit") { (alarmKitId: String) in
      try Self.cancelAlarmKit(alarmKitId: alarmKitId)
    }

    AsyncFunction("stopAlarmKit") { (alarmKitId: String) in
      try Self.stopAlarmKit(alarmKitId: alarmKitId)
    }

    AsyncFunction("listAlarmKitAlarms") {
      return try Self.listAlarmKitAlarms()
    }

    AsyncFunction("consumePendingAlarmKitAction") {
      return PendingAlarmKitActionStore.consume()
    }

    AsyncFunction("configureAudioSession") {
      try self.configureAudioSession()
    }

    AsyncFunction("prepareAlarmSound") { (soundName: String) in
      try self.prepareAlarmSound(soundName: soundName)
    }

    AsyncFunction("prepareAlarmSoundFromUri") { (soundName: String, soundUri: String) in
      try self.prepareAlarmSound(soundName: soundName, soundUri: soundUri)
    }

    AsyncFunction("scheduleNativePlayback") {
      (alarmId: String, fireTimestampMs: Double, soundName: String) in

      try self.prepareAlarmSound(soundName: soundName)

      let nowMs = Date().timeIntervalSince1970 * 1000
      let delaySeconds = max(0, (fireTimestampMs - nowMs) / 1000)

      try self.schedulePlayback(
        alarmId: alarmId,
        delaySeconds: delaySeconds
      )
    }

    AsyncFunction("scheduleNativePlaybackFromUri") {
      (alarmId: String, fireTimestampMs: Double, soundName: String, soundUri: String) in

      try self.prepareAlarmSound(soundName: soundName, soundUri: soundUri)

      let nowMs = Date().timeIntervalSince1970 * 1000
      let delaySeconds = max(0, (fireTimestampMs - nowMs) / 1000)

      try self.schedulePlayback(
        alarmId: alarmId,
        delaySeconds: delaySeconds
      )
    }

    AsyncFunction("stopAlarm") {
      self.stopAlarm()
    }

    AsyncFunction("scheduleShutdownWarning") {
      (identifier: String, title: String, body: String, delaySeconds: Double) in

      self.configureShutdownWarning(
        identifier: identifier,
        title: title,
        body: body,
        delaySeconds: delaySeconds,
        isEnabled: true
      )
    }

    AsyncFunction("configureShutdownWarning") {
      (
        identifier: String,
        title: String,
        body: String,
        delaySeconds: Double,
        isEnabled: Bool
      ) in

      self.configureShutdownWarning(
        identifier: identifier,
        title: title,
        body: body,
        delaySeconds: delaySeconds,
        isEnabled: isEnabled
      )
    }

    AsyncFunction("cancelShutdownWarning") { (identifier: String) in
      self.cancelShutdownWarning(identifier: identifier)
    }

    AsyncFunction("getPendingAlarmId") {
      return self.pendingAlarmId
    }

    OnAppEntersBackground {
      self.scheduleConfiguredShutdownWarning()
    }

    OnAppBecomesActive {
      self.cancelConfiguredShutdownWarning()
    }
  }

  private static func isNativeAlarmKitAvailable() -> Bool {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      return true
    }
    #endif

    return false
  }

  private static func currentAlarmKitPermissionSnapshot() -> [String: Any] {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      return alarmKitPermissionSnapshot(for: AlarmManager.shared.authorizationState)
    }
    #endif

    return unavailableAlarmKitPermissionSnapshot()
  }

  private static func requestAlarmKitPermissionSnapshot() async throws -> [String: Any] {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      let state = try await AlarmManager.shared.requestAuthorization()
      return alarmKitPermissionSnapshot(for: state)
    }
    #endif

    return unavailableAlarmKitPermissionSnapshot()
  }

  private static func scheduleAlarmKit(
    input: [String: Any]
  ) async throws -> [String: Any] {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      return try await scheduleAlarmKitOnSupportedOS(input: input)
    }
    #endif

    throw alarmKitUnavailableError()
  }

  private static func cancelAlarmKit(alarmKitId: String) throws {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      let id = try alarmKitUUID(from: alarmKitId)
      try AlarmManager.shared.cancel(id: id)
      return
    }
    #endif

    throw alarmKitUnavailableError()
  }

  private static func stopAlarmKit(alarmKitId: String) throws {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      let id = try alarmKitUUID(from: alarmKitId)
      try AlarmManager.shared.stop(id: id)
      return
    }
    #endif

    throw alarmKitUnavailableError()
  }

  private static func listAlarmKitAlarms() throws -> [[String: Any]] {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      return try AlarmManager.shared.alarms.map { alarm in
        [
          "alarmKitId": alarm.id.uuidString,
          "state": stateString(alarm.state),
        ]
      }
    }
    #endif

    return []
  }

  private static func unavailableAlarmKitPermissionSnapshot() -> [String: Any] {
    [
      "status": "unavailable",
      "granted": false,
      "canAskAgain": false,
    ]
  }

  private static func alarmKitUnavailableError() -> NSError {
    NSError(
      domain: "MornixAlarm",
      code: 501,
      userInfo: [
        NSLocalizedDescriptionKey: "AlarmKit is unavailable on this device."
      ]
    )
  }

  private static func alarmKitInvalidIdError(_ alarmKitId: String) -> NSError {
    NSError(
      domain: "MornixAlarm",
      code: 400,
      userInfo: [
        NSLocalizedDescriptionKey: "Invalid AlarmKit id: \(alarmKitId)"
      ]
    )
  }

  private static func alarmKitUUID(from alarmKitId: String) throws -> UUID {
    guard let id = UUID(uuidString: alarmKitId) else {
      throw alarmKitInvalidIdError(alarmKitId)
    }

    return id
  }

  #if canImport(AlarmKit)
  @available(iOS 26.0, *)
  private static func alarmKitPermissionSnapshot(
    for state: AlarmManager.AuthorizationState
  ) -> [String: Any] {
    let status = alarmKitAuthorizationStatusString(state)

    return [
      "status": status,
      "granted": status == "granted",
      "canAskAgain": status == "undetermined",
    ]
  }

  @available(iOS 26.0, *)
  private static func alarmKitAuthorizationStatusString(
    _ state: AlarmManager.AuthorizationState
  ) -> String {
    switch state {
    case .authorized:
      return "granted"
    case .denied:
      return "denied"
    case .notDetermined:
      return "undetermined"
    @unknown default:
      return "unavailable"
    }
  }

  @available(iOS 26.0, *)
  private static func scheduleAlarmKitOnSupportedOS(
    input: [String: Any]
  ) async throws -> [String: Any] {
    guard AlarmManager.shared.authorizationState == .authorized else {
      throw NSError(
        domain: "MornixAlarm",
        code: 403,
        userInfo: [
          NSLocalizedDescriptionKey: "AlarmKit permission is not granted."
        ]
      )
    }

    let appAlarmId = try requiredString(input, key: "appAlarmId")
    let title = stringValue(input["title"]) ?? "Wake up"
    let soundName = stringValue(input["soundName"]) ?? "CLASSIC"
    let hour = try requiredInt(input, key: "hour")
    let minute = try requiredInt(input, key: "minute")
    let fireTimestampMs = doubleValue(input["fireTimestampMs"])
    let alarmKitId = uuidValue(input["alarmKitId"]) ?? UUID()

    let schedule = try scheduleFromInput(
      input,
      hour: hour,
      minute: minute,
      fireTimestampMs: fireTimestampMs
    )

    let titleResource = LocalizedStringResource(stringLiteral: title)
    let startButton = AlarmButton(
      text: "Start Mission",
      textColor: .white,
      systemImageName: "arrow.right.circle.fill"
    )
    let stopButton = AlarmButton(
      text: "Stop",
      textColor: .white,
      systemImageName: "stop.circle.fill"
    )
    let alert = AlarmPresentation.Alert(
      title: titleResource,
      stopButton: stopButton,
      secondaryButton: startButton,
      secondaryButtonBehavior: .custom
    )

    let attributes = AlarmAttributes(
      presentation: AlarmPresentation(alert: alert),
      metadata: MornixAlarmKitMetadata(
        appAlarmId: appAlarmId,
        soundName: soundName
      ),
      tintColor: Color(red: 1, green: 90.0 / 255.0, blue: 31.0 / 255.0)
    )
    guard
      let stopIntent = MornixAlarmIntentBridge.makeStopToMissionIntent(
        alarmID: appAlarmId,
        alarmKitID: alarmKitId.uuidString
      ),
      let startMissionIntent = MornixAlarmIntentBridge.makeStartMissionIntent(
        alarmID: appAlarmId,
        alarmKitID: alarmKitId.uuidString
      )
    else {
      throw NSError(
        domain: "MornixAlarm",
        code: 500,
        userInfo: [
          NSLocalizedDescriptionKey: "AlarmKit app intents are not registered."
        ]
      )
    }
    let configuration = AlarmManager.AlarmConfiguration.alarm(
      schedule: schedule,
      attributes: attributes,
      stopIntent: stopIntent,
      secondaryIntent: startMissionIntent,
      sound: alertSound(for: soundName)
    )

    _ = try await AlarmManager.shared.schedule(
      id: alarmKitId,
      configuration: configuration
    )

    return [
      "alarmKitId": alarmKitId.uuidString,
      "nextFireDateISO": input["nextFireDateISO"] ?? NSNull(),
    ]
  }

  @available(iOS 26.0, *)
  private static func scheduleFromInput(
    _ input: [String: Any],
    hour: Int,
    minute: Int,
    fireTimestampMs: Double?
  ) throws -> Alarm.Schedule {
    let repeatDays = (input["repeatDays"] as? [Any] ?? [])
      .compactMap(intValue)
      .compactMap(weekday)

    if !repeatDays.isEmpty {
      return .relative(
        .init(
          time: .init(hour: hour, minute: minute),
          repeats: .weekly(repeatDays)
        )
      )
    }

    guard let fireTimestampMs else {
      throw NSError(
        domain: "MornixAlarm",
        code: 400,
        userInfo: [
          NSLocalizedDescriptionKey: "fireTimestampMs is required for one-time AlarmKit alarms."
        ]
      )
    }

    return .fixed(Date(timeIntervalSince1970: fireTimestampMs / 1000))
  }

  private static func requiredString(
    _ input: [String: Any],
    key: String
  ) throws -> String {
    guard let value = stringValue(input[key]), !value.isEmpty else {
      throw NSError(
        domain: "MornixAlarm",
        code: 400,
        userInfo: [
          NSLocalizedDescriptionKey: "\(key) is required."
        ]
      )
    }

    return value
  }

  private static func requiredInt(
    _ input: [String: Any],
    key: String
  ) throws -> Int {
    guard let value = intValue(input[key]) else {
      throw NSError(
        domain: "MornixAlarm",
        code: 400,
        userInfo: [
          NSLocalizedDescriptionKey: "\(key) is required."
        ]
      )
    }

    return value
  }

  private static func stringValue(_ value: Any?) -> String? {
    if value is NSNull {
      return nil
    }

    return value as? String
  }

  private static func intValue(_ value: Any?) -> Int? {
    if value is NSNull {
      return nil
    }

    if let value = value as? Int {
      return value
    }

    if let value = value as? NSNumber {
      return value.intValue
    }

    return nil
  }

  private static func doubleValue(_ value: Any?) -> Double? {
    if value is NSNull {
      return nil
    }

    if let value = value as? Double {
      return value
    }

    if let value = value as? NSNumber {
      return value.doubleValue
    }

    return nil
  }

  private static func uuidValue(_ value: Any?) -> UUID? {
    guard let rawValue = stringValue(value) else {
      return nil
    }

    return UUID(uuidString: rawValue)
  }

  @available(iOS 26.0, *)
  private static func weekday(_ dayIndex: Int) -> Locale.Weekday? {
    switch dayIndex {
    case 0:
      return .sunday
    case 1:
      return .monday
    case 2:
      return .tuesday
    case 3:
      return .wednesday
    case 4:
      return .thursday
    case 5:
      return .friday
    case 6:
      return .saturday
    default:
      return nil
    }
  }

  @available(iOS 26.0, *)
  private static func alertSound(
    for soundName: String
  ) -> AlertConfiguration.AlertSound {
    if shouldUseDefaultAlarmKitSound() {
      return .default
    }

    switch soundName {
    case "EMERGENCY_SIREN":
      return .named("emergency_siren.wav")
    case "GET_UP":
      return .named("get_up.wav")
    case "HAPPY_WAKE":
      return .named("happy_wake.wav")
    case "MISSION_START":
      return .named("mission_start.wav")
    case "SOFT_MORNING":
      return .named("soft_morning.wav")
    case "CLASSIC":
      fallthrough
    default:
      return .named("classic.wav")
    }
  }

  @available(iOS 26.0, *)
  private static func shouldUseDefaultAlarmKitSound() -> Bool {
    #if targetEnvironment(simulator)
    return true
    #else
    if #available(iOS 26.1, *) {
      return false
    }

    return true
    #endif
  }

  @available(iOS 26.0, *)
  private static func stateString(_ state: Alarm.State) -> String {
    switch state {
    case .scheduled:
      return "scheduled"
    case .countdown:
      return "countdown"
    case .paused:
      return "paused"
    case .alerting:
      return "alerting"
    @unknown default:
      return "unknown"
    }
  }
  #endif

  private func configureAudioSession() throws {
    let session = AVAudioSession.sharedInstance()

    try session.setCategory(
      .playback,
      mode: .default,
      options: []
    )

    try session.setActive(true)
  }

  private func prepareAlarmSound(soundName: String, soundUri: String? = nil) throws {
    try configureAudioSession()

    guard let url = findSoundURL(soundName: soundName, soundUri: soundUri) else {
      throw NSError(
        domain: "MornixAlarm",
        code: 404,
        userInfo: [
          NSLocalizedDescriptionKey: "Sound file not found: \(soundName).mp3"
        ]
      )
    }

    player?.stop()

    let audioPlayer = try AVAudioPlayer(contentsOf: url)
    audioPlayer.numberOfLoops = -1
    audioPlayer.volume = 1.0
    audioPlayer.prepareToPlay()

    self.player = audioPlayer
  }

  private func schedulePlayback(
    alarmId: String,
    delaySeconds: TimeInterval
  ) throws {
    guard let player = self.player else {
      throw NSError(
        domain: "MornixAlarm",
        code: 500,
        userInfo: [
          NSLocalizedDescriptionKey: "Audio player is not prepared"
        ]
      )
    }

    self.pendingAlarmId = alarmId

    let deviceFireTime = player.deviceCurrentTime + delaySeconds
    player.play(atTime: deviceFireTime)
  }

  private func stopAlarm() {
    player?.stop()
    player?.currentTime = 0
    pendingAlarmId = nil
  }

  private func configureShutdownWarning(
    identifier: String,
    title: String,
    body: String,
    delaySeconds: Double,
    isEnabled: Bool
  ) {
    runOnMain { [weak self] in
      self?.configureShutdownWarningOnMain(
        identifier: identifier,
        title: title,
        body: body,
        delaySeconds: delaySeconds,
        isEnabled: isEnabled
      )
    }
  }

  private func configureShutdownWarningOnMain(
    identifier: String,
    title: String,
    body: String,
    delaySeconds: Double,
    isEnabled: Bool
  ) {
    shutdownWarningConfiguration = ShutdownWarningConfiguration(
      identifier: identifier,
      title: title,
      body: body,
      delaySeconds: delaySeconds,
      isEnabled: isEnabled
    )

    if !isEnabled {
      cancelPendingShutdownWarning(identifier: identifier)
      return
    }

    if UIApplication.shared.applicationState == .active {
      cancelPendingShutdownWarning(identifier: identifier)
      return
    }

    scheduleConfiguredShutdownWarningOnMain()
  }

  private func scheduleConfiguredShutdownWarning() {
    runOnMain { [weak self] in
      self?.scheduleConfiguredShutdownWarningOnMain()
    }
  }

  private func scheduleConfiguredShutdownWarningOnMain() {
    guard
      let configuration = shutdownWarningConfiguration,
      configuration.isEnabled
    else {
      return
    }

    schedulePendingShutdownWarning(configuration: configuration)
  }

  private func schedulePendingShutdownWarning(
    configuration: ShutdownWarningConfiguration
  ) {
    cancelPendingShutdownWarning(identifier: configuration.identifier)

    let content = UNMutableNotificationContent()
    content.title = configuration.title
    content.body = configuration.body
    content.sound = .default
    content.userInfo = [
      "type": "shutdown-warning"
    ]

    if #available(iOS 15.0, *) {
      content.interruptionLevel = .timeSensitive
    }

    let trigger = UNTimeIntervalNotificationTrigger(
      timeInterval: max(2, configuration.delaySeconds + 1),
      repeats: false
    )
    let request = UNNotificationRequest(
      identifier: configuration.identifier,
      content: content,
      trigger: trigger
    )

    shutdownWarningTask = UIApplication.shared.beginBackgroundTask(
      withName: "MornixShutdownWarning"
    ) { [weak self] in
      self?.runOnMain {
        self?.cancelPendingShutdownWarning(identifier: configuration.identifier)
      }
    }

    UNUserNotificationCenter.current().add(request) { [weak self] _ in
      self?.runOnMain { [weak self] in
        self?.scheduleShutdownWarningCancellation(configuration: configuration)
      }
    }
  }

  private func scheduleShutdownWarningCancellation(
    configuration: ShutdownWarningConfiguration
  ) {
    let cancellationWorkItem = DispatchWorkItem { [weak self] in
      self?.cancelPendingShutdownWarning(identifier: configuration.identifier)
    }

    shutdownWarningCancellationWorkItem = cancellationWorkItem

    DispatchQueue.main.asyncAfter(
      deadline: .now() + max(1, configuration.delaySeconds),
      execute: cancellationWorkItem
    )
  }

  private func cancelShutdownWarning(identifier: String) {
    runOnMain { [weak self] in
      self?.cancelShutdownWarningOnMain(identifier: identifier)
    }
  }

  private func cancelShutdownWarningOnMain(identifier: String) {
    if shutdownWarningConfiguration?.identifier == identifier {
      shutdownWarningConfiguration = nil
    }

    cancelPendingShutdownWarning(identifier: identifier)
  }

  private func cancelConfiguredShutdownWarning() {
    runOnMain { [weak self] in
      self?.cancelConfiguredShutdownWarningOnMain()
    }
  }

  private func cancelConfiguredShutdownWarningOnMain() {
    guard let identifier = shutdownWarningConfiguration?.identifier else {
      return
    }

    cancelPendingShutdownWarning(identifier: identifier)
  }

  private func cancelPendingShutdownWarning(identifier: String) {
    shutdownWarningCancellationWorkItem?.cancel()
    shutdownWarningCancellationWorkItem = nil

    UNUserNotificationCenter.current().removePendingNotificationRequests(
      withIdentifiers: [identifier]
    )

    endShutdownWarningTask()
  }

  private func runOnMain(_ block: @escaping () -> Void) {
    if Thread.isMainThread {
      block()
      return
    }

    DispatchQueue.main.async(execute: block)
  }

  private func endShutdownWarningTask() {
    guard shutdownWarningTask != .invalid else {
      return
    }

    UIApplication.shared.endBackgroundTask(shutdownWarningTask)
    shutdownWarningTask = .invalid
  }

  private func findSoundURL(soundName: String, soundUri: String? = nil) -> URL? {
    if let soundUri = soundUri {
      if
        let uriURL = URL(string: soundUri),
        uriURL.isFileURL,
        FileManager.default.fileExists(atPath: uriURL.path)
      {
        return uriURL
      }

      if FileManager.default.fileExists(atPath: soundUri) {
        return URL(fileURLWithPath: soundUri)
      }
    }

    if let url = Bundle.main.url(
      forResource: soundName,
      withExtension: "mp3"
    ) {
      return url
    }

    let expectedFileName = "\(soundName).mp3"
    let bundles = Bundle.allBundles + Bundle.allFrameworks

    for bundle in bundles {
      if let url = bundle.url(forResource: soundName, withExtension: "mp3") {
        return url
      }

      guard let resourceURL = bundle.resourceURL else {
        continue
      }

      let enumerator = FileManager.default.enumerator(
        at: resourceURL,
        includingPropertiesForKeys: nil
      )

      while let fileURL = enumerator?.nextObject() as? URL {
        if fileURL.lastPathComponent == expectedFileName {
          return fileURL
        }
      }
    }

    return nil
  }
}
