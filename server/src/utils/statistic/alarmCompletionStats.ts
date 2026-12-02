import { Types } from 'mongoose';
import OneAlarmStatisticModel from '../../models/OneAlarmStatisticModel';

interface TopMissionStat {
    mission: string;
    count: number;
}

interface UserCompletedDays {
    _id: Types.ObjectId;
    completedDays: string[];
}

export interface WeeklyHabitStats {
    usersWith1CompletedMorning: number;
    usersWith2CompletedMornings: number;
    usersWith3CompletedMornings: number;
    usersWith5PlusCompletedMornings: number;
    averageCompletedMorningsPerActiveUser: number;
    dauWauStickiness: number;
    usersWith3PlusDayStreak: number;
}

const getDateStart = (daysAgo: number) => {
    const dateStart = new Date();
    dateStart.setTime(dateStart.getTime() - daysAgo * 24 * 60 * 60 * 1000);

    return dateStart;
};

const getConsecutiveDayCount = (completedDays: string[]) => {
    if (!completedDays.length) {
        return 0;
    }

    const sortedTimes = [...new Set(completedDays)]
        .map((day) => new Date(`${day}T00:00:00.000Z`).getTime())
        .sort((a, b) => a - b);

    let longestStreak = 1;
    let currentStreak = 1;
    const oneDayMs = 24 * 60 * 60 * 1000;

    for (let index = 1; index < sortedTimes.length; index += 1) {
        if (sortedTimes[index] - sortedTimes[index - 1] === oneDayMs) {
            currentStreak += 1;
        } else {
            currentStreak = 1;
        }

        longestStreak = Math.max(longestStreak, currentStreak);
    }

    return longestStreak;
};

export const getAlarmCompletionsCount = async (daysAgo: number) => {
    return OneAlarmStatisticModel.countDocuments({
        createdAt: {
            $gte: getDateStart(daysAgo),
        },
    });
};

export const getUniqueAlarmCompletersCount = async (daysAgo: number) => {
    const uniqueUserIds = await OneAlarmStatisticModel.distinct('userId', {
        createdAt: {
            $gte: getDateStart(daysAgo),
        },
    });

    return uniqueUserIds.length;
};

export const getTopMissions = async (
    daysAgo: number,
    limit = 5
): Promise<TopMissionStat[]> => {
    const stats = await OneAlarmStatisticModel.aggregate<{
        _id: string;
        count: number;
    }>([
        {
            $match: {
                createdAt: {
                    $gte: getDateStart(daysAgo),
                },
            },
        },
        {
            $group: {
                _id: '$mission',
                count: { $sum: 1 },
            },
        },
        {
            $sort: {
                count: -1,
            },
        },
        {
            $limit: limit,
        },
    ]);

    return stats.map((item) => ({
        mission: item._id || 'Unknown',
        count: item.count,
    }));
};

export const getWeeklyHabitStats = async (): Promise<WeeklyHabitStats> => {
    const dateStart = getDateStart(7);
    const perUserCompletedDays =
        await OneAlarmStatisticModel.aggregate<UserCompletedDays>([
            {
                $match: {
                    createdAt: {
                        $gte: dateStart,
                    },
                },
            },
            {
                $group: {
                    _id: {
                        userId: '$userId',
                        day: {
                            $dateToString: {
                                format: '%Y-%m-%d',
                                date: '$createdAt',
                            },
                        },
                    },
                },
            },
            {
                $group: {
                    _id: '$_id.userId',
                    completedDays: { $addToSet: '$_id.day' },
                },
            },
        ]);

    const activeUsers = perUserCompletedDays.length;

    if (activeUsers === 0) {
        return {
            usersWith1CompletedMorning: 0,
            usersWith2CompletedMornings: 0,
            usersWith3CompletedMornings: 0,
            usersWith5PlusCompletedMornings: 0,
            averageCompletedMorningsPerActiveUser: 0,
            dauWauStickiness: 0,
            usersWith3PlusDayStreak: 0,
        };
    }

    const completedMorningCounts = perUserCompletedDays.map(
        (item) => item.completedDays.length
    );
    const totalCompletedMornings = completedMorningCounts.reduce(
        (sum, count) => sum + count,
        0
    );

    return {
        usersWith1CompletedMorning: completedMorningCounts.filter(
            (count) => count === 1
        ).length,
        usersWith2CompletedMornings: completedMorningCounts.filter(
            (count) => count === 2
        ).length,
        usersWith3CompletedMornings: completedMorningCounts.filter(
            (count) => count === 3
        ).length,
        usersWith5PlusCompletedMornings: completedMorningCounts.filter(
            (count) => count >= 5
        ).length,
        averageCompletedMorningsPerActiveUser:
            totalCompletedMornings / activeUsers,
        dauWauStickiness: (totalCompletedMornings / 7 / activeUsers) * 100,
        usersWith3PlusDayStreak: perUserCompletedDays.filter(
            (item) => getConsecutiveDayCount(item.completedDays) >= 3
        ).length,
    };
};

export const formatTopMissions = (stats: TopMissionStat[]) => {
    if (!stats.length) {
        return 'No mission completions';
    }

    return stats.map((item) => `${item.mission} - ${item.count}`).join('\n');
};

export const formatWeeklyHabitStats = (stats: WeeklyHabitStats) =>
    `
Users with 1 completed morning - ${stats.usersWith1CompletedMorning}
Users with 2 completed mornings - ${stats.usersWith2CompletedMornings}
Users with 3 completed mornings - ${stats.usersWith3CompletedMornings}
Users with 5+ completed mornings - ${stats.usersWith5PlusCompletedMornings}
Avg completed mornings / active user - ${stats.averageCompletedMorningsPerActiveUser.toFixed(
        2
    )}
DAU/WAU stickiness - ${stats.dauWauStickiness.toFixed(1)}%
Users with 3+ day streak - ${stats.usersWith3PlusDayStreak}
`.trim();
