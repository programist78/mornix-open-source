import { userService } from '../../services';
import { elevateError } from '../../errors/elevateError';
import { Context } from '../../types';
import { withAuth } from '../../decorators/checkAuth';
import {
    AuthThrowThirdPartyInput,
    ChangeUserInput,
    SendFeedbackImprovementsInput,
    SendFeedbackInput,
} from '../../generated/graphql';
import { config } from '../../constants/config/env';
import userInfoService from '../../services/UserInfoService';
import { TgApi } from '../../managers/tg/TgApi';

const userMutationResolvers = {
    Mutation: {
        changeUser: withAuth(
            async (
                _: unknown,
                { input }: { input: ChangeUserInput },
                context: Context
            ) => {
                try {
                    await userService.changeUser(input, context.userId);
                    return true;
                } catch (err) {
                    elevateError(err);
                }
            }
        ),

        authThrowThirdParty: async (
            _: unknown,
            { input }: { input: AuthThrowThirdPartyInput }
        ) => {
            try {
                return await userService.authThrowThirdParty(input);
            } catch (err) {
                elevateError(err);
            }
        },

        deleteAccount: withAuth(
            async (_: unknown, __: unknown, context: Context) => {
                try {
                    await userService.deleteUser(context.userId);
                    await userInfoService.deleteUserInfo(context.userId);
                    return true;
                } catch (err) {
                    elevateError(err);
                }
            }
        ),

        sendFeedback: withAuth(
            async (_: unknown, { input }: { input: SendFeedbackInput }, context: Context) => {
                try {
                    await TgApi.sendMessage(
                        Number(config.TG_STATISTICS.CHAT_ID),
                        `New feedback: ${input.feedback}\nStars: ${input.stars}\nUserId: ${context.userId}`
                    );
                    return true;
                } catch (err) {
                    elevateError(err);
                }
            }
        ),

        sendFeedbackImprovements: withAuth(
            async (_: unknown, { input }: { input: SendFeedbackImprovementsInput }, context: Context) => {
                try {
                    await TgApi.sendMessage(
                        Number(config.TG_STATISTICS.CHAT_ID),
                        `What would you like to improve in Mornix?\nFeedback: "${input.feedback}"\nUserId: ${context.userId}`
                    );
                    return true;
                } catch (err) {
                    elevateError(err);
                }
            }
        ),
    },
};

export default userMutationResolvers;
