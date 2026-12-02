import { config } from '../../constants/config/env';
import { elevateError } from '../../errors/elevateError';
import { TgApi } from '../../managers/tg/TgApi';
import { userService } from '../../services';
import subscriptionService from '../../services/SubscriptionService';
import {
    formatTopMissions,
    getAlarmCompletionsCount,
    getTopMissions,
    getUniqueAlarmCompletersCount,
} from './alarmCompletionStats';
import {
    formatRegistrationSourceStats,
    getRegistrationSourceStats,
} from './registrationSourceStats';
import { formatSubscriptionAnalyticsStats } from './subscriptionAnalyticsStats';

export const sendDailyStatistic = async () => {
    try {
        const newUsers24h = await userService.getNewUsersNDaysAgo(1);
        const registrationSourceStats = await getRegistrationSourceStats(
            newUsers24h.map((user) => user._id),
            newUsers24h.length
        );
        const registrationSourceText = formatRegistrationSourceStats(
            registrationSourceStats
        );

        const alarmCompletionsToday = await getAlarmCompletionsCount(1);
        const uniqueAlarmCompletersToday =
            await getUniqueAlarmCompletersCount(1);
        const topMissionsToday = await getTopMissions(1);
        const topMissionsText = formatTopMissions(topMissionsToday);

        const subscriptionAnalytics =
            await subscriptionService.getSubscriptionAnalyticsNDaysAgo(1);
        const subscriptionAnalyticsText = formatSubscriptionAnalyticsStats(
            subscriptionAnalytics
        );

        const message = `
📊 Daily Statistic (last 24 hours)

Registrations - ${newUsers24h.length}
By source:
${registrationSourceText}

Morning Success:
Alarm completions - ${alarmCompletionsToday}
Unique users completed alarm - ${uniqueAlarmCompletersToday}

Top missions:
${topMissionsText}

Subscriptions:
${subscriptionAnalyticsText}
        `.trim();

        TgApi.sendMessage(Number(config.TG_STATISTICS.CHAT_ID), message);
    } catch (error) {
        elevateError(error);
    }
};
