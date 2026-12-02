import { Document, Types } from 'mongoose';
import { User as GraphQLUser } from '../generated/graphql';
import { LastEmailsSentAt } from './email/IEmailCampaign';

export interface IUser extends Document, Omit<GraphQLUser, 'id'> {
    _id: Types.ObjectId;
    lastEmailsSentAt?: LastEmailsSentAt;
    createdAt: Date;
    updatedAt: Date;
}