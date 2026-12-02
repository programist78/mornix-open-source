import mongoose, { Schema } from 'mongoose';
import {
    Identity,
    WakeDay,
} from '../generated/graphql';
import { IUserInfo } from '../types/IUserInfo';

const userInfoSchema: Schema = new Schema<IUserInfo>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            unique: true,
        },
        identity: {
            type: String,
            required: true,
            enum: Object.values(Identity),
        },
        referralSource: {
            type: String,
            required: true
        },
        morningPerson: {
            type: String,
            required: true,
        },
        ageRange: {
            type: String,
            required: true,
        },
        bedBlocker: {
            type: String,
            required: true,
        },
        firstThought: {
            type: String,
            required: true,
        },
        alarmCount: {
            type: String,
            required: true,
        },
        oneAlarmWakeConfidence: {
            type: String,
            required: true,
        },
        backToSleepFrequency: {
            type: String,
            required: true,
        },
        nightAlarmFeeling: {
            type: String,
            required: true,
        },
        wakeFeeling: {
            type: String,
            required: true,
        },
        fullyAwakeDelay: {
            type: String,
            required: true,
        },
        usualWakeTime: {
            type: String,
            required: true,
        },
        idealWakeTime: {
            type: String,
            required: true,
        },
        targetWakeTimeHours: {
            type: Number,
            required: true,
        },
        targetWakeTimeMinutes: {
            type: Number,
            required: true,
        },
        firstWaykTime: {
            type: String,
            required: true,
        },
        savedMinutesPerMorning: {
            type: Number,
            required: true,
        },
        savedHoursPerMonth: {
            type: Number,
            required: true,
        },
        selectedMissionId: {
            type: String,
            required: true,
        },
        selectedMissionTitle: {
            type: String,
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
        missionSoundMode: {
            type: Boolean,
            required: true
        }
    },
    {
        timestamps: true,
        versionKey: false,
        collection: 'userInfos',
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

const UserInfoModel = mongoose.model<IUserInfo, mongoose.Model<IUserInfo>>(
    'UserInfo',
    userInfoSchema
);

export default UserInfoModel;
