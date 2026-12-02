import { gql } from "@apollo/client";
import { MUTATE, QUERY } from "@/config/apollo";

export interface ReferralProgramType {
  id: string;
  userId: string;
  referralCode: string;
  referredUserIds: string[];
  paidUserIds: string[];
  earnedAmount: number;
  withdrawnAmount: number;
  withdrawalLink: string | null;
}

export interface GetReferralProgramResponse {
  getReferralProgram: ReferralProgramType;
}

export interface CheckRefferalCodeVariables {
  referralCode: string;
}

export interface CheckRefferalCodeResponse {
  checkRefferalCode: boolean;
}

export interface MarkAsReferredVariables {
  referralCode: string;
}

export interface MarkAsReferredResponse {
  markAsReferred: boolean;
}

export interface MarkReferredAsPaidResponse {
  markReferredAsPaid: boolean;
}

export const GET_REFERRAL_PROGRAM = gql`
  query GetReferralProgram {
    getReferralProgram {
      id
      userId
      referralCode
      referredUserIds
      paidUserIds
      earnedAmount
      withdrawnAmount
      withdrawalLink
    }
  }
`;

export const CHECK_REFFERAL_CODE = gql`
  query CheckRefferalCode($referralCode: String!) {
    checkRefferalCode(input: { referralCode: $referralCode })
  }
`;

export const MARK_AS_REFERRED = gql`
  mutation MarkAsReferred($referralCode: String!) {
    markAsReferred(input: { referralCode: $referralCode })
  }
`;

export const MARK_REFERRED_AS_PAID = gql`
  mutation MarkReferredAsPaid {
    markReferredAsPaid
  }
`;

export const getReferralProgramQuery = async () =>
  QUERY<GetReferralProgramResponse>({
    query: GET_REFERRAL_PROGRAM,
    fetchPolicy: "no-cache",
  });

export const checkRefferalCodeQuery = async (
  variables: CheckRefferalCodeVariables
) =>
  QUERY<CheckRefferalCodeResponse, CheckRefferalCodeVariables>({
    query: CHECK_REFFERAL_CODE,
    variables,
    fetchPolicy: "no-cache",
  });

export const markAsReferredMutation = async (
  variables: MarkAsReferredVariables
) =>
  MUTATE<MarkAsReferredResponse, MarkAsReferredVariables>({
    mutation: MARK_AS_REFERRED,
    variables,
    fetchPolicy: "no-cache",
  });

export const markReferredAsPaidMutation = async () =>
  MUTATE<MarkReferredAsPaidResponse>({
    mutation: MARK_REFERRED_AS_PAID,
    fetchPolicy: "no-cache",
  });
