import DailyLimitationsModel from '../models/DailyLimitationsModel';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAILY_LIMITS = {
    usedScanner: { limit: 50, label: 'scans' },
    usedUploadImage: { limit: 100, label: 'uploads' },
    usedFixScanner: { limit: 100, label: 'fixes' },
    usedChatMessage: { limit: 100, label: 'chat messages' },
} as const;

type UsageCounter = keyof typeof DAILY_LIMITS;
const usageCounters = Object.keys(DAILY_LIMITS) as UsageCounter[];

class DailyLimitationsService {
    private readonly model: typeof DailyLimitationsModel = DailyLimitationsModel;

    async hasAnyLimitationsByUserId(userId: string): Promise<boolean> {
        try {
            const hasLimitations = await this.model.exists({ userId });
            return Boolean(hasLimitations);
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getUniqueUsersLimitationsInLastNDays(
        daysAgo: number,
        type?: 'usedScanner' | 'usedChatMessage'
    ) {
        try {
            const dateStart = new Date();
            dateStart.setTime(dateStart.getTime() - daysAgo * DAY_MS);

            const uniqueUserIds = await this.model.distinct('userId', {
                createdAt: {
                    $gte: dateStart,
                },
                ...(type ? { [type]: { $gt: 0 } } : {}),
            });

            return uniqueUserIds.length;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async filterUsersWithActivity(userIds: string[]): Promise<string[]> {
        try {
            if (userIds.length === 0) {
                return [];
            }

            const usersWithActivity = await this.model.distinct('userId', {
                userId: { $in: userIds },
            });

            return usersWithActivity.map((id) => id.toString());
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getRetainedUsersCount(
        userIds: string[],
        checkPeriodDays: number = 7
    ): Promise<number> {
        try {
            if (userIds.length === 0) {
                return 0;
            }

            const dateStart = new Date();
            dateStart.setTime(dateStart.getTime() - checkPeriodDays * DAY_MS);

            const retainedUserIds = await this.model.distinct('userId', {
                userId: { $in: userIds },
                createdAt: {
                    $gte: dateStart,
                },
            });

            return retainedUserIds.length;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getDayNRetentionCount(
        userRegistrations: Array<{ userId: string; registeredAt: Date }>,
        retentionDay: number
    ): Promise<number> {
        try {
            if (userRegistrations.length === 0) return 0;

            const conditions = userRegistrations.map((user) => {
                const dayStart = new Date(
                    user.registeredAt.getTime() + retentionDay * DAY_MS
                );
                const dayEnd = new Date(dayStart.getTime() + DAY_MS);

                return {
                    userId: user.userId,
                    createdAt: { $gte: dayStart, $lt: dayEnd },
                };
            });

            const retainedUserIds = await this.model.distinct('userId', {
                $or: conditions,
            });

            return retainedUserIds.length;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async incrementDailyLimitations(
        userId: string,
        type: UsageCounter
    ) {
        try {
            const startOfDay = new Date();
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date();
            endOfDay.setHours(23, 59, 59, 999);
            const dailyLimitations = await this.model.findOneAndUpdate(
                { userId, createdAt: { $gte: startOfDay, $lte: endOfDay } },
                { $inc: { [type]: 1 } },
                { upsert: true, new: true }
            );
            for (const counter of usageCounters) {
                const { limit, label } = DAILY_LIMITS[counter];
                if (dailyLimitations[counter] > limit) {
                    throw new Error(
                        `You have reached the maximum number of ${label} for today, if it's not your case, please contact support`
                    );
                }
            }
            return dailyLimitations;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }
}

const dailyLimitationsService = new DailyLimitationsService();
export default dailyLimitationsService;
