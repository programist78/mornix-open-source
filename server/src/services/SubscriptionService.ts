import SubscriptionModel from '../models/SubscriptionModel';
import { ISubscription } from '../types/ISubscription';
import { type FilterQuery, mongo } from 'mongoose';
import { PeriodType, type Subscription, SubscriptionEventType } from '../generated/graphql';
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

type SubscriptionSnapshot = Omit<Subscription, 'id'> & { eventTimestamp: Date };

class SubscriptionService {
    private readonly model: typeof SubscriptionModel = SubscriptionModel;
    private readonly eventModel: typeof SubscriptionEventModel = SubscriptionEventModel;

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

    async recordSubscriptionEvent(input: Partial<ISubscriptionEvent> & { eventId: string }) {
        await this.eventModel.init();
        try {
            const event = await this.eventModel.create(input);
            return { event, inserted: true };
        } catch (error) {
            if (error instanceof mongo.MongoServerError && error.code === 11000) {
                const event = await this.eventModel.findOne({ eventId: input.eventId });
                if (event) return { event, inserted: false };
            }
            throw error;
        }
    }

    async updateCurrentSubscriptionFromEvent(snapshot: SubscriptionSnapshot): Promise<boolean> {
        await this.model.init();
        const filter: FilterQuery<ISubscription> = {
            appUserId: snapshot.appUserId,
            eventId: { $ne: snapshot.eventId },
            $or: [
                { eventTimestamp: { $lte: snapshot.eventTimestamp } },
                { eventTimestamp: null },
            ],
        };
        const update = { $set: snapshot };
        const options = { new: true, runValidators: true };

        try {
            return Boolean(await this.model.findOneAndUpdate(
                filter, update, { ...options, upsert: true }
            ));
        } catch (error) {
            if (!(error instanceof mongo.MongoServerError) || error.code !== 11000) {
                throw error;
            }
            // Another delivery may have inserted a snapshot while this upsert was running.
            return Boolean(
                await this.model.findOneAndUpdate(filter, update, options)
            );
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
