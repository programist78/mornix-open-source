import {
    AlarmType,
    ChangeAlarmInput,
    CreateAlarmInput,
} from '../generated/graphql';
import AlarmModel from '../models/AlarmModel';
import type { UpdateQuery } from 'mongoose';
import type { IAlarm } from '../types/IAlarm';
import recalculateAlarmService, { type AlarmScheduleFields } from './RecalculateAlarmService';

const ALARM_NOT_FOUND = 'Sorry, alarm not found, please contact support';

class AlarmService {
    private readonly model: typeof AlarmModel = AlarmModel;

    private removeUndefinedFields<T extends Record<string, unknown>>(input: T) {
        return Object.fromEntries(
            Object.entries(input).filter(([, value]) => value !== undefined)
        ) as Partial<T>;
    }

    private async updateAlarm(id: string, userId: string, fields: UpdateQuery<IAlarm>) {
        const alarm = await this.model.findOneAndUpdate(
            { _id: id, userId },
            { $set: fields },
            { new: true, runValidators: true }
        );
        if (!alarm) throw new Error(ALARM_NOT_FOUND);
        return alarm;
    }

    async getAlarms(userId: string) {
        try {
            return await this.model.find({ userId }).sort({ createdAt: -1 });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getOneAlarm(id: string, userId: string) {
        try {
            const alarm = await this.model.findOne({ _id: id, userId });

            if (!alarm) {
                throw new Error(ALARM_NOT_FOUND);
            }

            return alarm;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async createAlarm(input: CreateAlarmInput, userId: string) {
        try {
            const nextTriggerAtUtc = recalculateAlarmService.resolveNextTriggerAtUtc(
                {
                    ...input,
                    type: input.type ?? AlarmType.Scheduled,
                },
                input.nextTriggerAtUtc
            );

            return await this.model.create({
                ...input,
                nextTriggerAtUtc,
                userId,
            });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async changeAlarm(input: ChangeAlarmInput, userId: string) {
        try {
            const { id, ...restInput } = input;
            const existingAlarm = await this.getOneAlarm(id, userId);
            const mergedAlarm = {
                ...existingAlarm.toObject(),
                ...this.removeUndefinedFields(restInput),
            };
            const nextTriggerAtUtc = recalculateAlarmService.resolveNextTriggerAtUtc(
                mergedAlarm as AlarmScheduleFields,
                restInput.nextTriggerAtUtc
            );
            const updateData = this.removeUndefinedFields({
                ...restInput,
                nextTriggerAtUtc,
            });

            return await this.updateAlarm(id, userId, updateData);
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async dismissAlarm(id: string, userId: string) {
        try {
            const existingAlarm = await this.getOneAlarm(id, userId);

            const updateData =
                existingAlarm.type === AlarmType.OneTime
                    ? {
                        enabled: false,
                        nextTriggerAtUtc: null,
                    }
                    : {
                        nextTriggerAtUtc: recalculateAlarmService.recalculateNextTrigger(
                            existingAlarm,
                            new Date(Date.now() + 1000)
                        ),
                    };

            return await this.updateAlarm(id, userId, updateData);
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async deleteAlarm(id: string, userId: string) {
        try {
            const deletedAlarm = await this.model.findOneAndDelete({
                _id: id,
                userId,
            });

            if (!deletedAlarm) {
                throw new Error(ALARM_NOT_FOUND);
            }
        } catch (error) {
            console.error(error);
            throw error;
        }
    }
}

const alarmService = new AlarmService();
export default alarmService;
