import mongoose, { Schema } from 'mongoose';
import { IOneAlarmStatistic } from '../types/IOneAlarmStatistic';

const oneAlarmStatisticSchema: Schema = new Schema<IOneAlarmStatistic>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        wakeTimeMinutes: {
            type: Number,
            required: true,
        },
        responseSeconds: {
            type: Number,
            required: true,
        },
        mission: {
            type: String,
            required: true,
        },
        sound: {
            type: String,
            required: true,
        },
    },
    {
        timestamps: true,
        versionKey: false,
        collection: 'oneAlarmStatistics',
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

oneAlarmStatisticSchema.index({ createdAt: -1 });
oneAlarmStatisticSchema.index({ userId: 1, createdAt: -1 });

const OneAlarmStatisticModel = mongoose.model<
    IOneAlarmStatistic,
    mongoose.Model<IOneAlarmStatistic>
>('OneAlarmStatistic', oneAlarmStatisticSchema);

export default OneAlarmStatisticModel;
