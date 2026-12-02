import { Document, Types } from 'mongoose';
import { DailyLimitations as GraphQLDailyLimitations } from '../generated/graphql';

export interface IDailyLimitations extends Document, Omit<GraphQLDailyLimitations, 'id' | 'userId'> {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
}