import { elevateError } from '../../errors/elevateError';
import { withAuth } from '../../decorators/checkAuth';
import { Context } from '../../types';
import { CheckRefferalCodeInput } from '../../generated/graphql';
import referralProgramService from '../../services/ReferralProgramService';

const referralProgramQueryResolver = {
    Query: {
        getReferralProgram: withAuth(
            async (_: never, __: unknown, context: Context) => {
                try {
                    return await referralProgramService.getReferralProgram(
                        context.userId
                    );
                } catch (err) {
                    elevateError(err);
                }
            }
        ),

        checkRefferalCode: async (
            _: never,
            { input }: { input: CheckRefferalCodeInput }
        ) => {
            try {
                return await referralProgramService.checkRefferalCode(input);
            } catch (err) {
                elevateError(err);
            }
        },
    },
};

export default referralProgramQueryResolver;
