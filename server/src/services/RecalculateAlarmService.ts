import { AlarmType, WakeDay } from '../generated/graphql';
import { getDatePartsInTimezone, zonedDateTimeToUtc } from '../utils/date/zonedTime';

export type AlarmScheduleFields = {
    targetWakeTimeHours: number;
    targetWakeTimeMinutes: number;
    wakeDays: WakeDay[];
    timezone: string;
    enabled: boolean;
    type: AlarmType;
};

interface CalendarDate {
    year: number;
    month: number;
    day: number;
}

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

    private addDays({ year, month, day }: CalendarDate, daysToAdd: number): CalendarDate {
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

        const nowParts = getDatePartsInTimezone(fromDate, alarm.timezone);
        const currentMinutes = nowParts.hour * 60 + nowParts.minute;
        const targetMinutes =
            alarm.targetWakeTimeHours * 60 + alarm.targetWakeTimeMinutes;

        if (alarm.type === AlarmType.OneTime) {
            const dayOffset = targetMinutes > currentMinutes ? 0 : 1;
            const candidateDate = this.addDays(nowParts, dayOffset);

            return zonedDateTimeToUtc(
                {
                    ...candidateDate,
                    hour: alarm.targetWakeTimeHours,
                    minute: alarm.targetWakeTimeMinutes,
                },
                alarm.timezone
            );
        }

        if (!alarm.wakeDays.length) {
            return null;
        }

        for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
            const candidateDate = this.addDays(nowParts, dayOffset);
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

            return zonedDateTimeToUtc(
                {
                    ...candidateDate,
                    hour: alarm.targetWakeTimeHours,
                    minute: alarm.targetWakeTimeMinutes,
                },
                alarm.timezone
            );
        }

        return null;
    }
}

const recalculateAlarmService = new RecalculateAlarmService();
export default recalculateAlarmService;
