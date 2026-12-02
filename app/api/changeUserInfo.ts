import { gql } from "@apollo/client";
import { MUTATE } from "@/config/apollo";
import {
  cacheSettings,
  patchCachedUserInfo,
} from "@/src/storage/offlineCache";

export interface ChangeUserInfoInput {
  missionSoundMode?: boolean | null;
  voiceModeLang?: string | null;
}

export interface ChangeUserInfoVariables {
  input: ChangeUserInfoInput;
}

export interface ChangeUserInfoResponse {
  changeUserInfo: boolean;
}

export const CHANGE_USER_INFO = gql`
  mutation ChangeUserInfo($input: ChangeUserInfoInput!) {
    changeUserInfo(input: $input)
  }
`;

export const changeUserInfoMutation = async (
  variables: ChangeUserInfoVariables
) => {
  const cachedUserInfo = await patchCachedUserInfo(
    variables.input as Record<string, unknown>
  );

  if (typeof variables.input.missionSoundMode === "boolean") {
    await cacheSettings({
      userInfo: cachedUserInfo,
      missionSoundMode: variables.input.missionSoundMode,
    });
  }

  try {
    return await MUTATE<ChangeUserInfoResponse, ChangeUserInfoVariables>({
      mutation: CHANGE_USER_INFO,
      variables,
      fetchPolicy: "no-cache",
    });
  } catch (error) {
    console.warn("Failed to sync user info changes; using local cache", error);
    return {
      data: {
        changeUserInfo: true,
      },
    };
  }
};
