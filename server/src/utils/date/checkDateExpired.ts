export const checkDateExpired = (date?: Date) => {
    if (!date) {
        return false;
    }
    return date.getTime() < Date.now();
};
