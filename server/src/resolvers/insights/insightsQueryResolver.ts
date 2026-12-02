import { elevateError } from '../../errors/elevateError';
import { withAuth } from '../../decorators/checkAuth';
import { Context } from '../../types';
import insightsService from '../../services/InsightsService';

const insightsQueryResolver = {
    Query: {
        getAlarmInsights: withAuth(
            async (_: never, __: unknown, context: Context) => {
                try {
                    return await insightsService.getAlarmInsights(context.userId);
                } catch (err) {
                    elevateError(err);
                }
            }
        ),
        getOneAlarmStatistic: withAuth(
            async (
                _: never,
                { createdAt, timezone }: { createdAt: Date; timezone: string },
                context: Context
            ) => {
                console.log('createdAt', createdAt)
                console.log('timezone', timezone)
                console.log('token', context.token)
                try {
                    return await insightsService.getOneAlarmStatistic(
                        context.userId,
                        createdAt,
                        timezone
                    );
                } catch (err) {
                    elevateError(err);
                }
            }
        ),
    },
};

export default insightsQueryResolver;
