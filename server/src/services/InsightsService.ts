import {
    AlarmInsights,
    CreateOneAlarmStatisticInput,
} from '../generated/graphql';
import OneAlarmStatisticModel from '../models/OneAlarmStatisticModel';

class InsightsService {
    private readonly model: typeof OneAlarmStatisticModel = OneAlarmStatisticModel;

    private normalizeDateInput(date: Date | string) {
        const normalizedDate = date instanceof Date ? date : new Date(date);

        if (Number.isNaN(normalizedDate.getTime())) {
            throw new Error('Invalid createdAt value');
        }

        return normalizedDate;
    }

    private validateTimezone(timezone: string) {
        try {
            new Intl.DateTimeFormat('en-US', { timeZone: timezone });
        } catch (error) {
            throw new Error('Invalid timezone value');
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
        second: number,
        millisecond: number,
        timezone: string
    ) {
        const initialUtcGuess = new Date(
            Date.UTC(year, month - 1, day, hour, minute, second, millisecond)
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

    private getTimezoneDayRange(date: Date, timezone: string) {
        const parts = this.getDatePartsInTimezone(date, timezone);

        return {
            startOfDay: this.zonedDateTimeToUtc(
                parts.year,
                parts.month,
                parts.day,
                0,
                0,
                0,
                0,
                timezone
            ),
            endOfDay: this.zonedDateTimeToUtc(
                parts.year,
                parts.month,
                parts.day,
                23,
                59,
                59,
                999,
                timezone
            ),
        };
    }

    private getAverage(values: number[]) {
        if (!values.length) {
            return 0;
        }

        return values.reduce((sum, value) => sum + value, 0) / values.length;
    }

    private getMostFrequentValue(values: string[]) {
        const counts = new Map<string, number>();

        for (const value of values) {
            counts.set(value, (counts.get(value) ?? 0) + 1);
        }

        let topValue = '';
        let topCount = -1;

        for (const [value, count] of counts.entries()) {
            if (count > topCount) {
                topValue = value;
                topCount = count;
            }
        }

        return topValue;
    }

    private getConsistencyScore(wakeTimeMinutes: number[]) {
        if (wakeTimeMinutes.length <= 1) {
            return 100;
        }

        const averageWakeTime = this.getAverage(wakeTimeMinutes);
        const averageDeviation = this.getAverage(
            wakeTimeMinutes.map((value) => Math.abs(value - averageWakeTime))
        );

        return Math.max(0, Math.min(100, Math.round(100 - averageDeviation * 3)));
    }

    async createOneAlarmStatistic(
        input: CreateOneAlarmStatisticInput,
        userId: string
    ) {
        try {
            return await this.model.create({
                userId,
                wakeTimeMinutes: input.wakeTimeMinutes,
                responseSeconds: input.responseSeconds,
                mission: input.mission,
                sound: input.sound,
                createdAt: input.createdAt ?? undefined,
            });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getOneAlarmStatistic(
        userId: string,
        createdAt: Date | string,
        timezone: string
    ) {
        try {
            this.validateTimezone(timezone);
            const normalizedCreatedAt = this.normalizeDateInput(createdAt);
            const { startOfDay, endOfDay } = this.getTimezoneDayRange(
                normalizedCreatedAt,
                timezone
            );

            return await this.model
                .findOne({
                    userId,
                    createdAt: {
                        $gte: startOfDay,
                        $lte: endOfDay,
                    },
                })
                .sort({ createdAt: -1 });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getAlarmInsights(userId: string): Promise<AlarmInsights | null> {
        try {
            const statistics = await this.model.find({ userId }).sort({ createdAt: -1 });

            if (!statistics.length) {
                return null;
            }

            const wakeTimeMinutes = statistics.map((item) => item.wakeTimeMinutes);
            const responseSeconds = statistics.map((item) => item.responseSeconds);
            const missions = statistics.map((item) => item.mission);
            const sounds = statistics.map((item) => item.sound);

            return {
                avgWakeTimeMinutes: this.getAverage(wakeTimeMinutes),
                avgResponseSeconds: this.getAverage(responseSeconds),
                favoriteMission: this.getMostFrequentValue(missions),
                favoringSound: this.getMostFrequentValue(sounds),
                consistencyScore: this.getConsistencyScore(wakeTimeMinutes),
            };
        } catch (error) {
            console.error(error);
            throw error;
        }
    }
}

const insightsService = new InsightsService();
export default insightsService;
