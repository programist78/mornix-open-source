import {
  AuthThrowThirdPartyInputType,
  authThrowThirdPartyMutation,
  AuthThrowThirdPartyResponseType,
} from "@/api/authThrowThirdParty";
import { UserType } from "@/types/shared";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import {
  cacheUser,
  clearUserScopedOfflineCache,
} from "@/src/storage/offlineCache";
import { clearAllAlarms } from "@/src/alarm/alarmService";
import { analytics, ANALYTICS_EVENTS } from "@/src/analytics";

type SetLoading = (isLoading: boolean) => void;

interface UseUserStoreType {
  isLoading: boolean;
  user: UserType | null;
  isOnboardingInProgress: boolean;
  isRegistingInProgress: boolean;
  logout: () => Promise<void>;
  authThrowThirdParty: (
    variables: AuthThrowThirdPartyInputType,
    setIsLoading: SetLoading
  ) => Promise<AuthThrowThirdPartyResponseType | undefined>;
}

export const useUserStore = create<UseUserStoreType>()((set, get) => ({
  isLoading: true,
  user: null,
  isOnboardingInProgress: false,
  isRegistingInProgress: false,
  logout: async () => {
    try {
      analytics.capture(ANALYTICS_EVENTS.userLoggedOut);
      await clearAllAlarms();
      await clearUserScopedOfflineCache();
      await setUserToken(null);
      setUserData(null);
      analytics.reset();
      console.log("User logged out successfully");
    } catch (error) {
      console.error("Error during logout:", error);
    }
  },
  authThrowThirdParty: async (
    variables,
    setIsLoading
  ): Promise<AuthThrowThirdPartyResponseType | undefined> => {
    setIsLoading(true);

    try {
      const response = await authThrowThirdPartyMutation(variables);

      if (!response) {
        throw new Error("Failed to auth");
      }

      const { user, token } = response.data?.authThrowThirdParty!;

      setUserData(user);
      await cacheUser(user);
      await setUserToken(token);

      return response.data;
    } catch (error) {
      console.error(error);
      return undefined;
    } finally {
      setIsLoading(false);
    }
  },
}));

export const toggleUserDataLoading = (isLoading: boolean) =>
  useUserStore.setState({ isLoading });
export const setUserData = (user: UserType | null) =>
  useUserStore.setState({ user });
export const setIsOnboardingInProgress = (isOnboardingInProgress: boolean) => {
  console.log("setting isOnboardingInProgress to", isOnboardingInProgress);
  useUserStore.setState({ isOnboardingInProgress });
};
export const setIsRegistingInProgress = (isRegistingInProgress: boolean) => {
  console.log("setting isRegistingInProgress to", isRegistingInProgress);
  useUserStore.setState({ isRegistingInProgress });
};

export const setUserToken = async (token?: string | null) => {
  return token
    ? await AsyncStorage.setItem("token", token)
    : await AsyncStorage.removeItem("token");
};
