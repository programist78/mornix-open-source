export const checkSecondsPassed = (seconds: number, date?: Date): void => {
    try {
        if (date) {
            const now = new Date();
            const diff = now.getTime() - date.getTime();
            const hasPassed = diff > seconds * 1000;
            if (!hasPassed) {
                throw new Error(
                    'Sorry but you can only request a new code every 30 seconds'
                );
            }
        }
    } catch (error) {
        console.error(error);
        throw error;
    }
};
