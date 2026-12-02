import { gql } from "@apollo/client";
import { MUTATE } from "@/config/apollo";

export interface DeleteAccountResponse {
  deleteAccount: boolean;
}

export const DELETE_ACCOUNT = gql`
  mutation DeleteAccount {
    deleteAccount
  }
`;

export const deleteAccountMutation = () =>
  MUTATE<DeleteAccountResponse>({
    mutation: DELETE_ACCOUNT,
    fetchPolicy: "no-cache",
  });
