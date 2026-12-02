const { withPodfile } = require("@expo/config-plugins");

const POD_LINES = [
  "  pod 'AppCheckCore', :modular_headers => true",
  "  pod 'GoogleUtilities', :modular_headers => true",
  "  pod 'RecaptchaInterop', :modular_headers => true",
];

module.exports = function withGoogleSignInModularHeaders(config) {
  return withPodfile(config, (config) => {
    const source = config.modResults.contents;
    const missingPodLines = POD_LINES.filter((line) => !source.includes(line));

    if (missingPodLines.length === 0) {
      return config;
    }

    const useExpoModulesLine = /(\s+use_expo_modules!\n)/;
    if (!useExpoModulesLine.test(source)) {
      throw new Error(
        "Unable to configure Google Sign-In modular headers: use_expo_modules! was not found in the Podfile."
      );
    }

    config.modResults.contents = source.replace(
      useExpoModulesLine,
      `$1${missingPodLines.join("\n")}\n`
    );

    return config;
  });
};
