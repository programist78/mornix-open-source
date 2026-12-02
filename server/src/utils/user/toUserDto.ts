import { UserDto } from '../../generated/graphql';
import { IUser } from '../../types';

export const toUserDto = (user: IUser): UserDto => {
    return {
        id: user._id.toString(),
        email: user.email,
        lastReviewRequestedAt: user.lastReviewRequestedAt,
        isManualSubscription: user.isManualSubscription,
    };
};
