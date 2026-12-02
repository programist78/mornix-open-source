import * as Sentry from '@sentry/node';
import type { GraphQLError } from 'graphql';
import { generateTagsForGraphQLError } from '../utils/graphQl/generateTagsForGraphQLError';
import { GraphQlErrorTags } from '../types';

class SentryErrHandler {
    public static logError(error: Error, tags?: GraphQlErrorTags): void {
        Sentry.withScope((scope) => {
            if (tags) {
                scope.setTag('method', tags.method);
                scope.setTag('file', tags.file);
            }

            Sentry.captureException(error);
        });
    }

    public static logGraphQLError(error: GraphQLError): void {
        const tags = generateTagsForGraphQLError(error.toJSON());
        this.logError(error.originalError ?? error, tags);
    }
}

export default SentryErrHandler;
