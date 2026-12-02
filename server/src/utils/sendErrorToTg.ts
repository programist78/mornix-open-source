import { GraphQLFormattedError } from 'graphql';
import { config } from '../constants/config/env';
import { TgApi } from '../managers/tg/TgApi';

export const sendErrorToTg = (error: GraphQLFormattedError | string, userId?: string | null): void => {
    try {
        const userIdText = userId ? `\n👤 UserId: ${userId}` : '';

        if (typeof error === 'string') {
            TgApi.sendMessage(
                Number(config.TG_STATISTICS.ERROR_CHAT_ID),
                `Error: ${error}${userIdText}`
            );
        } else {
            if (error.message.includes('Token is missing.') || error.message.includes('User not authenticated')) {
                return;
            }
            TgApi.sendMessage(
                Number(config.TG_STATISTICS.ERROR_CHAT_ID),
                `Error: ${JSON.stringify(error)}${userIdText}`
            );
        }
    } catch (error) {
        console.error(error);
        return;
    }
};
