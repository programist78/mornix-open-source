import { gql } from "@apollo/client";
import { MUTATE } from "../config/apollo";

export const SEND_FEEDBACK_IMPROVEMENTS = gql`
  mutation SendFeedbackImprovements($input: SendFeedbackImprovementsInput!) {
    sendFeedbackImprovements(input: $input)
  }
`;

export interface SendFeedbackImprovementsResponseType {
  sendFeedbackImprovements: boolean;
}

export interface SendFeedbackImprovementsInputType {
  input: {
    feedback: string;
  };
}

export const sendFeedbackImprovementsMutation = (
  variables: SendFeedbackImprovementsInputType
) =>
  MUTATE<SendFeedbackImprovementsResponseType, SendFeedbackImprovementsInputType>({
    mutation: SEND_FEEDBACK_IMPROVEMENTS,
    variables,
    fetchPolicy: "no-cache",
  });
