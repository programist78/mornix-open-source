import { Expo, ExpoPushMessage } from 'expo-server-sdk';
import { NotificationType } from '../../../generated/graphql';
import { SendNotificationData } from '../../../types/notification/SendNotificationData';

export class ExpoApi {
    private static expo: Expo | null = null;

    static initialize(): void {
        if (!this.expo) {
            this.expo = new Expo({});
        }
    }

    static async sendNotification(
        notificationType: NotificationType,
        token: string,
        title: string,
        body: string,
        extraData: SendNotificationData
    ): Promise<void> {
        try {
            const notificationBody = {
                to: token,
                title,
                body,
                data: {
                    notificationType: notificationType,
                    ...extraData,
                },
            } as ExpoPushMessage;

            await this.ensureInitialized().sendPushNotificationsAsync([
                notificationBody,
            ]);
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    private static ensureInitialized(): Expo {
        if (!this.expo) {
            throw new Error(
                'Expo client is not initialized. Call initialize() first.'
            );
        }
        return this.expo;
    }
}
