import { Types } from 'mongoose';
import UserInfoModel from '../../models/UserInfoModel';

export interface RegistrationSourceStat {
    source: string;
    count: number;
    percentage: number;
}

interface SourceAggregationResult {
    _id: string;
    count: number;
}

export const getRegistrationSourceStats = async (
    userIds: Types.ObjectId[],
    totalRegistrations: number
): Promise<RegistrationSourceStat[]> => {
    if (!userIds.length || totalRegistrations <= 0) {
        return [];
    }

    const groupedBySource = await UserInfoModel.aggregate<SourceAggregationResult>([
        {
            $match: {
                userId: { $in: userIds },
            },
        },
        {
            $group: {
                _id: '$referralSource',
                count: { $sum: 1 },
            },
        },
        {
            $sort: { count: -1 },
        },
    ]);

    return groupedBySource
        .filter((item) => item.count > 0)
        .map((item) => ({
            source: item._id,
            count: item.count,
            percentage: (item.count / totalRegistrations) * 100,
        }));
};

export const formatRegistrationSourceStats = (
    stats: RegistrationSourceStat[]
): string => {
    if (!stats.length) {
        return 'No source data';
    }

    return stats
        .map(
            (item) =>
                `${item.source} - ${item.count} (${item.percentage.toFixed(1)}%)`
        )
        .join('\n');
};
