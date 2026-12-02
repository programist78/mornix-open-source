export const toFloat = (num: number) => {
    return parseFloat(num.toFixed(2)) || 0;
};

export const toFlexibleFloat = (num: number, precision: number = 2) => {
    return parseFloat(num.toFixed(precision)) || 0;
};
