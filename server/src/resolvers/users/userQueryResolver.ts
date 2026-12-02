import { authService, userService } from '../../services';
import { elevateError } from '../../errors/elevateError';
import { Context } from '../../types';
import { withAuth } from '../../decorators/checkAuth';

const userQueryResolver = {
    Query: {
        getUserByToken: withAuth(
            async (_: never, __: unknown, context: Context) => {
                try {
                    const token = authService.checkToken(context.token);

                    return await userService.getUserByToken(token);
                } catch (err) {
                    elevateError(err);
                }
            }
        ),

        test: async (_: never, { number }: { number: number }) => {
            try {
            } catch (error) {
                elevateError(error);
            }
        },
    },
};

export default userQueryResolver;
