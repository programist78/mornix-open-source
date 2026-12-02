import { elevateError } from '../../errors/elevateError';
import { withAuth } from '../../decorators/checkAuth';
import { Context } from '../../types';
import { CreateOneAlarmStatisticInput } from '../../generated/graphql';
import insightsService from '../../services/InsightsService';

const insightsMutationResolver = {
    Mutation: {
        createOneAlarmStatistic: withAuth(
            async (
                _: never,
                { input }: { input: CreateOneAlarmStatisticInput },
                context: Context
            ) => {
                try {
                    return await insightsService.createOneAlarmStatistic(
                        input,
                        context.userId
                    );
                } catch (err) {
                    elevateError(err);
                }
            }
        ),
    },
};

export default insightsMutationResolver;
