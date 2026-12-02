import { AuthResponse } from '../../generated/graphql';
import { authService } from '../../services';
import { IUser } from '../../types';
import { toUserDto } from './toUserDto';

export const toAuthResponse = (
    user: IUser,
    isOnboardingCompleted: boolean,
): AuthResponse => {
    return {
        user: toUserDto(user),
        token: authService.generateToken(user.id),
        isOnboardingCompleted,
    };
};
