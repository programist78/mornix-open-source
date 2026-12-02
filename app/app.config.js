module.exports = ({ config }) => {
  const plugins = [...(config.plugins ?? [])];
  const googleScheme = process.env.MORNIX_GOOGLE_IOS_URL_SCHEME;
  const googleServicesFile = process.env.MORNIX_ANDROID_GOOGLE_SERVICES_FILE;
  const sentryOrganization = process.env.MORNIX_SENTRY_ORGANIZATION;
  const sentryProject = process.env.MORNIX_SENTRY_PROJECT;
  const easProjectId = process.env.MORNIX_EAS_PROJECT_ID;

  if (googleScheme) {
    plugins.push([
      "@react-native-google-signin/google-signin",
      { iosUrlScheme: googleScheme },
    ]);
  }

  if (sentryOrganization && sentryProject) {
    plugins.push([
      "@sentry/react-native",
      { organization: sentryOrganization, project: sentryProject },
    ]);
  }

  return {
    ...config,
    scheme: process.env.MORNIX_APP_SCHEME || config.scheme,
    ios: {
      ...config.ios,
      bundleIdentifier:
        process.env.MORNIX_IOS_BUNDLE_IDENTIFIER || config.ios.bundleIdentifier,
    },
    android: {
      ...config.android,
      package: process.env.MORNIX_ANDROID_PACKAGE || config.android.package,
      ...(googleServicesFile && { googleServicesFile }),
    },
    plugins,
    extra: {
      ...config.extra,
      ...(easProjectId && { eas: { projectId: easProjectId } }),
    },
  };
};
