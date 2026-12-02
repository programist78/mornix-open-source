import mongoose, { Schema } from 'mongoose';
import { IDailyLimitations } from '../types/IDailyLimitations';

const dailyLimitationsSchema: Schema = new Schema<IDailyLimitations>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        usedScanner: {
            type: Number,
            required: true,
            default: 0,
        },
        usedUploadImage: {
            type: Number,
            required: true,
            default: 0,
        },
        usedFixScanner: {
            type: Number,
            required: true,
            default: 0,
        },
        usedChatMessage: {
            type: Number,
            required: true,
            default: 0,
        },
    },
    {
        timestamps: true,
        versionKey: false,
        collection: 'dailyLimitations',
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

const DailyLimitationsModel = mongoose.model<
    IDailyLimitations,
    mongoose.Model<IDailyLimitations>
>('DailyLimitations', dailyLimitationsSchema);

export default DailyLimitationsModel;
