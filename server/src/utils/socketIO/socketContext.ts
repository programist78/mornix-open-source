import { Server as SocketIOServer } from 'socket.io';

export interface OpenAiRealtimeIdSocketId {
    openAiRealtimeId: string;
    socketId: string;
}

export const socketContext = (() => {
    let io: SocketIOServer | undefined;
    const openAiRealtimeSocketIdsMap = new Map<string, string>();

    return {
        getIo(): SocketIOServer {
            if (!io) throw new Error('Socket.io is not initialized');

            return io;
        },

        setIo(socketIo: SocketIOServer): void {
            io = socketIo;
        },

        getOpenAiRealtimeSocketId(
            openAiRealtimeId: string
        ): string | undefined {
            return openAiRealtimeSocketIdsMap.get(openAiRealtimeId);
        },

        getCreatorIdBySocketId(socketId: string): string | undefined {
            for (const [
                openAiRealtimeId,
                storedSocketId,
            ] of openAiRealtimeSocketIdsMap.entries()) {
                if (storedSocketId === socketId) return openAiRealtimeId;
            }

            return undefined;
        },

        setOpenAiRealtimeSocketId(input: OpenAiRealtimeIdSocketId): void {
            openAiRealtimeSocketIdsMap.set(
                input.openAiRealtimeId,
                input.socketId
            );
        },

        deleteOpenAiRealtimeSocketId(openAiRealtimeId: string): void {
            openAiRealtimeSocketIdsMap.delete(openAiRealtimeId);
        },
    };
})();
