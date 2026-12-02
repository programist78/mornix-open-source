import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import depthLimit from 'graphql-depth-limit';
import express from 'express';
import { ApolloServer } from '@apollo/server';
import cors from 'cors';
import bodyParser from 'body-parser';
import { connectMainDB } from './configuration/db';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { expressMiddleware } from '@apollo/server/express4';
import { createServer } from 'http';
import { createHash, timingSafeEqual } from 'crypto';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import { resolversArray } from './resolvers/_indexResolvers';
import { loadGraphQLFiles } from './utils';
import { config } from './constants/config/env';
import agenda from './jobs';
import { authService } from './services';
import SentryErrHandler from './errors/sentryErrHandler';
import { sendErrorToTg } from './utils';
import {
    ApolloServerPluginLandingPageLocalDefault,
    ApolloServerPluginLandingPageProductionDefault,
} from '@apollo/server/plugin/landingPage/default';
import { Context } from './types/Context';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import notificationsManager from './managers/tg/notifications/NotificationsManager';
import { setupSocketIOServer } from './utils/socketIO/setupSocketIOServer';
import imageRoutes from './routes/imageRoutes';
import { revenuecatWebhook } from './utils/revenuecat/revenuecatWebhook';

const app = express();
const PORT = process.env.PORT || 4000;

if (config.REVENUECAT_WEBHOOK_TOKEN) {
    const expectedToken = createHash('sha256')
        .update(`Bearer ${config.REVENUECAT_WEBHOOK_TOKEN}`)
        .digest();
    app.post(
        '/api/revenuecat/webhook',
        (req, res, next) => {
            const providedToken = createHash('sha256')
                .update(req.get('Authorization') ?? '')
                .digest();
            if (!timingSafeEqual(providedToken, expectedToken)) {
                return res.sendStatus(401);
            }
            next();
        },
        express.raw({ type: 'application/json' }),
        revenuecatWebhook
    );
}

app.use(bodyParser.json());
app.use(cookieParser());

const httpServer = createServer(app);

const typeDefs = loadGraphQLFiles();

const schema = makeExecutableSchema({
    typeDefs,
    resolvers: {
        Query: { ...resolversArray.Query },
        Mutation: { ...resolversArray.Mutation },
    },
});

const corsOptions = {
    origin: config.isCorsEnabled ? config.PRODUCTION_PORTS : '*',
    credentials: true,
};

app.use(cors(corsOptions));

const limiter = rateLimit({
    windowMs: 10 * 60 * 1000, // 10 хвилин
    max: 500, // обмеження запитів
    standardHeaders: true,
    legacyHeaders: false,
    message: 'Too many requests from this IP, please try again later',
});

// const csrfProtection = csrf({ cookie: true });

app.use('/graphql', (req, res, next) => {
    if (config.isProductionMode) {
        // checkSuspiciousActivity(req);
    }
    next();
});

app.use('/graphql', limiter);

const server = new ApolloServer({
    schema,
    introspection: !config.isProductionMode, // Увімкнено тільки для development
    formatError: (error) => {
        const formattedError = SentryErrHandler.formatGraphQLError(error);
        return error;
    },
    plugins: [
        config.isProductionMode
            ? ApolloServerPluginLandingPageProductionDefault({
                  graphRef: 'my-graph-id@my-graph-variant',
                  footer: false,
              })
            : ApolloServerPluginLandingPageLocalDefault({ footer: false }),
        ApolloServerPluginDrainHttpServer({ httpServer }),
        {
            async requestDidStart() {
                return {
                    async didEncounterErrors(requestContext) {
                        const userId = (requestContext.contextValue as Context)?.userId;
                        for (const error of requestContext.errors) {
                            const formattedError = SentryErrHandler.formatGraphQLError(error);
                            sendErrorToTg(formattedError, userId);
                        }
                    },
                };
            },
        },
    ],
    validationRules: [depthLimit(8)],
});

async function startServer() {
    await server.start();

    await connectMainDB();

    notificationsManager.start();

    app.use(
        '/graphql',
        expressMiddleware(server, {
            context: async ({ req }) => {
                let userId = null;

                const token = req.headers.authorization
                    ? req.headers.authorization.split(' ')[1]
                    : '';

                if (token) {
                    userId = authService.getUserIdFromToken(token);
                }

                return {
                    token,
                    userId,
                };
            },
        }) as express.RequestHandler
    );

    app.use('/image', imageRoutes);

    if (config.isProductionMode) {
        await agenda.start();
        await agenda.every('0 18 * * 5', 'sendWeeklyStatistic');
        await agenda.every('0 18 * * *', 'sendDailyStatistic');
        // await agenda.every('0 18 * * 5', 'sendEmailMarketingStatistic'); // Friday 18:00
        // await agenda.every('0 18 * * 5', 'sendNotificationMarketingStatistic'); // Friday 18:00
        // await agenda.every('0 12 * * *', [
        //     'sendUpdateWeightReminders',
        //     'sendLogFoodReminders',
        // ]);
        // await agenda.every('10 minutes', 'sendDailyNotificationsWithTimezone');

        // Schedule email marketing campaigns
        // await scheduleEmailCampaigns();

        // Schedule notification marketing campaigns
        // await scheduleNotificationCampaigns();

        // Schedule email analytics tracking
        // await scheduleEmailAnalytics(agenda);

        // Schedule notification analytics tracking
        // await scheduleNotificationAnalytics(agenda);
    }

    setupSocketIOServer(httpServer);

    httpServer.listen({ port: Number(PORT), host: process.env.HOST || '127.0.0.1' });
}

startServer().then(() => {
    console.log(
        `For using Apollo Server click here: http://localhost:${PORT}/graphql`
    );
});
