import { gql } from "@apollo/client";
import { UserType } from "@/types/shared";
import { QUERY } from "@/config/apollo";
import tokenService from "@/services/token";
import { cacheUser, readCachedUser } from "@/src/storage/offlineCache";

export const GET_USER_BY_TOKEN = gql`
  query GetUserByToken {
    getUserByToken {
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

export interface GetUserByTokenResponseType {
  getUserByToken: {
    user: UserType;
    token: string;
    isOnboardingCompleted: boolean;
  };
}

type GraphQLLikeError = {
  message?: string;
};

export const getUserByTokenQuery = async () => {
  try {
    const response = await QUERY<GetUserByTokenResponseType>({
      query: GET_USER_BY_TOKEN,
      fetchPolicy: "no-cache",
    });
    const payload = response.data?.getUserByToken;
    const graphQLErrors = (response as {
      errors?: readonly GraphQLLikeError[];
    }).errors;

    if (graphQLErrors?.some(isAuthenticationError)) {
      throw new Error("User token is not authorized");
    }

    if (payload?.user) {
      await cacheUser({
        ...payload.user,
        isOnboardingCompleted: payload.isOnboardingCompleted,
      });
      return response;
    }

    const cachedResponse = await getCachedUserByTokenResponse();

    if (cachedResponse) return cachedResponse;

    return response;
  } catch (error) {
    if (isAuthenticationError(error)) throw error;

    const cachedResponse = await getCachedUserByTokenResponse();

    if (cachedResponse) return cachedResponse;

    throw error;
  }
};

async function getCachedUserByTokenResponse() {
  const [cachedUser, token] = await Promise.all([
    readCachedUser<UserType>(),
    tokenService.get(),
  ]);

  if (!cachedUser || !token) return null;

  return {
    data: {
      getUserByToken: {
        user: cachedUser,
        token,
        isOnboardingCompleted: cachedUser.isOnboardingCompleted ?? true,
      },
    },
    error: undefined,
  };
}

function isAuthenticationError(error: unknown) {
  const message =
    typeof error === "object" && error && "message" in error
      ? String((error as GraphQLLikeError).message ?? "")
      : String(error ?? "");

  return /auth|token|unauthori[sz]ed|forbidden|jwt|user.*not found|not found.*user/i.test(
    message
  );
}
