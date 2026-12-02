import { Server as SocketIOServer, Socket } from 'socket.io';
import { EVENT_NAMES } from '../../constants/socketIO/eventNames';
import { socketContext } from './socketContext';
import { config } from '../../constants/config/env';

export const setupSocketIOServer = (httpServer: any): void => {
    try {
        const io = new SocketIOServer(httpServer, {
            cors: {
                origin: config.isProductionMode ? config.PRODUCTION_PORTS : '*',
            },
        });

        socketContext.setIo(io);

        io.on(EVENT_NAMES.connection, (socket: Socket) => {
            socket.on(
                EVENT_NAMES.createScan,
                async (body: any) => {
                    try { } catch (error) {
                        console.error('Error in createScan:', error);
                        socket.emit(EVENT_NAMES.createScan, {
                            error:
                                error instanceof Error
                                    ? error.message
                                    : 'Unknown error',
                        });
                    }
                }
            );
        });
    } catch (error) {
        console.error(error);
    }
};
