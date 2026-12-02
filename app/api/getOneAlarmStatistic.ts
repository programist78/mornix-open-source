import { gql } from "@apollo/client";
import { AlarmSound } from "@/api/createAlarm";
import { QUERY } from "@/config/apollo";
import {
  cacheOneAlarmStatistic,
  readCachedOneAlarmStatistic,
} from "@/src/storage/offlineCache";

export interface AlarmStatistic {
  id: string;
  userId: string;
  wakeTimeMinutes: number;
  responseSeconds: number;
  mission: string | null;
  sound: AlarmSound | null;
  createdAt: string;
}

export interface GetOneAlarmStatisticVariables {
  createdAt: string;
  timezone: string;
}

export interface GetOneAlarmStatisticResponse {
  getOneAlarmStatistic: AlarmStatistic | null;
}

export type CachedOneAlarmStatistic = {
  createdAtDate: string;
  statistic: AlarmStatistic;
  timezone: string;
  updatedAtISO: string;
};

export const GET_ONE_ALARM_STATISTIC = gql`
  query GetOneAlarmStatistic($createdAt: Date!, $timezone: String!) {
    getOneAlarmStatistic(createdAt: $createdAt, timezone: $timezone) {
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

export const getOneAlarmStatisticQuery = async (
  variables: GetOneAlarmStatisticVariables
) => {
  try {
    const response = await QUERY<
      GetOneAlarmStatisticResponse,
      GetOneAlarmStatisticVariables
    >({
      query: GET_ONE_ALARM_STATISTIC,
      variables,
      fetchPolicy: "no-cache",
    });

    const statistic = response.data?.getOneAlarmStatistic ?? null;

    if (statistic) {
      await cacheOneAlarmStatistic(createCachedOneAlarmStatistic(statistic, variables));
      return response;
    }

    const cachedStatistic = await readMatchingCachedOneAlarmStatistic(variables);

    if (cachedStatistic) {
      return {
        data: {
          getOneAlarmStatistic: cachedStatistic,
        },
      };
    }

    return response;
  } catch (error) {
    const cachedStatistic = await readMatchingCachedOneAlarmStatistic(variables);

    if (cachedStatistic) {
      return {
        data: {
          getOneAlarmStatistic: cachedStatistic,
        },
      };
    }

    throw error;
  }
};

export const getCachedOneAlarmStatisticQuery = async (
  variables: GetOneAlarmStatisticVariables
) => {
  const cachedStatistic = await readMatchingCachedOneAlarmStatistic(variables);

  return {
    data: {
      getOneAlarmStatistic: cachedStatistic,
    },
  };
};

export async function cacheAlarmStatisticForDate(
  statistic: AlarmStatistic,
  variables: GetOneAlarmStatisticVariables
) {
  await cacheOneAlarmStatistic(createCachedOneAlarmStatistic(statistic, variables));
}

function createCachedOneAlarmStatistic(
  statistic: AlarmStatistic,
  variables: GetOneAlarmStatisticVariables
): CachedOneAlarmStatistic {
  return {
    createdAtDate: getLocalDateKey(variables.createdAt, variables.timezone),
    statistic,
    timezone: variables.timezone,
    updatedAtISO: new Date().toISOString(),
  };
}

async function readMatchingCachedOneAlarmStatistic(
  variables: GetOneAlarmStatisticVariables
) {
  const cachedStatistic =
    await readCachedOneAlarmStatistic<CachedOneAlarmStatistic>();

  if (!cachedStatistic?.statistic) return null;

  const requestedDate = getLocalDateKey(variables.createdAt, variables.timezone);
  const isMatchingDate = cachedStatistic.createdAtDate === requestedDate;
  const isMatchingTimezone = cachedStatistic.timezone === variables.timezone;

  return isMatchingDate && isMatchingTimezone ? cachedStatistic.statistic : null;
}

function getLocalDateKey(isoValue: string, timezone: string) {
  const date = new Date(isoValue);

  if (Number.isNaN(date.getTime())) {
    return isoValue.slice(0, 10);
  }

  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      day: "2-digit",
      month: "2-digit",
      timeZone: timezone,
      year: "numeric",
    }).formatToParts(date);
    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;

    if (year && month && day) return `${year}-${month}-${day}`;
  } catch (error) {
    console.warn("Failed to format statistic cache date", error);
  }

  return date.toISOString().slice(0, 10);
}
