import {
    AlarmInsights,
    CreateOneAlarmStatisticInput,
} from '../generated/graphql';
import OneAlarmStatisticModel from '../models/OneAlarmStatisticModel';
import { summarizeAlarmInsights } from '../utils/alarms/summarizeAlarmInsights';
import { getDatePartsInTimezone, zonedDateTimeToUtc } from '../utils/date/zonedTime';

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

    private getTimezoneDayRange(date: Date, timezone: string) {
        const parts = getDatePartsInTimezone(date, timezone);

        return {
            startOfDay: zonedDateTimeToUtc(
                { ...parts, hour: 0, minute: 0, second: 0 },
                timezone
            ),
            endOfDay: zonedDateTimeToUtc(
                { ...parts, hour: 23, minute: 59, second: 59, millisecond: 999 },
                timezone
            ),
        };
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

            return summarizeAlarmInsights(statistics);
        } catch (error) {
            console.error(error);
            throw error;
        }
    }
}

const insightsService = new InsightsService();
export default insightsService;
