import { config } from '../../constants/config/env';

export class TgApi {
    static async sendMessage(chatId: number, message: string): Promise<void> {
        const { ENABLED, TOKEN } = config.TG_STATISTICS;
        if (ENABLED !== 'true' || !TOKEN || !Number.isSafeInteger(chatId)) return;

        try {
            const response = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
                method: 'POST',
                redirect: 'error',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ chat_id: chatId, text: message }),
                signal: AbortSignal.timeout(10_000),
            });
            await response.body?.cancel();
            if (!response.ok) {
                console.error(`Telegram rejected sendMessage (HTTP ${response.status})`);
            }
        } catch {
            console.error('Telegram sendMessage request failed');
        }
    }
}
