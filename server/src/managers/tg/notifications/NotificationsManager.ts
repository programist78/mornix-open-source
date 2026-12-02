import { elevateError } from '../../../errors/elevateError';
import { NotificationType } from '../../../generated/graphql';
import { getNotificationContent } from '../../../utils/notification/getNotificationContent';
import { SendNotificationData } from '../../../types/notification/SendNotificationData';

import { ExpoApi } from './ExpoApi';
import { INotification } from '../../../types';
import notificationsService from '../../../services/NotificationsService';

class NotificationsManager {
    start(): void {
        ExpoApi.initialize();
    }

    async sendNotificationByUserId(
        type: NotificationType,
        data: SendNotificationData,
        userId: string
    ): Promise<void> {
        try {
            const notification =
                await notificationsService.getNotification(userId);
            await this.sendNotification(type, data, notification);
        } catch (error) {
            elevateError(error);
        }
    }

    async sendNotification(
        type: NotificationType,
        data: SendNotificationData,
        notification?: INotification
    ): Promise<void> {
        try {
            //вимкнув бо фронтенд зберігає не актуальний expirationTime
            // if (checkDateExpired(notification.expirationTime)) {
            //     return;
            // }
            if (!notification?.token || notification.isActive === false) {
                return;
            }

            // Use userId from notification if not provided
            const userId = notification?.userId?.toString();
            const { title, body } = await getNotificationContent(type, userId);

            await ExpoApi.sendNotification(
                type,
                notification.token,
                title,
                body,
                data
            );
        } catch (error) {
            elevateError(error);
        }
    }
}

const notificationsManager = new NotificationsManager();
export default notificationsManager;
