import { Platform } from "react-native";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { getUserByTokenQuery } from "@/api/getUserByToken";
import { getUserInfoQuery } from "@/api/getUserInfo";
import { i18n } from "@/const/translations";
import localeService from "@/services/locales";
import { bootstrapMarketingAttribution } from "@/services/marketingAttribution";
import { useRevenueCatStore } from "@/store/useRevenueCatStore";
import { setUserInfo } from "@/store/useUserInfoStore";
import {
  setUserData,
  setUserToken,
  toggleUserDataLoading,
} from "@/store/useUserStore";

const getUserByToken = async () => {
  try {
    const { data, error } = await getUserByTokenQuery();

    if (error || !data) {
      throw new Error(`GraphQL errors: ${error}`);
    }

    await setUserToken(data.getUserByToken.token);
    setUserData({
      ...data.getUserByToken.user,
      isOnboardingCompleted: data.getUserByToken.isOnboardingCompleted,
    });

    return data.getUserByToken.user;
  } catch {
    await setUserToken(null);
    setUserData(null);
    setUserInfo(null);
    return null;
  }
};

const getUserInfo = async () => {
  try {
    const { data, error } = await getUserInfoQuery();

    if (error || !data) {
      throw new Error(`GraphQL errors: ${error}`);
    }

    setUserInfo(data.getUserInfo);
    return data.getUserInfo;
  } catch (error) {
    console.warn("Failed to load user info", error);
    setUserInfo(null);
    return null;
  }
};

const initLocale = async () => {
  try {
    await localeService.initializeLocale();
  } catch (error) {
    console.error("Failed to initialize locale:", error);
    i18n.locale = "en";
  }
};

const initGoogleSignIn = async () => {
  GoogleSignin.configure({
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  });
};

const loadAppData = async () => {
  try {
    const user = await getUserByToken();
    if (user) {
      await getUserInfo();
    }
    await initLocale();
    await useRevenueCatStore.getState().initializeRevenueCat(user?.id ?? null);
    await bootstrapMarketingAttribution(user?.id ?? null);

    if (Platform.OS !== "web" && process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID) {
      await initGoogleSignIn();
    }
  } finally {
    toggleUserDataLoading(false);
  }
};

export default loadAppData;
