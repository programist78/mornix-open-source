export const getWeekEndDate = (): Date => {
    try {
        const weekEndDate = new Date();

        const dayOfWeek = weekEndDate.getUTCDay();

        const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;

        weekEndDate.setUTCDate(weekEndDate.getUTCDate() + daysUntilSunday);

        weekEndDate.setUTCHours(23, 59, 59, 999);

        return weekEndDate;
    } catch (error) {
        console.error(error);
        throw error;
    }
};
