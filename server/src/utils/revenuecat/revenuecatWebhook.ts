import type { Request, Response } from 'express';
import { Types } from 'mongoose';
import {
    Environment,
    PeriodType,
    Store,
    SubscriptionEventType,
} from '../../generated/graphql';
import UserModel from '../../models/UserModel';
import subscriptionService from '../../services/SubscriptionService';
import referralProgramService from '../../services/ReferralProgramService';
import { captureRevenueCatEventInPostHog } from './posthogRevenueCat';

type RevenueCatEvent = Record<string, unknown>;

const isRecord = (value: unknown): value is RevenueCatEvent =>
    value !== null && typeof value === 'object' && !Array.isArray(value);

const currentSubscriptionEventTypes = new Set<string>([
    SubscriptionEventType.InitialPurchase,
    SubscriptionEventType.Renewal,
    SubscriptionEventType.ProductChange,
    SubscriptionEventType.Cancellation,
    SubscriptionEventType.BillingIssue,
    SubscriptionEventType.Uncancellation,
    SubscriptionEventType.NonRenewingPurchase,
    SubscriptionEventType.SubscriptionPaused,
    SubscriptionEventType.Expiration,
    SubscriptionEventType.SubscriptionExtended,
    SubscriptionEventType.TemporaryEntitlementGrant,
    SubscriptionEventType.RefundReversed,
]);

const getString = (value: unknown) =>
    typeof value === 'string' && value.trim() ? value : undefined;

const getNumber = (value: unknown) => {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : undefined;
    }

    if (typeof value === 'string' && value.trim()) {
        const parsedValue = Number(value);

        return Number.isFinite(parsedValue) ? parsedValue : undefined;
    }

    return undefined;
};

const getStringArray = (value: unknown) =>
    Array.isArray(value)
        ? value
              .map((item) => getString(item))
              .filter((item): item is string => Boolean(item))
        : undefined;

const toDate = (ms: unknown) => {
    const value = getNumber(ms);

    if (!value) {
        return undefined;
    }

    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date : undefined;
};

const getEnumValue = <T extends string>(
    value: string | undefined,
    enumValues: T[],
    fallback: T
) => {
    if (value && enumValues.includes(value as T)) {
        return value as T;
    }

    return fallback;
};

const parseEvent = (body: unknown): RevenueCatEvent | undefined => {
    const text = Buffer.isBuffer(body) ? body.toString('utf8') : body;
    try {
        const payload: unknown = typeof text === 'string' ? JSON.parse(text) : text;
        if (!isRecord(payload)) return undefined;

        const event = payload.event ?? payload;
        return isRecord(event) ? event : undefined;
    } catch (error) {
        if (error instanceof SyntaxError) return undefined;
        throw error;
    }
};

const getEventId = (event: RevenueCatEvent) =>
    getString(event.id) ?? getString(event.virtual_currency_transaction_id);

const getEventTimestamp = (event: RevenueCatEvent) =>
    toDate(event.event_timestamp_ms) ?? new Date();

const getProductId = (event: RevenueCatEvent) =>
    getString(event.product_id) ?? getString(event.new_product_id);

const getUserIdCandidates = (event: RevenueCatEvent) => {
    const candidates = [
        getString(event.app_user_id),
        getString(event.original_app_user_id),
        ...(getStringArray(event.aliases) ?? []),
    ].filter((value): value is string => Boolean(value));

    return [...new Set(candidates)].filter((value) =>
        Types.ObjectId.isValid(value)
    );
};

const getExperiment = (event: RevenueCatEvent) => {
    if (Array.isArray(event.experiments) && isRecord(event.experiments[0])) {
        return event.experiments[0];
    }

    return event;
};

const getSubscriptionEventInput = (
    event: RevenueCatEvent,
    eventId: string,
    eventType: string,
    eventTimestamp: Date
) => {
    const experiment = getExperiment(event);

    return {
        eventId,
        appId: getString(event.app_id),
        eventType,
        appUserId: getString(event.app_user_id),
        originalAppUserId: getString(event.original_app_user_id),
        aliases: getStringArray(event.aliases),
        productId: getString(event.product_id),
        newProductId: getString(event.new_product_id),
        entitlementId: getString(event.entitlement_id),
        entitlementIds: getStringArray(event.entitlement_ids),
        store: getString(event.store),
        environment: getString(event.environment),
        periodType: getString(event.period_type),
        transactionId: getString(event.transaction_id),
        originalTransactionId: getString(event.original_transaction_id),
        eventTimestamp,
        webhookVerifiedAt: new Date(),
        purchasedAt: toDate(event.purchased_at_ms),
        expirationAt: toDate(event.expiration_at_ms),
        gracePeriodExpirationAt: toDate(event.grace_period_expiration_at_ms),
        autoResumeAt: toDate(event.auto_resume_at_ms),
        price: getNumber(event.price),
        priceInPurchasedCurrency: getNumber(event.price_in_purchased_currency),
        currency: getString(event.currency),
        countryCode: getString(event.country_code),
        presentedOfferingId: getString(event.presented_offering_id),
        offerCode: getString(event.offer_code),
        isFamilyShare:
            typeof event.is_family_share === 'boolean'
                ? event.is_family_share
                : undefined,
        isTrialConversion:
            typeof event.is_trial_conversion === 'boolean'
                ? event.is_trial_conversion
                : undefined,
        cancelReason: getString(event.cancel_reason),
        expirationReason: getString(event.expiration_reason),
        renewalNumber: getNumber(event.renewal_number),
        commissionPercentage: getNumber(event.commission_percentage),
        taxPercentage: getNumber(event.tax_percentage),
        takehomePercentage: getNumber(event.takehome_percentage),
        transferredFrom: getStringArray(event.transferred_from),
        transferredTo: getStringArray(event.transferred_to),
        experimentId: getString(experiment.experiment_id),
        experimentVariant: getString(experiment.experiment_variant),
        offeringId: getString(experiment.offering_id),
        enrolledAt: toDate(experiment.enrolled_at_ms),
        adjustments: Array.isArray(event.adjustments)
            ? event.adjustments
            : undefined,
        subscriberAttributes: isRecord(event.subscriber_attributes)
            ? event.subscriber_attributes
            : undefined,
        rawEvent: event,
    };
};

