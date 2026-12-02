import { Linking } from "react-native";
import { requestTrackingPermissionAndSyncAttribution } from "@/services/marketingAttribution";
import { AuthMethod } from "@/api/authThrowThirdParty";
import { setAppsFlyerCustomerUserId } from "@/services/appsflyer";
import { useRevenueCatStore } from "@/store/useRevenueCatStore";

type SetLoading = (isLoading: boolean) => void;

type AuthThrowThirdPartyFunction = (
  params: {
    input: {
      appleIdToken: string | null;
      googleIdToken: string | null;
      authMethod: AuthMethod;
    };
  },
  setLoading: SetLoading
) => Promise<any>;

interface BaseAuthParams {
  token: string;
  authMethod: AuthMethod;
  setLoading: SetLoading;
  authThrowThirdParty: AuthThrowThirdPartyFunction;
}

async function authenticateWithThirdParty({
  token,
  authMethod,
  setLoading,
  authThrowThirdParty,
}: BaseAuthParams) {
  setLoading(true);

  const response = await authThrowThirdParty(
    {
      input:
        authMethod === "APPLE"
          ? { appleIdToken: token, googleIdToken: null, authMethod }
          : { appleIdToken: null, googleIdToken: token, authMethod },
    },
    setLoading
  );

  if (!response?.authThrowThirdParty) {
    throw new Error("Failed to authenticate with third-party provider");
  }

  const userId = response?.authThrowThirdParty?.user?.id;
  if (userId) {
    await setAppsFlyerCustomerUserId(userId);
    await useRevenueCatStore.getState().setRevenueIdentity(userId);
  }

  return response;
}

export async function handleSignIn({
  token,
  authMethod,
  setLoading,
  authThrowThirdParty,
  onSuccess,
}: BaseAuthParams & {
  onSuccess: (response: any) => Promise<void>;
}) {
  try {
    setLoading(true);

    const response = await authenticateWithThirdParty({
      token,
      authMethod,
      setLoading,
      authThrowThirdParty,
    });

    // Wait a bit for RevenueCat to sync
    await new Promise((resolve) => setTimeout(resolve, 1000));

    await onSuccess(response);
  } catch (error) {
    console.error("Error during sign in:", error);
    throw error;
  } finally {
    setLoading(false);
  }
}

export async function handleSignUp({
  token,
  authMethod,
  setLoading,
  authThrowThirdParty,
  onSuccess,
}: BaseAuthParams & {
  onSuccess: (response: any) => Promise<void>;
}) {
  try {
    setLoading(true);

    const response = await authenticateWithThirdParty({
      token,
      authMethod,
      setLoading,
      authThrowThirdParty,
    });

    await new Promise((resolve) => setTimeout(resolve, 500));

    await onSuccess(response);
  } catch (error) {
    console.error("Error during sign up:", error);
    throw error;
  } finally {
    setLoading(false);
  }
}

export async function openLegalUrl(url: string) {
  if (!url) return;

  await requestTrackingPermissionAndSyncAttribution();

  Linking.openURL(url).catch((error) => {
    console.warn("Failed to open legal URL", error);
  });
}
