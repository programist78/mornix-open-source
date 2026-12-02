import mongoose, { Schema } from 'mongoose';
import { IUser } from '../types';
import { AuthMethod, UserRole } from '../generated/graphql';

const userSchema: Schema = new Schema<IUser>(
    {
        email: {
            type: String,
            required: false,
        },
        role: {
            type: String,
            required: true,
            enum: Object.values(UserRole),
            default: UserRole.User,
        },
        authMethod: {
            type: String,
            required: true,
            enum: Object.values(AuthMethod),
        },
        lastReviewRequestedAt: {
            type: Date,
            required: true,
            default: new Date(),
        },
        isManualSubscription: {
            type: Boolean,
            required: true,
            default: false,
        },
        lastEmailsSentAt: {
            welcome: { type: Date },
            firstDayFollowup: { type: Date },
            valueAndTips: { type: Date },
            progressCheck: { type: Date },
            weeklySummary: { type: Date },
            gentleReminder: { type: Date },
            goalFocusedMotivation: { type: Date },
            lastPersonalTouch: { type: Date },
        },
    },
    {
        timestamps: true,
        versionKey: false,
        collection: 'users',
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

const UserModel = mongoose.model<IUser, mongoose.Model<IUser>>(
    'User',
    userSchema
);

export default UserModel;
