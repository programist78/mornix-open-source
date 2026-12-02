import { create } from "zustand";
import { Alert, Linking } from "react-native";
import * as Notifications from "expo-notifications";
import {
  changeNotificationMutation,
  type ChangeNotificationInput,
} from "@/api/changeNotification";

export type NotificationType =
  | "FOOD_SCANNED"
  | "BARCODE_SCANNED"
  | "UPDATE_WEIGHT_REMINDER"
  | "TRIAL_END_REMINDER"
  | "LOG_FOOD_REMINDER"
  | "SUBSCRIPTION_DISCOUNT"
  | "WELCOME"
  | "FIRST_SCAN_REMINDER"
  | "CONSISTENCY_TIP"
  | "WEEK_COMPLETE"
  | "GENTLE_NUDGE"
  | "GOAL_REMINDER"
  | "LAST_TOUCH"
  | "EATING_BREAKFAST"
  | "EATING_LUNCH"
  | "EATING_DINNER"
  | "EATING_SNACK";

export type NotificationData = {
  notificationType: NotificationType;
  scannedFoodId?: string;
  barcodedFoodId?: string;
};

interface UseUseNotificationStoreType {
  requestPermission: () => Promise<boolean>;
  getPushToken: () => Promise<string>;
  pushToken: string | null;
  lastNotificationData: NotificationData | null;
  notification: Notifications.Notification | null;
  error: Error | null;

  changeNotification: (input: ChangeNotificationInput) => Promise<void>;
  setLastNotificationData: (data: NotificationData) => void;
}

export const useNotificationStore = create<UseUseNotificationStoreType>()(
  (set) => ({
    pushToken: null,
    notification: null,
    lastNotificationData: null,
    error: null,

    requestPermission: async () => {
      try {
        const { status, canAskAgain } =
          await Notifications.requestPermissionsAsync();

        if (!canAskAgain) {
          Alert.alert(
            "Permission Denied",
            "To allow notifications, please enable permissions in your device settings.",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Open Settings",
                onPress: Linking.openSettings,
              },
            ]
          );
        }

        return status === "granted";
      } catch (error: any) {
        Alert.alert("Error", error.message);
        return false;
      }
    },
    getPushToken: async () => {
      try {
        const token = await Notifications.getExpoPushTokenAsync();
        return token.data;
      } catch (error: any) {
        Alert.alert("Error", error.message);

        return "";
      }
    },
    changeNotification: async (input: ChangeNotificationInput) => {
      try {
        await changeNotificationMutation({ input });
      } catch (error) {
        Alert.alert(
          "Error",
          error instanceof Error ? error.message : String(error)
        );
        console.error(error);
        throw error;
      }
    },
    setLastNotificationData: (lastNotificationData) =>
      set({ lastNotificationData }),
  })
);
