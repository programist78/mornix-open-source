import { gql } from "@apollo/client";
import { QUERY } from "@/config/apollo";
import {
  cacheWakeReceipt,
  readCachedWakeReceipt,
} from "@/src/storage/offlineCache";

export interface GetWakeReceiptInput {
  day: number | null;
}

export interface GetWakeReceiptVariables {
  input: GetWakeReceiptInput;
}

export interface GetWakeReceiptResponse {
  getWakeReceipt: {
    imageUrl: string | null;
  } | null;
}

export const GET_WAKE_RECEIPT = gql`
  query GetWakeReceipt($input: GetWakeReceiptInput!) {
    getWakeReceipt(input: $input) {
      imageUrl
    }
  }
`;

export const getWakeReceiptQuery = async (variables: GetWakeReceiptVariables) => {
  try {
    const response = await QUERY<GetWakeReceiptResponse, GetWakeReceiptVariables>({
      query: GET_WAKE_RECEIPT,
      variables,
      fetchPolicy: "no-cache",
    });
    const imageUrl = response.data?.getWakeReceipt?.imageUrl;
    const graphQLErrors = (response as {
      errors?: readonly { message?: string }[];
    }).errors;

    if (imageUrl) {
      await cacheWakeReceipt({
        day: variables.input.day,
        imageUrl,
      });
      return response;
    }

    if (graphQLErrors?.length) {
      const cachedReceipt = await readCachedWakeReceipt(variables.input.day);

      if (cachedReceipt) {
        return createCachedWakeReceiptResponse(cachedReceipt.imageUrl);
      }
    }

    return response;
  } catch (error) {
    const cachedReceipt = await readCachedWakeReceipt(variables.input.day);

    if (cachedReceipt) {
      return createCachedWakeReceiptResponse(cachedReceipt.imageUrl);
    }

    throw error;
  }
};

export const getCachedWakeReceiptQuery = async (
  variables: GetWakeReceiptVariables
) => {
  const cachedReceipt = await readCachedWakeReceipt(variables.input.day);

  return createCachedWakeReceiptResponse(cachedReceipt?.imageUrl ?? null);
};

function createCachedWakeReceiptResponse(imageUrl: string | null) {
  return {
    data: {
      getWakeReceipt: {
        imageUrl,
      },
    },
  };
}
