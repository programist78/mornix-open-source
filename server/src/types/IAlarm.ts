import { Document, Types } from 'mongoose';
import { Alarm as GraphQLAlarm } from '../generated/graphql';

export interface IAlarm
    extends Document,
        Omit<GraphQLAlarm, 'id' | 'userId'> {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
}
