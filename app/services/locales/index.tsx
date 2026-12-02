import { i18n } from "@/const/translations";
import { translations } from "@/const/translations/locales";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Localization from "expo-localization";

const LOCALE_KEY = "locale";

// Get supported locales from translations object
const supportedLocales = Object.keys(translations);

// Map device locales to app locales
const localeMap: Record<string, string> = {
  // English variants
  'en': 'en',
  'en-US': 'en',
  'en-GB': 'en',
  'en-CA': 'en',
  'en-AU': 'en',

  // German
  'de': 'de',
  'de-DE': 'de',
  'de-AT': 'de',
  'de-CH': 'de',

  // Ukrainian
  'uk': 'uk',
  'uk-UA': 'uk',

  // Italian
  'it': 'it',
  'it-IT': 'it',
  'it-CH': 'it',

  // Chinese
  'zh': 'zh',
  'zh-CN': 'zh',
  'zh-TW': 'zh',
  'zh-HK': 'zh',

  // Hindi
  'hi': 'hi',
  'hi-IN': 'hi',

  // Spanish
  'es': 'es',
  'es-ES': 'es',
  'es-MX': 'es',
  'es-AR': 'es',
  'es-CO': 'es',

  // French
  'fr': 'fr',
  'fr-FR': 'fr',
  'fr-CA': 'fr',
  'fr-BE': 'fr',
  'fr-CH': 'fr',

  // Russian
  'ru': 'ru',
  'ru-RU': 'ru',
  'ru-UA': 'ru',

  // Portuguese
  'pt': 'pt',
  'pt-PT': 'pt',
  'pt-BR': 'pt',

  // Romanian
  'ro': 'ro',
  'ro-RO': 'ro',

  // Azerbaijani
  'az': 'az',
  'az-AZ': 'az',

  // Dutch
  'nl': 'nl',
  'nl-NL': 'nl',
  'nl-BE': 'nl',
};

const localeService = {
  get: async () => {
    return await AsyncStorage.getItem(LOCALE_KEY);
  },

  set: async (code: string) => {
    if (supportedLocales.includes(code)) {
      i18n.locale = code;
      await AsyncStorage.setItem(LOCALE_KEY, code);
    }
  },

  /**
   * Automatically detect and set locale based on device settings
   * Falls back to English if locale is not supported
   */
  initializeLocale: async () => {
    try {
      // Check if user has manually set a locale
      const savedLocale = await AsyncStorage.getItem(LOCALE_KEY);

      if (savedLocale && supportedLocales.includes(savedLocale)) {
        i18n.locale = savedLocale;
        return savedLocale;
      }

      // Get device locales
      const deviceLocales = Localization.getLocales();

      // Try to find a matching locale
      for (const locale of deviceLocales) {
        const languageTag = locale.languageTag;
        const languageCode = locale.languageCode;

        // Try full language tag first (e.g., "en-US")
        if (localeMap[languageTag]) {
          const mappedLocale = localeMap[languageTag];
          if (supportedLocales.includes(mappedLocale)) {
            i18n.locale = mappedLocale;
            await AsyncStorage.setItem(LOCALE_KEY, mappedLocale);
            return mappedLocale;
          }
        }

        // Try language code (e.g., "en")
        if (languageCode && localeMap[languageCode]) {
          const mappedLocale = localeMap[languageCode];
          if (supportedLocales.includes(mappedLocale)) {
            i18n.locale = mappedLocale;
            await AsyncStorage.setItem(LOCALE_KEY, mappedLocale);
            return mappedLocale;
          }
        }

        // Try direct match with supported locales
        if (languageCode && supportedLocales.includes(languageCode)) {
          i18n.locale = languageCode;
          await AsyncStorage.setItem(LOCALE_KEY, languageCode);
          return languageCode;
        }
      }

      // Fall back to English
      const defaultLocale = "en";
      i18n.locale = defaultLocale;
      await AsyncStorage.setItem(LOCALE_KEY, defaultLocale);
      return defaultLocale;

    } catch (error) {
      console.error("Error initializing locale:", error);
      // Fall back to English on error
      const defaultLocale = "en";
      i18n.locale = defaultLocale;
      return defaultLocale;
    }
  },
};

export default localeService;
