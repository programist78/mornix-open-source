export const checkElapsedTime = (date: Date, hours: number) => {
    try {
        return date.getTime() < Date.now() - hours * 60 * 60 * 1000;
    } catch (error) {
        console.error(error);
        throw error;
    }
};
