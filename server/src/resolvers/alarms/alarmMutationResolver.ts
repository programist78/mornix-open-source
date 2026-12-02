import { elevateError } from '../../errors/elevateError';
import { Context } from '../../types';
import { withAuth } from '../../decorators/checkAuth';
import { ChangeAlarmInput, CreateAlarmInput } from '../../generated/graphql';
import alarmService from '../../services/AlarmService';

const alarmMutationResolver = {
    Mutation: {
        createAlarm: withAuth(
            async (
                _: never,
                { input }: { input: CreateAlarmInput },
                context: Context
            ) => {
                try {
                    return await alarmService.createAlarm(input, context.userId);
                } catch (err) {
                    elevateError(err);
                }
            }
        ),

        changeAlarm: withAuth(
            async (
                _: never,
                { input }: { input: ChangeAlarmInput },
                context: Context
            ) => {
                try {
                    return await alarmService.changeAlarm(input, context.userId);
                } catch (err) {
                    elevateError(err);
                }
            }
        ),

        dismissAlarm: withAuth(
            async (_: never, { id }: { id: string }, context: Context) => {
                try {
                    return await alarmService.dismissAlarm(id, context.userId);
                } catch (err) {
                    elevateError(err);
                }
            }
        ),

        deleteAlarm: withAuth(
            async (_: never, { id }: { id: string }, context: Context) => {
                try {
                    await alarmService.deleteAlarm(id, context.userId);
                    return true;
                } catch (err) {
                    elevateError(err);
                }
            }
        ),
    },
};

export default alarmMutationResolver;
