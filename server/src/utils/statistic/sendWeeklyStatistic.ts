import { config } from '../../constants/config/env';
import { elevateError } from '../../errors/elevateError';
import { TgApi } from '../../managers/tg/TgApi';
import { userService } from '../../services';
import dailyLimitationsService from '../../services/DailyLimitationsService';
import subscriptionService from '../../services/SubscriptionService';
import {
    formatWeeklyHabitStats,
    getUniqueAlarmCompletersCount,
    getWeeklyHabitStats,
} from './alarmCompletionStats';
import {
    formatRegistrationSourceStats,
    getRegistrationSourceStats,
} from './registrationSourceStats';
import { formatSubscriptionAnalyticsStats } from './subscriptionAnalyticsStats';

export const sendWeeklyStatistic = async () => {
    try {
        // === Conversion ===
        const newUsers7Days = await userService.getNewUsersNDaysAgo(7);
        const registrationSourceStats = await getRegistrationSourceStats(
            newUsers7Days.map((user) => user._id),
            newUsers7Days.length
        );
        const registrationSourceText = formatRegistrationSourceStats(
            registrationSourceStats
        );
        const subscriptionAnalytics =
            await subscriptionService.getSubscriptionAnalyticsNDaysAgo(7);
        const subscriptionAnalyticsText = formatSubscriptionAnalyticsStats(
            subscriptionAnalytics
        );

        // === WAU ===
        const wau = await getUniqueAlarmCompletersCount(7);
        const weeklyHabitStats = await getWeeklyHabitStats();
        const weeklyHabitStatsText = formatWeeklyHabitStats(weeklyHabitStats);

        // === Retention ===
        // D-N: cohort = users registered between (N+7) and N days ago,
        // check if they had activity on day N after their registration
        const retentionDays = [1, 7, 14, 30];
        const retentionResults: Record<
            string,
            { rate: number; retained: number; cohortSize: number }
        > = {};

        for (const day of retentionDays) {
            const cohort = await userService.getUsersRegisteredBetweenDaysAgo(
                day + 7,
                day
            );

            // Filter only users with subscription
            const cohortIds = cohort.map((u) => u._id.toString());
            const cohortIdsWithSub =
                await subscriptionService.getUserIdsWithSubscription(cohortIds);
            const cohortWithSub = cohort.filter((u) =>
                cohortIdsWithSub.includes(u._id.toString())
            );

            const cohortData = cohortWithSub.map((u) => ({
                userId: u._id.toString(),
                registeredAt: u.createdAt,
            }));

            const retainedCount =
                await dailyLimitationsService.getDayNRetentionCount(
                    cohortData,
                    day
                );

            retentionResults[`D${day}`] = {
                rate:
                    cohortWithSub.length > 0
                        ? (retainedCount / cohortWithSub.length) * 100
                        : 0,
                retained: retainedCount,
                cohortSize: cohortWithSub.length,
            };
        }

        const retentionText = retentionDays
            .map((day) => {
                const result = retentionResults[`D${day}`];

                return `D${day} - ${result.rate.toFixed(1)}% (${
                    result.retained
                }/${result.cohortSize})`;
            })
            .join('\n');

        const message = `
📊 Weekly Statistics (last 7 days)

Conversion:
Registrations - ${newUsers7Days.length}
Trials Started - ${subscriptionAnalytics.trialsStarted}
Paid Initial Purchases - ${subscriptionAnalytics.paidInitialPurchases}

Registration by source:
${registrationSourceText}

Active Users:
Real WAU - ${wau}

Weekly Habit:
${weeklyHabitStatsText}

Subscription Analytics:
${subscriptionAnalyticsText}

Retention:
${retentionText}
        `.trim();

        TgApi.sendMessage(Number(config.TG_STATISTICS.CHAT_ID), message);
    } catch (error) {
        elevateError(error);
    }
};
