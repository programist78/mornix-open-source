const {
  withAppDelegate,
  withPodfile,
  withXcodeProject,
} = require("@expo/config-plugins");

const APP_INTENTS_IMPORTS = `#if canImport(AppIntents) && canImport(AlarmKit) && canImport(MornixAlarm)
import AppIntents
import MornixAlarm
#endif`;

const APP_INTENTS_REGISTRATION = `#if canImport(AppIntents) && canImport(AlarmKit) && canImport(MornixAlarm)
    if #available(iOS 26.0, *) {
      MornixAlarmIntentBridge.register(
        startMission: { alarmID, alarmKitID in
          MornixStartMissionIntent(
            alarmID: alarmID,
            alarmKitID: alarmKitID
          )
        },
        stopToMission: { alarmID, alarmKitID in
          MornixStopToMissionIntent(
            alarmID: alarmID,
            alarmKitID: alarmKitID
          )
        }
      )
    }
#endif`;

const APP_INTENTS_DECLARATIONS = `#if canImport(AppIntents) && canImport(AlarmKit) && canImport(MornixAlarm)
@available(iOS 26.0, *)
struct MornixStartMissionIntent: LiveActivityIntent {
  static var title: LocalizedStringResource = "Start Mission"
  static var description = IntentDescription("Open the Mornix mission flow.")
  static var openAppWhenRun = true

  @Parameter(title: "Alarm ID")
  var alarmID: String

  @Parameter(title: "AlarmKit ID")
  var alarmKitID: String

  init(alarmID: String, alarmKitID: String) {
    self.alarmID = alarmID
    self.alarmKitID = alarmKitID
  }

  init() {
    alarmID = ""
    alarmKitID = ""
  }

  func perform() async throws -> some IntentResult {
    MornixAlarmIntentBridge.handleStartMission(
      alarmID: alarmID,
      alarmKitID: alarmKitID
    )
    return .result()
  }
}

@available(iOS 26.0, *)
struct MornixStopToMissionIntent: LiveActivityIntent {
  static var title: LocalizedStringResource = "Open Mission"
  static var description = IntentDescription("Open the Mornix mission flow after stopping the alarm.")
  static var openAppWhenRun = true

  @Parameter(title: "Alarm ID")
  var alarmID: String

  @Parameter(title: "AlarmKit ID")
  var alarmKitID: String

  init(alarmID: String, alarmKitID: String) {
    self.alarmID = alarmID
    self.alarmKitID = alarmKitID
  }

  init() {
    alarmID = ""
    alarmKitID = ""
  }

  func perform() async throws -> some IntentResult {
    MornixAlarmIntentBridge.handleStopToMission(
      alarmID: alarmID,
      alarmKitID: alarmKitID
    )
    return .result()
  }
}
#endif`;

const LEGACY_PACKAGE_PATTERN =
  /#if canImport\(AppIntents\) && (?:canImport\(AlarmKit\) && )?canImport\(MornixAlarm\)\n@available\(iOS \d+\.\d+, \*\)\nstruct MornixAppIntentsPackage: AppIntentsPackage \{\n[\s\S]*?\n\}\n#endif/;

const APP_TARGET_INTENTS_PATTERN =
  /#if canImport\(AppIntents\) && (?:canImport\(AlarmKit\) && )?canImport\(MornixAlarm\)\n(?:@available\(iOS 26\.0, \*\)\nprivate func mornixMissionURL\(alarmID: String, action: String\) -> URL \{\n[\s\S]*?\n\}\n\n)?@available\(iOS 26\.0, \*\)\nstruct MornixStartMissionIntent: LiveActivityIntent \{\n[\s\S]*?\n@available\(iOS 26\.0, \*\)\nstruct MornixStopToMissionIntent: LiveActivityIntent \{\n[\s\S]*?\n\}\n#endif/;

const APP_INTENTS_IMPORTS_PATTERN =
  /#if canImport\(AppIntents\) && (?:canImport\(AlarmKit\) && )?canImport\(MornixAlarm\)\nimport AppIntents\nimport MornixAlarm\n#endif/;

