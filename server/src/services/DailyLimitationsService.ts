import DailyLimitationsModel from '../models/DailyLimitationsModel';

class DailyLimitationsService {
    private model: typeof DailyLimitationsModel = DailyLimitationsModel;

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
            dateStart.setTime(dateStart.getTime() - daysAgo * 24 * 60 * 60 * 1000);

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
            dateStart.setTime(dateStart.getTime() - checkPeriodDays * 24 * 60 * 60 * 1000);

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

            const ONE_DAY = 24 * 60 * 60 * 1000;

            const conditions = userRegistrations.map((user) => {
                const dayStart = new Date(
                    user.registeredAt.getTime() + retentionDay * ONE_DAY
                );
                const dayEnd = new Date(dayStart.getTime() + ONE_DAY);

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
        type:
            | 'usedScanner'
            | 'usedUploadImage'
            | 'usedFixScanner'
            | 'usedChatMessage'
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
            if (dailyLimitations.usedScanner > 50) {
                throw new Error(
                    "You have reached the maximum number of scans for today, if it's not your case, please contact support"
                );
            }
            if (dailyLimitations.usedUploadImage > 100) {
                throw new Error(
                    "You have reached the maximum number of uploads for today, if it's not your case, please contact support"
                );
            }
            if (dailyLimitations.usedFixScanner > 100) {
                throw new Error(
                    "You have reached the maximum number of fixes for today, if it's not your case, please contact support"
                );
            }
            if (dailyLimitations.usedChatMessage > 100) {
                throw new Error(
                    "You have reached the maximum number of chat messages for today, if it's not your case, please contact support"
                );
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
