import { gql } from "@apollo/client";
import { AlarmSound } from "@/api/createAlarm";
import { QUERY } from "@/config/apollo";
import {
  cacheAlarmInsights,
  readCachedAlarmInsights,
} from "@/src/storage/offlineCache";

export interface AlarmInsights {
  avgWakeTimeMinutes: number | null;
  avgResponseSeconds: number | null;
  favoriteMission: string | null;
  favoringSound: AlarmSound | string | null;
  consistencyScore: number | null;
}

export interface GetAlarmInsightsResponse {
  getAlarmInsights: AlarmInsights | null;
}

export const GET_ALARM_INSIGHTS = gql`
  query GetAlarmInsights {
    getAlarmInsights {
      avgWakeTimeMinutes
      avgResponseSeconds
      favoriteMission
      favoringSound
      consistencyScore
    }
  }
`;

export const getAlarmInsightsQuery = async () => {
  try {
    const response = await QUERY<GetAlarmInsightsResponse>({
      query: GET_ALARM_INSIGHTS,
      fetchPolicy: "no-cache",
    });
    const graphQLErrors = (response as {
      errors?: readonly { message?: string }[];
    }).errors;

    if (response.data?.getAlarmInsights) {
      await cacheAlarmInsights(
        response.data.getAlarmInsights as unknown as Record<string, unknown>
      );
      return response;
    }

    if (graphQLErrors?.length) {
      const cachedInsights = await readCachedAlarmInsights<AlarmInsights>();

      if (cachedInsights) {
        return createCachedAlarmInsightsResponse(cachedInsights);
      }
    }

    return response;
  } catch (error) {
    const cachedInsights = await readCachedAlarmInsights<AlarmInsights>();

    if (cachedInsights) {
      return createCachedAlarmInsightsResponse(cachedInsights);
    }

    throw error;
  }
};

function createCachedAlarmInsightsResponse(cachedInsights: AlarmInsights) {
  return {
    data: {
      getAlarmInsights: cachedInsights,
    },
  };
}