const APP_INTENTS_REGISTRATION_PATTERN =
  /(?:#if canImport\(AppIntents\) && (?:canImport\(AlarmKit\) && )?canImport\(MornixAlarm\)\n)?    if #available\(iOS 26\.0, \*\) \{\n      MornixAlarmIntentBridge\.register\(\n[\s\S]*?\n    \}\n(?:#endif\n)?/;

module.exports = function withMornixAlarmAppIntents(config) {
  config = withPodfile(config, (config) => {
    const source = config.modResults.contents;
    const marker = "# Keep pod targets compatible with the supported iOS SDK";
    if (source.includes(marker)) return config;

    const postInstall = /(post_install do \|installer\|[\s\S]*?react_native_post_install\([\s\S]*?\n    \)\n)/;
    if (!postInstall.test(source)) {
      throw new Error("Unable to find the React Native post-install hook.");
    }

    const compatibility = String.raw`
    ${marker}
    minimum_ios = Gem::Version.new('15.1')
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build_config|
        value = build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        if value && Gem::Version.correct?(value) && Gem::Version.new(value) < minimum_ios
          build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = minimum_ios.to_s
        end
      end
    end

    # Backport the initializer layout from purchases-ios 5.102.3 for Swift 6.4.
    revenuecat = installer.pod_targets.find { |target| target.root_spec.name == 'RevenueCat' }
    if revenuecat && revenuecat.root_spec.version.to_s == '5.54.0'
      file = installer.sandbox.pod_dir('RevenueCat') + 'Sources/Paywalls/PaywallColor.swift'
      swift = File.read(file)
      extension_start = swift.index('// MARK: - Private constructors')
      initializer = swift[/\n    \/\/\/ "Designated" initializer\n    private init\(stringRepresentation: String, underlyingColor: \(any Sendable\)\?\) \{[^}]+\n    \}\n/]
      if initializer && extension_start && swift.index(initializer) > extension_start
        property = '    fileprivate var _underlyingColor: (any Sendable)?'
        updated = swift.sub(initializer, '').sub(property) { property + "\n" + initializer }
        mode = File.stat(file).mode & 0777
        begin
          File.chmod(mode | 0200, file)
          File.write(file, updated)
        ensure
          File.chmod(mode, file)
        end
      end
    end
`;
    config.modResults.contents = source.replace(postInstall, (_, original) => original + compatibility);
    return config;
  });

  config = withAppDelegate(config, (config) => {
    if (config.modResults.language !== "swift") {
      throw new Error(
        "Mornix Alarm App Intents registration requires a Swift AppDelegate."
      );
    }

    let contents = config.modResults.contents;

    if (APP_INTENTS_IMPORTS_PATTERN.test(contents)) {
      contents = contents.replace(
        APP_INTENTS_IMPORTS_PATTERN,
        APP_INTENTS_IMPORTS
      );
    } else if (!contents.includes("import MornixAlarm")) {
      const importAnchor = "import Expo";

      if (!contents.includes(importAnchor)) {
        throw new Error(
          "Unable to register Mornix Alarm App Intents: Expo import was not found."
        );
      }

      contents = contents.replace(
        importAnchor,
        `${importAnchor}\n${APP_INTENTS_IMPORTS}`
      );
    }

    if (APP_INTENTS_REGISTRATION_PATTERN.test(contents)) {
      contents = contents.replace(
        APP_INTENTS_REGISTRATION_PATTERN,
        `${APP_INTENTS_REGISTRATION}\n`
      );
    } else if (!contents.includes("MornixAlarmIntentBridge.register(")) {
      const registrationAnchor = "    let delegate = ReactNativeDelegate()";

      if (!contents.includes(registrationAnchor)) {
        throw new Error(
          "Unable to register Mornix Alarm intent factories in AppDelegate."
        );
      }

      contents = contents.replace(
        registrationAnchor,
        `${APP_INTENTS_REGISTRATION}\n\n${registrationAnchor}`
      );
    }

    if (APP_TARGET_INTENTS_PATTERN.test(contents)) {
      contents = contents.replace(
        APP_TARGET_INTENTS_PATTERN,
        APP_INTENTS_DECLARATIONS
      );
    } else if (LEGACY_PACKAGE_PATTERN.test(contents)) {
      contents = contents.replace(
        LEGACY_PACKAGE_PATTERN,
        APP_INTENTS_DECLARATIONS
      );
    } else if (!contents.includes("struct MornixStartMissionIntent")) {
      contents = `${contents.trimEnd()}\n\n${APP_INTENTS_DECLARATIONS}\n`;
    }

    config.modResults.contents = contents;
    return config;
  });

  return withXcodeProject(config, (config) => {
    const buildConfigurations =
      config.modResults.pbxXCBuildConfigurationSection();

    for (const [key, buildConfiguration] of Object.entries(
      buildConfigurations
    )) {
      if (key.endsWith("_comment") || buildConfiguration.name !== "Debug") {
        continue;
      }

      // AppIntents resolves app-target Swift types from the main executable.
      // Xcode's Debug Dylib mode moves them into Mornix.debug.dylib instead.
      buildConfiguration.buildSettings.ENABLE_DEBUG_DYLIB = "NO";
    }

    return config;
  });
};
