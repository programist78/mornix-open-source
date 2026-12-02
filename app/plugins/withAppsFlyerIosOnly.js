const withAppsFlyerIos = require("react-native-appsflyer/expo/withAppsFlyerIos");

module.exports = function withAppsFlyerIosOnly(
  config,
  {
    shouldUseStrictMode = false,
    shouldUsePurchaseConnector = false,
  } = {}
) {
  return withAppsFlyerIos(config, {
    shouldUseStrictMode,
    shouldUsePurchaseConnector,
  });
};
