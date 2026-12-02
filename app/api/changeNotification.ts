import { gql } from "@apollo/client";
import { MUTATE } from "@/config/apollo";

export interface ChangeNotificationInput {
  expirationTime: string | null;
  token: string | null;
  isActive: boolean | null;
  lastRequestedAt: string | null;
}

export interface ChangeNotificationVariables {
  input: ChangeNotificationInput;
}

export interface ChangeNotificationResponse {
  changeNotification: boolean;
}

export const CHANGE_NOTIFICATION = gql`
  mutation ChangeNotification($input: ChangeNotificationInput!) {
    changeNotification(input: $input)
  }
`;

export const changeNotificationMutation = (
  variables: ChangeNotificationVariables
) =>
  MUTATE<ChangeNotificationResponse, ChangeNotificationVariables>({
    mutation: CHANGE_NOTIFICATION,
    variables,
    fetchPolicy: "no-cache",
  });
