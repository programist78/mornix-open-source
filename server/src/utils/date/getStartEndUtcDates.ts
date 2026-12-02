export const getStartEndUtcDates = (dateDay: string, offsetMin: number) => {
    try {
        const userDate = new Date(dateDay);

        // Use UTC methods to avoid server timezone issues
        const startOfDay = new Date(userDate);
        startOfDay.setUTCHours(0, 0, 0, 0);

        const endOfDay = new Date(userDate);
        endOfDay.setUTCHours(23, 59, 59, 999);

        // Convert to UTC by subtracting user's offset
        // If user is UTC+2 (offsetMin = 120), their midnight is 22:00 UTC previous day
        const offsetMs = offsetMin * 60 * 1000;
        const startOfDayUTC = new Date(startOfDay.getTime() - offsetMs);
        const endOfDayUTC = new Date(endOfDay.getTime() - offsetMs);

        return { startOfDayUTC, endOfDayUTC };
    } catch (error) {
        console.error(error);
        throw error;
    }
};
