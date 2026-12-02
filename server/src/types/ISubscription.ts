import { Document, Types } from 'mongoose';
import { Subscription as GraphQLSubscription } from '../generated/graphql';

export interface ISubscription extends Document, Omit<GraphQLSubscription, 'id'> {
    _id: Types.ObjectId;
}
