import { Document, Types } from 'mongoose';
import { Notification as GraphQLNotification } from '../generated/graphql';

export interface INotification extends Document, Omit<GraphQLNotification, 'id' | 'userId'> {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
}