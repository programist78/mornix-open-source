import { elevateError } from '../../errors/elevateError';
import { Context } from '../../types/Context';
import notificationsService from '../../services/NotificationsService';

const notificationsQueryResolver = {
    Query: {
        async getNotification(_: never, __: unknown, context: Context) {
            try {
                return await notificationsService.getNotification(
                    context.userId
                );
            } catch (err) {
                elevateError(err);
            }
        },
    },
};

export default notificationsQueryResolver;
