import { elevateError } from '../../errors/elevateError';
import { withAuth } from '../../decorators/checkAuth';
import { Context } from '../../types';
import alarmService from '../../services/AlarmService';

const alarmQueryResolver = {
    Query: {
        getAlarms: withAuth(async (_: never, __: unknown, context: Context) => {
            try {
                return await alarmService.getAlarms(context.userId);
            } catch (err) {
                elevateError(err);
            }
        }),
        getOneAlarm: withAuth(
            async (_: never, { id }: { id: string }, context: Context) => {
                try {
                    return await alarmService.getOneAlarm(id, context.userId);
                } catch (err) {
                    elevateError(err);
                }
            }
        ),
    },
};

export default alarmQueryResolver;
