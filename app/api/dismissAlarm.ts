import { gql } from "@apollo/client";
import { MUTATE } from "@/config/apollo";
import type { AlarmType } from "@/api/createAlarm";

export interface DismissAlarmVariables {
  id: string;
}

export interface DismissAlarmResponse {
  dismissAlarm: AlarmType;
}

export const DISMISS_ALARM = gql`
  mutation DismissAlarm($id: ID!) {
    dismissAlarm(id: $id) {
      id
      userId
      targetWakeTimeHours
      targetWakeTimeMinutes
      wakeDays
      timezone
      selectedMissionIds
      missionSettings {
        objectHunt {
          selectedObjectIds
        }
        wakeTheSun {
          difficulty
          obstacleCount
        }
        pushUps {
          pushUpCount
        }
        math {
          difficulty
          problemCount
        }
        stretch {
          stretchDurationMn
        }
        routine {
          selectedMissionIds
          missionSettings {
            objectHunt {
              selectedObjectIds
            }
            wakeTheSun {
              difficulty
              obstacleCount
            }
            pushUps {
              pushUpCount
            }
            math {
              difficulty
              problemCount
            }
            stretch {
              stretchDurationMn
            }
          }
        }
      }
      sound
      nextTriggerAtUtc
      enabled
      type
      createdAt
      updatedAt
    }
  }
`;

export const dismissAlarmMutation = (variables: DismissAlarmVariables) =>
  MUTATE<DismissAlarmResponse, DismissAlarmVariables>({
    mutation: DISMISS_ALARM,
    variables,
    fetchPolicy: "no-cache",
  });
