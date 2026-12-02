import { elevateError } from '../../errors/elevateError';
import { Context } from '../../types/Context';
import notificationsService from '../../services/NotificationsService';
import {
    ChangeNotificationInput,
} from '../../generated/graphql';
import { withAuth } from '../../decorators/checkAuth';

const notificationsMutationResolver = {
    Mutation: {
        changeNotification: withAuth(
            async (
                _: never,
                { input }: { input: ChangeNotificationInput },
                context: Context
            ) => {
                try {
                    await notificationsService.changeNotification(
                        input,
                        context.userId
                    );

                    return true;
                } catch (err) {
                    elevateError(err);
                }
            }
        )
    },
};

export default notificationsMutationResolver;
