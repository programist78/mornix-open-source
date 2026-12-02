export const config = {
    isProductionMode: process.env.PRODUCTION_MODE === 'true',

    isCorsEnabled: process.env.CORS_ENABLED === 'true',

    PRODUCTION_PORTS: [
        process.env.DEVELOPMENT_FRONTEND_URL!,
        process.env.PRODUCTION_FRONTEND_URL!,
    ],

    TG_STATISTICS: {
        CHAT_ID: process.env.TG_CHAT_ID_STATISTICS!,
        ERROR_CHAT_ID: process.env.TG_CHAT_ID_ERROR!,
        TOKEN: process.env.TG_TOKEN_STATISTICS!,
        ENABLED: process.env.TG_ENABLED!,
    },

    MONGO_URI: process.env.MONGO_URI!,

    APPLE_CLIENT_ID: process.env.APPLE_CLIENT_ID?.trim(),
    GOOGLE_CLIENT_IDS: (process.env.GOOGLE_CLIENT_IDS ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    REVENUECAT_WEBHOOK_TOKEN: process.env.REVENUECAT_WEBHOOK_TOKEN?.trim(),
    WAKE_RECEIPT_BASE_URL: process.env.WAKE_RECEIPT_BASE_URL?.replace(/\/+$/, ''),

    AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY!,
    AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY!,
    AWS_REGION: process.env.AWS_REGION!,
    AWS_BUCKET_NAME: process.env.AWS_BUCKET_NAME!,
};
