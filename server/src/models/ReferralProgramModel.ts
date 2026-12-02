import mongoose, { Schema } from 'mongoose';
import { IReferralProgram } from '../types/IReferralProgram';

const referralProgramSchema: Schema = new Schema<IReferralProgram>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        referralCode: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
            minlength: 6,
            maxlength: 6,
            match: /^[A-Z]{6}$/,
        },
        referredUserIds: {
            type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
            required: true,
            default: [],
        },
        paidUserIds: {
            type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
            required: true,
            default: [],
        },
        earnedAmount: {
            type: Number,
            required: true,
            default: 0,
        },
        withdrawnAmount: {
            type: Number,
            required: true,
            default: 0,
        },
        withdrawalLink: {
            type: String,
            required: false,
            default: null,
        },
    },
    {
        timestamps: true,
        versionKey: false,
        collection: 'referralProgram',
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

referralProgramSchema.index({ userId: 1 }, { unique: true });
referralProgramSchema.index({ referralCode: 1 }, { unique: true });
referralProgramSchema.index({ referredUserIds: 1 });
referralProgramSchema.index({ paidUserIds: 1 });

const ReferralProgramModel = mongoose.model<
    IReferralProgram,
    mongoose.Model<IReferralProgram>
>('ReferralProgram', referralProgramSchema);

export default ReferralProgramModel;
