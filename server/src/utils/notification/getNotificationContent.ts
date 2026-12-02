import { NotificationType } from '../../generated/graphql';

export const getNotificationContent = async (
    type: NotificationType
): Promise<{ title: string; body: string }> => {
    try {
        let title: string | null = null;
        let body: string | null = null;

        switch (type) {
            case NotificationType.Example:
                title = 'Example';
                body = 'Example';
                break;

            default:
                throw new Error('Notification type not found');
        }

        return { title, body };
    } catch (error) {
        console.error(error);
        throw error;
    }
};
