import { FilterQuery } from 'mongoose';
import { elevateError } from '../errors/elevateError';
import {
    ChangeNotificationInput,
} from '../generated/graphql';
import NotificationsModel from '../models/NotificationsModel';
import { INotification } from '../types';

class NotificationsService {
    private readonly model: typeof NotificationsModel = NotificationsModel;

    async getActiveNotificationsWithFilter(
        filter: FilterQuery<INotification>
    ): Promise<INotification[]> {
        try {
            return await this.model.find({ isActive: true, ...filter });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getNotification(userId: string) {
        try {
            const notification = await this.model.findOne({ userId });
            if (!notification) {
                return await this.initializeNotification(userId);
            }
            return notification;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async initializeNotification(userId: string) {
        try {
            return await this.model.create({ userId });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async changeNotification(input: ChangeNotificationInput, userId: string) {
        try {
            await this.setUnActiveSameNotifications(input?.token);
            return await this.model.findOneAndUpdate(
                { userId },
                {
                    ...input,
                    isActive: true,
                },
                {
                    new: true,
                    upsert: true,
                }
            );
        } catch (error) {
            elevateError(error);
        }
    }

    private async setUnActiveSameNotifications(token?: string | null) {
        try {
            if (token) {
                await this.model.updateMany(
                    { token, isActive: true },
                    { isActive: false }
                );
            }
        } catch (error) {
            console.error(error);
            throw error;
        }
    }
}
const notificationsService = new NotificationsService();
export default notificationsService;
