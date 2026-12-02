import { Document, Types } from 'mongoose';
import { ReferralProgram as GraphQLReferralProgram } from '../generated/graphql';

export interface IReferralProgram
    extends Document,
        Omit<
            GraphQLReferralProgram,
            'id' | 'userId' | 'referredUserIds' | 'paidUserIds'
        > {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    referredUserIds: Types.ObjectId[];
    paidUserIds: Types.ObjectId[];
}
