import { elevateError } from '../../errors/elevateError';
import { withAuth } from '../../decorators/checkAuth';
import { Context } from '../../types';
import { MarkAsReferredInput } from '../../generated/graphql';
import referralProgramService from '../../services/ReferralProgramService';

const referralProgramMutationResolver = {
    Mutation: {
        markAsReferred: withAuth(
            async (
                _: never,
                { input }: { input: MarkAsReferredInput },
                context: Context
            ) => {
                try {
                    return await referralProgramService.markAsReferred(
                        input,
                        context.userId
                    );
                } catch (err) {
                    elevateError(err);
                }
            }
        ),

        markReferredAsPaid: withAuth(
            async (_: never, __: unknown, context: Context) => {
                try {
                    return await referralProgramService.markReferredAsPaid(
                        context.userId
                    );
                } catch (err) {
                    elevateError(err);
                }
            }
        ),
    },
};

export default referralProgramMutationResolver;
