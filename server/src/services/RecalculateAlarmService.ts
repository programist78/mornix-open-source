import {
    AlarmSound,
    AlarmType,
    ChangeAlarmInput,
    CreateAlarmInput,
    WakeDay,
} from '../generated/graphql';
import AlarmModel from '../models/AlarmModel';

type AlarmScheduleFields = {
    targetWakeTimeHours: number;
    targetWakeTimeMinutes: number;
    wakeDays: WakeDay[];
    timezone: string;
    enabled: boolean;
    type: AlarmType;
    sound?: AlarmSound | null;
    selectedMissionIds?: string[];
    nextTriggerAtUtc?: Date | null;
};

class RecalculateAlarmService {
    private readonly wakeDayToIndex: Record<WakeDay, number> = {
        [WakeDay.Monday]: 1,
        [WakeDay.Tuesday]: 2,
        [WakeDay.Wednesday]: 3,
        [WakeDay.Thursday]: 4,
        [WakeDay.Friday]: 5,
        [WakeDay.Saturday]: 6,
        [WakeDay.Sunday]: 0,
    };

    public resolveNextTriggerAtUtc(
        alarm: AlarmScheduleFields,
        fallbackNextTriggerAtUtc?: Date | null,
        fromDate?: Date
    ) {
        try {
            return this.recalculateNextTrigger(
                alarm,
                fromDate
            );
        } catch (error) {
            if (fallbackNextTriggerAtUtc !== undefined) {
                return fallbackNextTriggerAtUtc;
            }

            throw error;
        }
    }

    private getDatePartsInTimezone(date: Date, timezone: string) {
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

    private getTimezoneOffsetMs(date: Date, timezone: string) {
        const parts = this.getDatePartsInTimezone(date, timezone);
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

    private zonedDateTimeToUtc(
        year: number,
        month: number,
        day: number,
        hour: number,
        minute: number,
        timezone: string
    ) {
        const initialUtcGuess = new Date(
            Date.UTC(year, month - 1, day, hour, minute, 0)
        );
        const initialOffset = this.getTimezoneOffsetMs(
            initialUtcGuess,
            timezone
        );
        const adjustedUtc = new Date(
            initialUtcGuess.getTime() - initialOffset
        );
        const adjustedOffset = this.getTimezoneOffsetMs(adjustedUtc, timezone);

        if (adjustedOffset !== initialOffset) {
            return new Date(initialUtcGuess.getTime() - adjustedOffset);
        }

        return adjustedUtc;
    }

    private addDays(
        year: number,
        month: number,
        day: number,
        daysToAdd: number
    ) {
        const date = new Date(Date.UTC(year, month - 1, day + daysToAdd));

        return {
            year: date.getUTCFullYear(),
            month: date.getUTCMonth() + 1,
            day: date.getUTCDate(),
        };
    }

    recalculateNextTrigger(
        alarm: AlarmScheduleFields,
        fromDate: Date = new Date()
    ): Date | null {
        if (!alarm.enabled) {
            return null;
        }

        const nowParts = this.getDatePartsInTimezone(fromDate, alarm.timezone);
        const currentMinutes = nowParts.hour * 60 + nowParts.minute;
        const targetMinutes =
            alarm.targetWakeTimeHours * 60 + alarm.targetWakeTimeMinutes;

        if (alarm.type === AlarmType.OneTime) {
            const dayOffset = targetMinutes > currentMinutes ? 0 : 1;
            const candidateDate = this.addDays(
                nowParts.year,
                nowParts.month,
                nowParts.day,
                dayOffset
            );

            return this.zonedDateTimeToUtc(
                candidateDate.year,
                candidateDate.month,
                candidateDate.day,
                alarm.targetWakeTimeHours,
                alarm.targetWakeTimeMinutes,
                alarm.timezone
            );
        }

        if (!alarm.wakeDays.length) {
            return null;
        }

        for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
            const candidateDate = this.addDays(
                nowParts.year,
                nowParts.month,
                nowParts.day,
                dayOffset
            );
            const weekdayIndex = new Date(
                Date.UTC(
                    candidateDate.year,
                    candidateDate.month - 1,
                    candidateDate.day
                )
            ).getUTCDay();

            const isWakeDay = alarm.wakeDays.some(
                (wakeDay) => this.wakeDayToIndex[wakeDay] === weekdayIndex
            );

            if (!isWakeDay) {
                continue;
            }

            if (dayOffset === 0 && targetMinutes <= currentMinutes) {
                continue;
            }

            return this.zonedDateTimeToUtc(
                candidateDate.year,
                candidateDate.month,
                candidateDate.day,
                alarm.targetWakeTimeHours,
                alarm.targetWakeTimeMinutes,
                alarm.timezone
            );
        }

        return null;
    }
}

const recalculateAlarmService = new RecalculateAlarmService();
export default recalculateAlarmService;
