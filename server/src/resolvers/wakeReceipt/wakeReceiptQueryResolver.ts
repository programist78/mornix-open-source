import { elevateError } from '../../errors/elevateError';
import { GetWakeReceiptInput } from '../../generated/graphql';
import wakeReceiptService from '../../services/WakeReceiptService';

const wakeReceiptQueryResolver = {
    Query: {
        getWakeReceipt: (_: never, { input }: { input: GetWakeReceiptInput }) => {
            try {
                return wakeReceiptService.getWakeReceipt(input.day);
            } catch (err) {
                elevateError(err);
            }
        },
    },
};

export default wakeReceiptQueryResolver;
