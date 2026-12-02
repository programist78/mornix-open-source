import { Document, Types } from 'mongoose';
import { UserInfo as GraphQLUserInfo } from '../generated/graphql';

export interface IUserInfo
    extends Document,
        Omit<GraphQLUserInfo, 'id' | 'userId'> {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
}
