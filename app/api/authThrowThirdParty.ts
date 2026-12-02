import { gql } from "@apollo/client";
import { MUTATE } from "../config/apollo";
import { UserType } from "@/types/shared";

export const AUTH_THROW_THIRD_PARTY = gql`
  mutation AuthThrowThirdParty($input: AuthThrowThirdPartyInput!) {
    authThrowThirdParty(input: $input) {
      user {
        id
        email
        lastReviewRequestedAt
        isManualSubscription
      }
      token
      isOnboardingCompleted
    }
  }
`;

export interface AuthThrowThirdPartyResponseType {
  authThrowThirdParty: {
    user: UserType;
    token: string;
    isOnboardingCompleted: boolean;
  };
}

export type AuthMethod = "GOOGLE" | "APPLE";

export interface AuthThrowThirdPartyInputType {
  input: {
    googleIdToken?: string | null;
    appleIdToken?: string | null;
    authMethod: AuthMethod | null;
  };
}

export const authThrowThirdPartyMutation = (
  variables: AuthThrowThirdPartyInputType
) =>
  MUTATE<AuthThrowThirdPartyResponseType, AuthThrowThirdPartyInputType>({
    mutation: AUTH_THROW_THIRD_PARTY,
    variables,
    fetchPolicy: "no-cache",
  });
