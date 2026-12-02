import { Context } from '../types';

type ResolverFunction = (_: never, __: any, context: Context) => Promise<any>;

export function withAuth(fn: ResolverFunction): ResolverFunction {
    return async (_: never, __: unknown, context: Context) => {
        if (!context.userId) {
            throw new Error('User not authenticated');
        }

        return fn(_, __, context);
    };
}
