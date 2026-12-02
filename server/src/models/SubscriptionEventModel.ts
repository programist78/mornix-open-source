import mongoose, { Schema } from 'mongoose';
import { ISubscriptionEvent } from '../types/ISubscriptionEvent';

const subscriptionEventSchema: Schema = new Schema<ISubscriptionEvent>(
    {
        eventId: {
            type: String,
            required: true,
            unique: true,
        },
        appId: {
            type: String,
        },
        eventType: {
            type: String,
            required: true,
        },
        appUserId: {
            type: String,
            index: true,
        },
        originalAppUserId: {
            type: String,
            index: true,
        },
        aliases: {
            type: [String],
        },
        productId: {
            type: String,
        },
        newProductId: {
            type: String,
        },
        entitlementId: {
            type: String,
        },
        entitlementIds: {
            type: [String],
        },
        store: {
            type: String,
        },
        environment: {
            type: String,
        },
        periodType: {
            type: String,
        },
        transactionId: {
            type: String,
        },
        originalTransactionId: {
            type: String,
        },
        eventTimestamp: {
            type: Date,
            required: true,
            index: true,
        },
        webhookVerifiedAt: {
            type: Date,
        },
        purchasedAt: {
            type: Date,
        },
        expirationAt: {
            type: Date,
        },
        gracePeriodExpirationAt: {
            type: Date,
        },
        autoResumeAt: {
            type: Date,
        },
        price: {
            type: Number,
        },
        priceInPurchasedCurrency: {
            type: Number,
        },
        currency: {
            type: String,
        },
        countryCode: {
            type: String,
        },
        presentedOfferingId: {
            type: String,
        },
        offerCode: {
            type: String,
        },
        isFamilyShare: {
            type: Boolean,
        },
        isTrialConversion: {
            type: Boolean,
        },
        cancelReason: {
            type: String,
        },
        expirationReason: {
            type: String,
        },
        renewalNumber: {
            type: Number,
        },
        commissionPercentage: {
            type: Number,
        },
        taxPercentage: {
            type: Number,
        },
        takehomePercentage: {
            type: Number,
        },
        transferredFrom: {
            type: [String],
        },
        transferredTo: {
            type: [String],
        },
        experimentId: {
            type: String,
        },
        experimentVariant: {
            type: String,
        },
        offeringId: {
            type: String,
        },
        enrolledAt: {
            type: Date,
        },
        adjustments: {
            type: [Schema.Types.Mixed],
        },
        subscriberAttributes: {
            type: Schema.Types.Mixed,
        },
        rawEvent: {
            type: Schema.Types.Mixed,
            required: true,
        },
    },
    {
        timestamps: true,
        versionKey: false,
        collection: 'subscriptionEvents',
    }
);

subscriptionEventSchema.index({ eventTimestamp: -1, eventType: 1 });
subscriptionEventSchema.index({ appUserId: 1, eventTimestamp: -1 });
subscriptionEventSchema.index({ originalAppUserId: 1, eventTimestamp: -1 });

const SubscriptionEventModel = mongoose.model<
    ISubscriptionEvent,
    mongoose.Model<ISubscriptionEvent>
>('SubscriptionEvent', subscriptionEventSchema);

export default SubscriptionEventModel;
