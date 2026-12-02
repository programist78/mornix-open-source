import { create } from "zustand";
import {
  getUserInfoQuery,
  type UserInfoType,
} from "@/api/getUserInfo";

interface UseUserInfoStore {
  isLoading: boolean;
  userInfo: UserInfoType | null;
  getUserInfo: () => Promise<UserInfoType | null>;
}

export const useUserInfoStore = create<UseUserInfoStore>()((set) => ({
  isLoading: false,
  userInfo: null,
  getUserInfo: async () => {
    set({ isLoading: true });

    try {
      const response = await getUserInfoQuery();
      const userInfo = response.data?.getUserInfo ?? null;

      set({ userInfo });
      return userInfo;
    } catch (error) {
      console.warn("Failed to load user info", error);
      set({ userInfo: null });
      return null;
    } finally {
      set({ isLoading: false });
    }
  },
}));

export const setUserInfo = (userInfo: UserInfoType | null) =>
  useUserInfoStore.setState({ userInfo });
