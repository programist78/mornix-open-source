import AsyncStorage from "@react-native-async-storage/async-storage";

export const TOKEN_KEY = "token";

const tokenService = {
  get: async () => {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    return token;
  },
  set: async (token: string | null) => {
    return token
      ? await AsyncStorage.setItem(TOKEN_KEY, token)
      : await AsyncStorage.removeItem(TOKEN_KEY);
  },
};

export default tokenService;
