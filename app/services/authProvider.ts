import { GoogleSignin, isSuccessResponse } from "@react-native-google-signin/google-signin";
import * as AppleAuthentication from "expo-apple-authentication";
import type { PlaceholderAuthProvider } from "@/types/onboarding";

export function isAuthCancellation(error: unknown) {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  const code = String(error.code).toLowerCase();
  return code.includes("cancel");
}

export async function getThirdPartyToken(provider: PlaceholderAuthProvider) {
  if (provider === "apple") {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });

    if (!credential.identityToken) {
      throw new Error("Failed to get apple token");
    }

    return credential.identityToken;
  }

  await GoogleSignin.hasPlayServices();
  const response = await GoogleSignin.signIn();

  if (!isSuccessResponse(response)) {
    return null;
  }

  if (!response.data?.idToken) {
    throw new Error("Failed to get google token");
  }

  return response.data.idToken;
}
