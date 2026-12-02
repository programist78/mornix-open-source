import { gql } from "@apollo/client";
import { MUTATE } from "@/config/apollo";
import type { AlarmSound } from "@/api/createAlarm";

export interface OneAlarmStatistic {
  id: string;
  userId: string;
  wakeTimeMinutes: number;
  responseSeconds: number;
  mission: string;
  sound: AlarmSound | string;
  createdAt: string;
}

export interface CreateOneAlarmStatisticInput {
  wakeTimeMinutes: number;
  responseSeconds: number;
  mission: string;
  sound: AlarmSound | string;
  createdAt?: string;
}

export interface CreateOneAlarmStatisticVariables {
  input: CreateOneAlarmStatisticInput;
}

export interface CreateOneAlarmStatisticResponse {
  createOneAlarmStatistic: OneAlarmStatistic;
}

export const CREATE_ONE_ALARM_STATISTIC = gql`
  mutation CreateOneAlarmStatistic($input: CreateOneAlarmStatisticInput!) {
    createOneAlarmStatistic(input: $input) {
      id
      userId
      wakeTimeMinutes
      responseSeconds
      mission
      sound
      createdAt
    }
  }
`;

export const createOneAlarmStatisticMutation = (
  variables: CreateOneAlarmStatisticVariables
) =>
  MUTATE<CreateOneAlarmStatisticResponse, CreateOneAlarmStatisticVariables>({
    mutation: CREATE_ONE_ALARM_STATISTIC,
    variables,
    fetchPolicy: "no-cache",
  });
