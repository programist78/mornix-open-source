import { Document, Types } from 'mongoose';
import { OneAlarmStatistic as GraphQLOneAlarmStatistic } from '../generated/graphql';

export interface IOneAlarmStatistic
    extends Document,
        Omit<GraphQLOneAlarmStatistic, 'id' | 'userId'> {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
}
