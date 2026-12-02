import axios from 'axios';
import { SubscriptionEventType } from '../../generated/graphql';

type RevenueCatEvent = Record<string, any>;

type CaptureRevenueCatEventInput = {
    distinctId: string;
    event: RevenueCatEvent;
    eventId: string;
    eventTimestamp: Date;
    eventType: string;
};

const EVENT_NAME_BY_TYPE: Partial<Record<SubscriptionEventType, string>> = {
    [SubscriptionEventType.Cancellation]: 'subscription_cancelled',
    [SubscriptionEventType.Uncancellation]: 'subscription_uncancelled',
    [SubscriptionEventType.BillingIssue]: 'subscription_billing_issue',
    [SubscriptionEventType.Expiration]: 'subscription_expired',
    [SubscriptionEventType.ProductChange]: 'subscription_product_changed',
    [SubscriptionEventType.NonRenewingPurchase]: 'subscription_purchased',
    [SubscriptionEventType.SubscriptionPaused]: 'subscription_paused',
    [SubscriptionEventType.SubscriptionExtended]: 'subscription_extended',
    [SubscriptionEventType.TemporaryEntitlementGrant]:
        'subscription_entitlement_granted',
    [SubscriptionEventType.RefundReversed]: 'subscription_refund_reversed',
};

export const captureRevenueCatEventInPostHog = async ({
    distinctId,
    event,
    eventId,
    eventTimestamp,
    eventType,
}: CaptureRevenueCatEventInput) => {
    const apiKey = process.env.POSTHOG_API_KEY?.trim();
    if (!apiKey || process.env.POSTHOG_ENABLED === 'false') return;

    const host =
        process.env.POSTHOG_HOST?.trim() || 'https://eu.i.posthog.com';
    const eventName = getPostHogEventName(eventType, event);
    const subscriptionStatus = getSubscriptionStatus(eventType);

    try {
        await axios.post(
            `${host.replace(/\/$/, '')}/capture/`,
            {
                api_key: apiKey,
                event: eventName,
                timestamp: eventTimestamp.toISOString(),
                properties: {
                    distinct_id: distinctId,
                    $insert_id: eventId,
                    analytics_schema_version: 1,
                    product: 'mornix',
                    event_source: 'revenuecat_webhook',
                    revenuecat_event_type: eventType,
                    product_id: getString(event.product_id),
                    new_product_id: getString(event.new_product_id),
                    period_type: getString(event.period_type),
                    store: getString(event.store),
                    environment: getString(event.environment),
                    price: getNumber(event.price),
                    price_in_purchased_currency: getNumber(
                        event.price_in_purchased_currency
                    ),
                    currency: getString(event.currency),
                    country_code: getString(event.country_code),
                    offering_id: getString(event.presented_offering_id),
                    is_trial_conversion:
                        typeof event.is_trial_conversion === 'boolean'
                            ? event.is_trial_conversion
                            : undefined,
                    renewal_number: getNumber(event.renewal_number),
                    cancel_reason: getString(event.cancel_reason),
                    expiration_reason: getString(event.expiration_reason),
                    ...(subscriptionStatus
                        ? {
                              $set: {
                                  subscription_status: subscriptionStatus,
                              },
                          }
                        : {}),
                },
            },
            { timeout: 2000 }
        );
    } catch (error) {
        console.warn(
            `PostHog could not capture RevenueCat event ${eventId}`,
            error
        );
    }
};

const getPostHogEventName = (
    eventType: string,
    event: RevenueCatEvent
) => {
    if (eventType === SubscriptionEventType.InitialPurchase) {
        return event.period_type === 'TRIAL'
            ? 'subscription_trial_started'
            : 'subscription_purchased';
    }

    if (eventType === SubscriptionEventType.Renewal) {
        return event.is_trial_conversion === true
            ? 'subscription_trial_converted'
            : 'subscription_renewed';
    }

    return (
        EVENT_NAME_BY_TYPE[eventType as SubscriptionEventType] ??
        'subscription_event_received'
    );
};

const getSubscriptionStatus = (eventType: string) => {
    switch (eventType) {
        case SubscriptionEventType.Cancellation:
            return 'cancelling';
        case SubscriptionEventType.BillingIssue:
            return 'billing_issue';
        case SubscriptionEventType.Expiration:
            return 'inactive';
        case SubscriptionEventType.SubscriptionPaused:
            return 'paused';
        case SubscriptionEventType.InitialPurchase:
        case SubscriptionEventType.Renewal:
        case SubscriptionEventType.Uncancellation:
        case SubscriptionEventType.ProductChange:
        case SubscriptionEventType.NonRenewingPurchase:
        case SubscriptionEventType.SubscriptionExtended:
        case SubscriptionEventType.TemporaryEntitlementGrant:
        case SubscriptionEventType.RefundReversed:
            return 'active';
        default:
            return undefined;
    }
};

const getString = (value: unknown) =>
    typeof value === 'string' && value.trim()
        ? value.trim().slice(0, 200)
        : undefined;

const getNumber = (value: unknown) => {
    const parsed = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
};
