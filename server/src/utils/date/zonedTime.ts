export function getDatePartsInTimezone(date: Date, timezone: string) {
    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
    });

    const parts = formatter.formatToParts(date);
    const getPart = (type: Intl.DateTimeFormatPartTypes) =>
        Number(parts.find((part) => part.type === type)?.value);

    return {
        year: getPart('year'),
        month: getPart('month'),
        day: getPart('day'),
        hour: getPart('hour'),
        minute: getPart('minute'),
        second: getPart('second'),
    };
}

function getTimezoneOffsetMs(date: Date, timezone: string) {
    const parts = getDatePartsInTimezone(date, timezone);
    const asUtc = Date.UTC(
        parts.year,
        parts.month - 1,
        parts.day,
        parts.hour,
        parts.minute,
        parts.second
    );

    return asUtc - date.getTime();
}

interface ZonedDateTime {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second?: number;
    millisecond?: number;
}

export function zonedDateTimeToUtc(
    { year, month, day, hour, minute, second = 0, millisecond = 0 }: ZonedDateTime,
    timezone: string
) {
    const initialUtcGuess = new Date(
        Date.UTC(year, month - 1, day, hour, minute, second, millisecond)
    );
    const initialOffset = getTimezoneOffsetMs(
        initialUtcGuess,
        timezone
    );
    const adjustedUtc = new Date(
        initialUtcGuess.getTime() - initialOffset
    );
    const adjustedOffset = getTimezoneOffsetMs(adjustedUtc, timezone);

    if (adjustedOffset !== initialOffset) {
        return new Date(initialUtcGuess.getTime() - adjustedOffset);
    }

    return adjustedUtc;
}
