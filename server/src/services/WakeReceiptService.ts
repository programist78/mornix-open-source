import { config } from '../constants/config/env';

class WakeReceiptService {
    getWakeReceipt(day: number) {
        if (day < 1 || day > 31) {
            throw new Error('Day must be between 1 and 31');
        }

        if (!config.WAKE_RECEIPT_BASE_URL) {
            throw new Error('Wake receipt images are not configured');
        }

        return { imageUrl: `${config.WAKE_RECEIPT_BASE_URL}/${day}.webp` };
    }
}

const wakeReceiptService = new WakeReceiptService();
export default wakeReceiptService;
