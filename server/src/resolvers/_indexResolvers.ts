import userQueryResolver from './users/userQueryResolver';
import userMutationResolver from './users/userMutationResolver';
import userInfoQueryResolver from './userInfo/userInfoQueryResolver';
import userInfoMutationResolver from './userInfo/userInfoMutationResolver';
import notificationsQueryResolver from './notifications/notificationsQueryResolver';
import notificationsMutationResolver from './notifications/notificationsMutationResolver';
import alarmQueryResolver from './alarms/alarmQueryResolver';
import alarmMutationResolver from './alarms/alarmMutationResolver';
import wakeReceiptQueryResolver from './wakeReceipt/wakeReceiptQueryResolver';
import insightsQueryResolver from './insights/insightsQueryResolver';
import insightsMutationResolver from './insights/insightsMutationResolver';
import referralProgramQueryResolver from './referralProgram/referralProgramQueryResolver';
import referralProgramMutationResolver from './referralProgram/referralProgramMutationResolver';

export const resolversArray = {
    Query: {
        ...userQueryResolver.Query,
        ...userInfoQueryResolver.Query,
        ...notificationsQueryResolver.Query,
        ...alarmQueryResolver.Query,
        ...wakeReceiptQueryResolver.Query,
        ...insightsQueryResolver.Query,
        ...referralProgramQueryResolver.Query,
    },
    Mutation: {
        ...userMutationResolver.Mutation,
        ...userInfoMutationResolver.Mutation,
        ...notificationsMutationResolver.Mutation,
        ...alarmMutationResolver.Mutation,
        ...insightsMutationResolver.Mutation,
        ...referralProgramMutationResolver.Mutation,
    },
};
