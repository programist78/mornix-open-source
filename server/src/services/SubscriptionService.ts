import SubscriptionModel from '../models/SubscriptionModel';
import { ISubscription } from '../types/ISubscription';
import { FilterQuery } from 'mongoose';
import { PeriodType, SubscriptionEventType } from '../generated/graphql';
import SubscriptionEventModel from '../models/SubscriptionEventModel';
import { ISubscriptionEvent } from '../types/ISubscriptionEvent';

export interface SubscriptionAnalyticsStats {
    trialsStarted: number;
    paidInitialPurchases: number;
    renewals: number;
    cancellations: number;
    expirations: number;
    billingIssues: number;
    activeSubscribers: number;
    revenue: number;
}

interface SubscriptionEventAggregationResult {
    _id: {
        eventType: string;
        periodType?: string;
    };
    count: number;
    revenue: number;
}

class SubscriptionService {
    private model: typeof SubscriptionModel = SubscriptionModel;
    private eventModel: typeof SubscriptionEventModel = SubscriptionEventModel;

    async getNumberSubscriptionsNDaysAgo(daysAgo: number) {
        try {
            const dateStart = new Date();
            dateStart.setTime(
                dateStart.getTime() - daysAgo * 24 * 60 * 60 * 1000
            );

            return await this.model.countDocuments({
                createdAt: {
                    $gte: dateStart,
                },
            });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getSubscriptionAnalyticsNDaysAgo(
        daysAgo: number
    ): Promise<SubscriptionAnalyticsStats> {
        try {
            const dateStart = new Date();
            dateStart.setTime(
                dateStart.getTime() - daysAgo * 24 * 60 * 60 * 1000
            );

            const groupedStats =
                await this.eventModel.aggregate<SubscriptionEventAggregationResult>(
                    [
                        {
                            $match: {
                                eventTimestamp: {
                                    $gte: dateStart,
                                },
                            },
                        },
                        {
                            $group: {
                                _id: {
                                    eventType: '$eventType',
                                    periodType: '$periodType',
                                },
                                count: { $sum: 1 },
                                revenue: { $sum: '$price' },
                            },
                        },
                    ]
                );

            const activeSubscribers = await this.model.countDocuments({
                isActive: true,
            });

            const getEventCount = (
                eventType: SubscriptionEventType,
                periodType?: PeriodType
            ) =>
                groupedStats
                    .filter(
                        (item) =>
                            item._id.eventType === eventType &&
                            (!periodType || item._id.periodType === periodType)
                    )
                    .reduce((sum, item) => sum + item.count, 0);

            const paidRevenueEventTypes = new Set<string>([
                SubscriptionEventType.InitialPurchase,
                SubscriptionEventType.Renewal,
                SubscriptionEventType.ProductChange,
                SubscriptionEventType.NonRenewingPurchase,
            ]);

            const revenue = groupedStats
                .filter(
                    (item) =>
                        paidRevenueEventTypes.has(item._id.eventType) &&
                        item._id.periodType !== PeriodType.Trial
                )
                .reduce((sum, item) => sum + item.revenue, 0);

            return {
                trialsStarted: getEventCount(
                    SubscriptionEventType.InitialPurchase,
                    PeriodType.Trial
                ),
                paidInitialPurchases: groupedStats
                    .filter(
                        (item) =>
                            item._id.eventType ===
                                SubscriptionEventType.InitialPurchase &&
                            item._id.periodType !== PeriodType.Trial
                    )
                    .reduce((sum, item) => sum + item.count, 0),
                renewals: getEventCount(SubscriptionEventType.Renewal),
                cancellations: getEventCount(
                    SubscriptionEventType.Cancellation
                ),
                expirations: getEventCount(SubscriptionEventType.Expiration),
                billingIssues: getEventCount(
                    SubscriptionEventType.BillingIssue
                ),
                activeSubscribers,
                revenue,
            };
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getSubscriptionsWithFilter(
        filter: FilterQuery<ISubscription>
    ): Promise<ISubscription[]> {
        try {
            return await this.model.find(filter);
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getUserIdsWithSubscription(userIds: string[]): Promise<string[]> {
        try {
            if (userIds.length === 0) return [];

            const appUserIds = await this.model.distinct('appUserId', {
                appUserId: { $in: userIds },
            });

            return appUserIds.map((id: any) => id.toString());
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getSubscriptionByAppUserId(
        appUserId: string
    ): Promise<ISubscription | null> {
        try {
            return await this.model.findOne({ appUserId });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async createSubscription(input: any) {
        try {
            const subscription = await this.model.create(input);
            return subscription;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async updateSubscriptionByAppUserId(appUserId: string, updateData: any) {
        try {
            const subscription = await this.model.findOneAndUpdate(
                { appUserId },
                updateData,
                { new: true, upsert: true }
            );
            return subscription;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async createSubscriptionEvent(
        input: Partial<ISubscriptionEvent>
    ): Promise<ISubscriptionEvent | null> {
        try {
            return await this.eventModel.create(input);
        } catch (error: any) {
            if (error?.code === 11000) {
                return null;
            }

            console.error(error);
            throw error;
        }
    }

    async updateCurrentSubscriptionFromEvent(
        appUserId: string,
        updateData: any
    ) {
        try {
            const existingSubscription = await this.model.findOne({
                appUserId,
            });

            if (
                existingSubscription?.eventTimestamp &&
                updateData.eventTimestamp < existingSubscription.eventTimestamp
            ) {
                return existingSubscription;
            }

            return await this.model.findOneAndUpdate(
                { appUserId },
                { $set: updateData },
                { new: true, upsert: true, runValidators: true }
            );
        } catch (error: any) {
            if (error?.code === 11000) {
                return await this.model.findOne({ appUserId });
            }

            console.error(error);
            throw error;
        }
    }

    async findLatestSubscriptionByAppUserId(appUserId: string) {
        try {
            const subscription = await this.model
                .findOne({ appUserId })
                .sort({ eventTimestamp: -1 });
            return subscription;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getLatestSubscriptionsPerUserWithFilter(
        filter: FilterQuery<ISubscription>
    ): Promise<ISubscription[]> {
        try {
            return await this.model.aggregate([
                { $match: filter },
                { $sort: { eventTimestamp: -1 } },
                {
                    $group: {
                        _id: '$appUserId',
                        doc: { $first: '$$ROOT' },
                    },
                },
                { $replaceRoot: { newRoot: '$doc' } },
            ]);
        } catch (error) {
            console.error(error);
            throw error;
        }
    }
}
const subscriptionService = new SubscriptionService();
export default subscriptionService;
