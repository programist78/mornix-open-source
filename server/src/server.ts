import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import express from 'express';
import bodyParser from 'body-parser';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import depthLimit from 'graphql-depth-limit';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import {
    ApolloServerPluginLandingPageLocalDefault,
    ApolloServerPluginLandingPageProductionDefault,
} from '@apollo/server/plugin/landingPage/default';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { connectMainDB } from './configuration/db';
import { config } from './constants/config/env';
import SentryErrHandler from './errors/sentryErrHandler';
import notificationsManager from './managers/tg/notifications/NotificationsManager';
import { resolversArray } from './resolvers/_indexResolvers';
import imageRoutes from './routes/imageRoutes';
import authService from './services/AuthService';
import { loadGraphQLFiles } from './utils/loadGraphQLFiles';
import { revenuecatWebhook } from './utils/revenuecat/revenuecatWebhook';
import { sendErrorToTg } from './utils/sendErrorToTg';
import { setupSocketIOServer } from './utils/socketIO/setupSocketIOServer';

interface GraphQLContext {
    token: string;
    userId: string | null;
}

const app = express();
const httpServer = createServer(app);
const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || '127.0.0.1';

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
app.use(
    cors({
        origin: config.isCorsEnabled ? config.PRODUCTION_PORTS : '*',
        credentials: true,
    })
);
app.use('/image', imageRoutes);

const graphqlServer = new ApolloServer<GraphQLContext>({
    schema: makeExecutableSchema({
        typeDefs: loadGraphQLFiles(),
        resolvers: resolversArray,
    }),
    introspection: !config.isProductionMode,
    plugins: [
        config.isProductionMode
            ? ApolloServerPluginLandingPageProductionDefault({ footer: false })
            : ApolloServerPluginLandingPageLocalDefault({ footer: false }),
        ApolloServerPluginDrainHttpServer({ httpServer }),
        {
            async requestDidStart() {
                return {
                    async didEncounterErrors({ contextValue, errors }) {
                        for (const error of errors) {
                            SentryErrHandler.logGraphQLError(error);
                            const { message, locations, path } = error;
                            sendErrorToTg(
                                { message, locations, path },
                                contextValue?.userId
                            );
                        }
                    },
                };
            },
        },
    ],
    validationRules: [depthLimit(8)],
});

async function startServer() {
    if (!process.env.MONGO_URI?.trim() || !process.env.JWT_SECRET?.trim()) {
        throw new Error('MONGO_URI and JWT_SECRET are required');
    }

    await connectMainDB();
    await graphqlServer.start();
    notificationsManager.start();

    app.use(
        '/graphql',
        rateLimit({
            windowMs: 10 * 60 * 1000,
            max: 500,
            standardHeaders: true,
            legacyHeaders: false,
            message: 'Too many requests from this IP, please try again later',
        }),
        expressMiddleware(graphqlServer, {
            context: async ({ req }) => {
                const token = req.get('Authorization')?.split(' ')[1] ?? '';
                return {
                    token,
                    userId: token
                        ? authService.getUserIdFromToken(token)
                        : null,
                };
            },
        })
    );

    if (config.isProductionMode) {
        const { default: agenda } = await import('./jobs');
        await agenda.start();
        await agenda.every('0 18 * * 5', 'sendWeeklyStatistic');
        await agenda.every('0 18 * * *', 'sendDailyStatistic');
    }

    setupSocketIOServer(httpServer);
    await new Promise<void>((resolve, reject) => {
        httpServer.once('error', reject);
        httpServer.listen({ port, host }, () => {
            httpServer.removeListener('error', reject);
            resolve();
        });
    });

    const address = httpServer.address();
    const listeningPort =
        address && typeof address === 'object' ? address.port : port;
    console.info(
        `GraphQL server listening on ${host}:${listeningPort}/graphql`
    );
}

void startServer().catch((error: unknown) => {
    console.error('Unable to start the server:', error);
    process.exit(1);
});
