import mongoose, { Schema } from 'mongoose';
import {
    AlarmSound,
    AlarmType,
    MathMissionDifficulty,
    WakeDay,
    WakeTheSunMissionDifficulty,
} from '../generated/graphql';
import { IAlarm } from '../types/IAlarm';

const objectHuntMissionSettingsSchema = new Schema(
    {
        selectedObjectIds: {
            type: [String],
            required: true,
            default: [],
        },
    },
    { _id: false }
);

const pushUpsMissionSettingsSchema = new Schema(
    {
        pushUpCount: {
            type: Number,
            required: true,
        },
    },
    { _id: false }
);

const mathMissionSettingsSchema = new Schema(
    {
        difficulty: {
            type: String,
            required: true,
            enum: Object.values(MathMissionDifficulty),
        },
        problemCount: {
            type: Number,
            required: true,
        },
    },
    { _id: false }
);

const wakeTheSunMissionSettingsSchema = new Schema(
    {
        obstacleCount: {
            type: Number,
            required: true,
        },
        difficulty: {
            type: String,
            required: true,
            default: WakeTheSunMissionDifficulty.Medium,
            enum: Object.values(WakeTheSunMissionDifficulty),
        },
    },
    { _id: false }
);

const stretchMissionSettingsSchema = new Schema(
    {
        stretchDurationMn: {
            type: Number,
            required: true,
        },
    },
    { _id: false }
);

const routineMissionSettingsSchema = new Schema(
    {
        selectedMissionIds: {
            type: [String],
            required: true,
            default: [],
        },
        missionSettings: {
            type: new Schema(
                {
                    objectHunt: {
                        type: objectHuntMissionSettingsSchema,
                        required: false,
                    },
                    pushUps: {
                        type: pushUpsMissionSettingsSchema,
                        required: false,
                    },
                    math: {
                        type: mathMissionSettingsSchema,
                        required: false,
                    },
                    wakeTheSun: {
                        type: wakeTheSunMissionSettingsSchema,
                        required: false,
                    },
                    stretch: {
                        type: stretchMissionSettingsSchema,
                        required: false,
                    },
                },
                { _id: false }
            ),
            required: false,
        },
    },
    { _id: false }
);

const missionSettingsSchema = new Schema(
    {
        objectHunt: {
            type: objectHuntMissionSettingsSchema,
            required: false,
        },
        pushUps: {
            type: pushUpsMissionSettingsSchema,
            required: false,
        },
        math: {
            type: mathMissionSettingsSchema,
            required: false,
        },
        wakeTheSun: {
            type: wakeTheSunMissionSettingsSchema,
            required: false,
        },
        routine: {
            type: routineMissionSettingsSchema,
            required: false,
        },
        stretch: {
            type: stretchMissionSettingsSchema,
            required: false,
        },
    },
    { _id: false }
);

const alarmSchema: Schema = new Schema<IAlarm>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        targetWakeTimeHours: {
            type: Number,
            required: true,
        },
        targetWakeTimeMinutes: {
            type: Number,
            required: true,
        },
        wakeDays: {
            type: [String],
            required: true,
            enum: Object.values(WakeDay),
        },
        timezone: {
            type: String,
            required: true,
        },
        selectedMissionIds: [
            {
                type: String,
                required: true,
            },
        ],
        missionSettings: {
            type: missionSettingsSchema,
            required: false,
        },
        sound: {
            type: String,
            required: true,
            enum: Object.values(AlarmSound),
            default: AlarmSound.Classic,
        },
        nextTriggerAtUtc: {
            type: Date,
            required: false,
            default: null,
        },
        enabled: {
            type: Boolean,
            required: true,
            default: true,
        },
        type: {
            type: String,
            required: true,
            enum: Object.values(AlarmType),
            default: AlarmType.Scheduled,
        },
    },
    {
        timestamps: true,
        versionKey: false,
        collection: 'alarms',
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

const AlarmModel = mongoose.model<IAlarm, mongoose.Model<IAlarm>>(
    'Alarm',
    alarmSchema
);

export default AlarmModel;
