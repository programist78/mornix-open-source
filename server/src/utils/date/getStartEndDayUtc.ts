export const getStartDayUtc = (date: Date) => {
    return new Date(date.setUTCHours(0, 0, 0, 0));
};

export const getEndDayUtc = (date: Date) => {
    return new Date(date.setUTCHours(23, 59, 59, 999));
};
