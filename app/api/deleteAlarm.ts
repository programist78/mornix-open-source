import { gql } from "@apollo/client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MUTATE } from "@/config/apollo";
import { deleteAlarm as deleteLocalAlarm } from "@/src/alarm/alarmService";

export interface DeleteAlarmVariables {
  deleteAlarmId: string;
}

export interface DeleteAlarmResponse {
  deleteAlarm: boolean;
}

export const DELETE_ALARM = gql`
  mutation DeleteAlarm($deleteAlarmId: ID!) {
    deleteAlarm(id: $deleteAlarmId)
  }
`;

const PENDING_ALARM_DELETES_KEY = "mornix:pending-alarm-deletes:v1";

export const deleteAlarmMutation = async (
  variables: DeleteAlarmVariables
) => {
  await deleteLocalAlarm(variables.deleteAlarmId);
  const didSync = await syncDeleteAlarmToBackend(variables);

  if (didSync) {
    await removePendingAlarmDelete(variables.deleteAlarmId);
  } else {
    await addPendingAlarmDelete(variables.deleteAlarmId);
  }

  return {
    data: {
      deleteAlarm: true,
    },
  };
};

export async function flushPendingAlarmDeletes() {
  const pendingIds = await readPendingAlarmDeletes();
  const stillPendingIds: string[] = [];

  for (const alarmId of pendingIds) {
    const didSync = await syncDeleteAlarmToBackend({
      deleteAlarmId: alarmId,
    });

    if (!didSync) {
      stillPendingIds.push(alarmId);
    }
  }

  await writePendingAlarmDeletes(stillPendingIds);
  return stillPendingIds;
}

async function syncDeleteAlarmToBackend(variables: DeleteAlarmVariables) {
  try {
    const response = await MUTATE<DeleteAlarmResponse, DeleteAlarmVariables>({
      mutation: DELETE_ALARM,
      variables,
      fetchPolicy: "no-cache",
    });
    const graphQLErrors = (response as {
      errors?: readonly { message?: string }[];
    }).errors;

    if (response.data?.deleteAlarm === true) {
      return true;
    }

    if (graphQLErrors?.length) {
      console.warn(
        "Failed to sync deleted alarm to backend; GraphQL errors:",
        graphQLErrors.map((error) => error.message).filter(Boolean)
      );
      return false;
    }

    throw new Error("deleteAlarm returned no positive result");
  } catch (error) {
    console.warn("Failed to sync deleted alarm to backend; using local delete", error);
    return false;
  }
}

async function addPendingAlarmDelete(alarmId: string) {
  const pendingIds = await readPendingAlarmDeletes();

  if (pendingIds.includes(alarmId)) return;

  await writePendingAlarmDeletes([...pendingIds, alarmId]);
}

async function removePendingAlarmDelete(alarmId: string) {
  const pendingIds = await readPendingAlarmDeletes();

  await writePendingAlarmDeletes(pendingIds.filter((id) => id !== alarmId));
}

async function readPendingAlarmDeletes() {
  const rawValue = await AsyncStorage.getItem(PENDING_ALARM_DELETES_KEY);

  if (!rawValue) return [];

  try {
    const parsedValue = JSON.parse(rawValue);

    if (!Array.isArray(parsedValue)) return [];

    return parsedValue.filter((item): item is string => typeof item === "string");
  } catch (error) {
    console.warn("Failed to parse pending alarm deletes", error);
    return [];
  }
}

async function writePendingAlarmDeletes(alarmIds: string[]) {
  if (alarmIds.length === 0) {
    await AsyncStorage.removeItem(PENDING_ALARM_DELETES_KEY);
    return;
  }

  await AsyncStorage.setItem(
    PENDING_ALARM_DELETES_KEY,
    JSON.stringify(alarmIds)
  );
}
