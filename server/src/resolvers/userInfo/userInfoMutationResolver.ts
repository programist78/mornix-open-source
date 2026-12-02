import { elevateError } from '../../errors/elevateError';
import { Context } from '../../types';
import { withAuth } from '../../decorators/checkAuth';
import {
    ChangeUserInfoInput,
    SaveUserInfoInput
} from '../../generated/graphql';
import userInfoService from '../../services/UserInfoService';

const userInfoMutationResolver = {
    Mutation: {
        saveUserInfo: withAuth(
            async (
                _: unknown,
                { input }: { input: SaveUserInfoInput },
                context: Context
            ) => {
                try {
                    await userInfoService.saveUserInfo(input, context.userId);
                    return true;
                } catch (err) {
                    elevateError(err);
                }
            }
        ),

        changeUserInfo: withAuth(
            async (
                _: unknown,
                { input }: { input: ChangeUserInfoInput },
                context: Context
            ) => {
                try {
                    await userInfoService.changeUserInfo(input, context.userId);
                    return true;
                } catch (err) {
                    elevateError(err);
                }
            }
        ),
    },
};

export default userInfoMutationResolver;
