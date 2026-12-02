import mongoose, { Schema } from 'mongoose';
import { ISubscription } from '../types/ISubscription';
import { Store, SubscriptionEventType } from '../generated/graphql';
import { Environment } from '../generated/graphql';
import { PeriodType } from '../generated/graphql';

const subscriptionSchema: Schema = new Schema<ISubscription>(
    {
        eventId: {
            type: String,
            required: true,
        },
        appUserId: {
            type: String,
            required: true,
        },
        originalAppUserId: {
            type: String,
        },
        productId: {
            type: String,
            required: true,
        },
        entitlementId: {
            type: String,
        },
        entitlementIds: {
            type: [String],
        },
        store: {
            type: String,
            required: true,
            enum: Object.values(Store),
        },
        environment: {
            type: String,
            required: true,
            enum: Object.values(Environment),
        },
        periodType: {
            type: String,
            required: true,
            enum: Object.values(PeriodType),
        },
        transactionId: {
            type: String,
        },
        originalTransactionId: {
            type: String,
        },
        eventType: {
            type: String,
            required: true,
            enum: Object.values(SubscriptionEventType),
        },
        eventTimestamp: {
            type: Date,
            required: true,
        },
        purchasedAt: {
            type: Date,
            required: true,
        },
        expirationAt: {
            type: Date,
        },
        isActive: {
            type: Boolean,
            required: true,
        },
        currency: {
            type: String,
            required: true,
        },
        price: {
            type: Number,
            required: true,
        },
        countryCode: {
            type: String,
            required: true,
        },
        presentedOfferingId: {
            type: String,
        },
        offerCode: {
            type: String,
        },
        isFamilyShare: {
            type: Boolean,
            required: true,
        },
    },
    {
        timestamps: true,
        versionKey: false,
        collection: 'subscriptions',
    }
);

subscriptionSchema.index({ eventTimestamp: -1 });
subscriptionSchema.index({ appUserId: 1 }, { unique: true });
subscriptionSchema.index({ isActive: 1 });

const SubscriptionModel = mongoose.model<
    ISubscription,
    mongoose.Model<ISubscription>
>('Subscription', subscriptionSchema);
export default SubscriptionModel;
