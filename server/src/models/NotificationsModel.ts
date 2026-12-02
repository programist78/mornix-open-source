import mongoose, { Schema } from 'mongoose';
import { INotification } from '../types';

const notificationWithTimeSchema = new Schema(
    {
        type: {
            type: String,
            required: true,
        },
        time: {
            type: Date,
            required: true,
        },
        lastSentAt: {
            type: Date,
            required: false,
            default: null,
        },
    },
    { _id: false }
);

const notificationSchema: Schema = new Schema<INotification>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            unique: true,
        },
        isActive: {
            type: Boolean,
            required: true,
            default: true,
        },
        expirationTime: {
            type: Date,
            required: false,
        },
        token: {
            type: String,
            required: false,
        },
        lastRequestedAt: {
            type: Date,
            required: true,
            default: Date.now,
        }
    },
    {
        timestamps: true,
        versionKey: false,
        collection: 'notifications',
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

const NotificationsModel = mongoose.model<
    INotification,
    mongoose.Model<INotification>
>('Notifications', notificationSchema);

export default NotificationsModel;
