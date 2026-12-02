import { elevateError } from '../../errors/elevateError';
import { Context } from '../../types';
import { withAuth } from '../../decorators/checkAuth';
import userInfoService from '../../services/UserInfoService';

const userInfoQueryResolver = {
    Query: {
        getUserInfo: withAuth(
            async (_: never, __: unknown, context: Context) => {
                try {
                    return await userInfoService.getUserInfoWithCheck(context.userId);
                } catch (err) {
                    elevateError(err);
                }
            }
        ),
    },
};

export default userInfoQueryResolver;
