import { NotificationType } from '../../generated/graphql';

export const getNotificationContent = async (
    type: NotificationType,
    userId?: string
): Promise<{ title: string; body: string }> => {
    try {
        let title: string | null = null;
        let body: string | null = null;

        // Get user's goal if userId is provided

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

const shortifyText = (text: string, maxLength: number = 50) => {
    return text.length > maxLength ? text.slice(0, maxLength) + '...' : text;
};
