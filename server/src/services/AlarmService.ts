import {
    AlarmSound,
    AlarmType,
    ChangeAlarmInput,
    CreateAlarmInput,
    WakeDay,
} from '../generated/graphql';
import AlarmModel from '../models/AlarmModel';
import recalculateAlarmService from './RecalculateAlarmService';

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

class AlarmService {
    private model: typeof AlarmModel = AlarmModel;
    private recalculateService: typeof recalculateAlarmService = recalculateAlarmService;

    private removeUndefinedFields<T extends Record<string, unknown>>(input: T) {
        return Object.fromEntries(
            Object.entries(input).filter(([, value]) => value !== undefined)
        ) as Partial<T>;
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
                throw new Error('Sorry, alarm not found, please contact support');
            }

            return alarm;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async createAlarm(input: CreateAlarmInput, userId: string) {
        try {
            const nextTriggerAtUtc = this.recalculateService.resolveNextTriggerAtUtc(
                {
                    ...input,
                    sound: input.sound ?? AlarmSound.Classic,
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
            const nextTriggerAtUtc = this.recalculateService.resolveNextTriggerAtUtc(
                mergedAlarm as AlarmScheduleFields,
                restInput.nextTriggerAtUtc
            );
            const updateData = this.removeUndefinedFields({
                ...restInput,
                nextTriggerAtUtc,
            });

            const alarm = await this.model.findOneAndUpdate(
                { _id: id, userId },
                { $set: updateData },
                {
                    new: true,
                    runValidators: true,
                }
            );

            if (!alarm) {
                throw new Error('Sorry, alarm not found, please contact support');
            }

            return alarm;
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
                        nextTriggerAtUtc: this.recalculateService.recalculateNextTrigger(
                            existingAlarm,
                            new Date(Date.now() + 1000)
                        ),
                    };

            const alarm = await this.model.findOneAndUpdate(
                { _id: id, userId },
                { $set: updateData },
                {
                    new: true,
                    runValidators: true,
                }
            );

            if (!alarm) {
                throw new Error('Sorry, alarm not found, please contact support');
            }

            return alarm;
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
                throw new Error('Sorry, alarm not found, please contact support');
            }
        } catch (error) {
            console.error(error);
            throw error;
        }
    }
}

const alarmService = new AlarmService();
export default alarmService;
