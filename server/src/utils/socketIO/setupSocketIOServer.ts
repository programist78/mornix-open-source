import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { config } from '../../constants/config/env';
import { socketContext } from './socketContext';

export const setupSocketIOServer = (httpServer: HttpServer): void => {
    const io = new SocketIOServer(httpServer, {
        cors: {
            origin: config.isProductionMode ? config.PRODUCTION_PORTS : '*',
        },
    });

    socketContext.setIo(io);
};
