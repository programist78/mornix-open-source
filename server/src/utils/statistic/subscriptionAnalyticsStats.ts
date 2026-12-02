import { SubscriptionAnalyticsStats } from '../../services/SubscriptionService';

export const formatSubscriptionAnalyticsStats = (
    stats: SubscriptionAnalyticsStats
) =>
    `
Trials started - ${stats.trialsStarted}
Paid initial purchases - ${stats.paidInitialPurchases}
Renewals - ${stats.renewals}
Cancellations - ${stats.cancellations}
Expirations - ${stats.expirations}
Billing issues - ${stats.billingIssues}
Active subscribers - ${stats.activeSubscribers}
Revenue - ${stats.revenue.toFixed(2)}
`.trim();