const isEventActive = (
    eventType: string,
    expirationAt?: Date,
    gracePeriodExpirationAt?: Date
) => {
    const now = Date.now();
    const isExpired = expirationAt ? expirationAt.getTime() <= now : false;

    switch (eventType) {
        case SubscriptionEventType.Expiration:
            return false;
        case SubscriptionEventType.BillingIssue:
            return gracePeriodExpirationAt
                ? gracePeriodExpirationAt.getTime() > now
                : !isExpired;
        case SubscriptionEventType.TemporaryEntitlementGrant:
            return Boolean(expirationAt && expirationAt.getTime() > now);
        default:
            return !isExpired;
    }
};

const getCurrentSubscriptionInput = (
    event: RevenueCatEvent,
    eventId: string,
    eventType: string,
    eventTimestamp: Date
) => {
    if (!currentSubscriptionEventTypes.has(eventType)) {
        return null;
    }

    const appUserId = getString(event.app_user_id);
    const productId = getProductId(event);
    const store = getString(event.store);

    if (!appUserId || !productId || !store) {
        return null;
    }

    const expirationAt = toDate(event.expiration_at_ms);
    const gracePeriodExpirationAt = toDate(event.grace_period_expiration_at_ms);
    const periodTypeFallback =
        eventType === SubscriptionEventType.TemporaryEntitlementGrant
            ? PeriodType.Promotional
            : PeriodType.Normal;

    return {
        eventId,
        appUserId,
        originalAppUserId: getString(event.original_app_user_id),
        productId,
        entitlementId: getString(event.entitlement_id),
        entitlementIds: getStringArray(event.entitlement_ids),
        store: getEnumValue(
            getString(event.store),
            Object.values(Store),
            Store.TestStore
        ),
        environment: getEnumValue(
            getString(event.environment),
            Object.values(Environment),
            Environment.Production
        ),
        periodType: getEnumValue(
            getString(event.period_type),
            Object.values(PeriodType),
            periodTypeFallback
        ),
        transactionId: getString(event.transaction_id),
        originalTransactionId: getString(event.original_transaction_id),
        eventType: getEnumValue(
            eventType,
            Object.values(SubscriptionEventType),
            SubscriptionEventType.Test
        ),
        eventTimestamp,
        purchasedAt: toDate(event.purchased_at_ms) ?? eventTimestamp,
        expirationAt,
        isActive: isEventActive(
            eventType,
            expirationAt,
            gracePeriodExpirationAt
        ),
        currency: getString(event.currency) ?? 'USD',
        price: getNumber(event.price) ?? 0,
        countryCode: getString(event.country_code) ?? 'US',
        presentedOfferingId: getString(event.presented_offering_id),
        offerCode: getString(event.offer_code),
        isFamilyShare: Boolean(event.is_family_share),
    };
};

const markUserAsRevenueCatManaged = async (event: RevenueCatEvent) => {
    const userIdCandidates = getUserIdCandidates(event);

    for (const userId of userIdCandidates) {
        const updatedUser = await UserModel.findByIdAndUpdate(
            userId,
            {
                isManualSubscription: false,
            },
            { runValidators: true }
        );

        if (updatedUser) {
            return;
        }
    }

    console.warn(
        `RevenueCat webhook could not find a user for event ${getEventId(
            event
        )}`
    );
};

export const revenuecatWebhook = async (req: Request, res: Response) => {
    const incoming = parseEvent(req.body);
    if (!incoming) return res.status(400).send('Invalid payload');

    const incomingType = getString(incoming.type);
    const eventId = getEventId(incoming);
    if (!incomingType || !eventId) return res.status(400).send('Invalid event');

    try {
        const { event: stored, inserted } = await subscriptionService.recordSubscriptionEvent(
            getSubscriptionEventInput(incoming, eventId, incomingType, getEventTimestamp(incoming))
        );
        const { rawEvent: event, eventTimestamp, eventType } = stored;

        const appUserId = getString(event.app_user_id);
        if (
            appUserId && Types.ObjectId.isValid(appUserId) &&
            (eventType === SubscriptionEventType.InitialPurchase ||
                eventType === SubscriptionEventType.Renewal)
        ) {
            await referralProgramService.markReferredAsPaid(appUserId);
        }

        const snapshot = getCurrentSubscriptionInput(event, eventId, eventType, eventTimestamp);
        if (snapshot && await subscriptionService.updateCurrentSubscriptionFromEvent(snapshot)) {
            try {
                await markUserAsRevenueCatManaged(event);
            } catch (error) {
                console.warn(
                    `RevenueCat webhook could not update user ${snapshot.appUserId}`,
                    error
                );
            }
        }

        const postHogDistinctId = getUserIdCandidates(event)[0];
        if (postHogDistinctId) {
            await captureRevenueCatEventInPostHog({
                distinctId: postHogDistinctId,
                event,
                eventId,
                eventTimestamp,
                eventType,
            });
        }

        return res.status(200).send(inserted ? 'OK' : 'Already processed');
    } catch (error) {
        console.error(`RevenueCat delivery ${eventId} failed`, error);
        return res.status(500).send('Unable to process webhook');
    }
};
