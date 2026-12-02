import UserModel from '../models/UserModel';
import authService from './AuthService';
import { elevateError } from '../errors/elevateError';
import { IUser } from '../types';
import {
    AuthThrowThirdPartyInput,
    ChangeUserInput,
    AuthMethod,
    AuthResponse,
} from '../generated/graphql';
import googleAuthService from './GoogleAuthService';
import appleAuthService from './AppleAuthService';
import { toUserDto } from '../utils/user/toUserDto';
import userInfoService from './UserInfoService';
import notificationsService from './NotificationsService';
import { FilterQuery } from 'mongoose';
import referralProgramService from './ReferralProgramService';

class UserService {
    private readonly model: typeof UserModel = UserModel;

    private createAuthResponse(user: IUser, isOnboardingCompleted: boolean): AuthResponse {
        return {
            user: toUserDto(user),
            token: authService.generateToken(user.id),
            isOnboardingCompleted,
        };
    }

    async getNewUsersNDaysAgo(daysAgo: number) {
        try {
            const dateStart = new Date();
            dateStart.setTime(dateStart.getTime() - daysAgo * 24 * 60 * 60 * 1000);

            return await this.model.find({
                createdAt: {
                    $gte: dateStart,
                },
            });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getUsersRegisteredBetweenDaysAgo(fromDaysAgo: number, toDaysAgo: number) {
        try {
            const ONE_DAY = 24 * 60 * 60 * 1000;
            const dateFrom = new Date(Date.now() - fromDaysAgo * ONE_DAY);
            const dateTo = new Date(Date.now() - toDaysAgo * ONE_DAY);

            return await this.model.find({
                createdAt: {
                    $gte: dateFrom,
                    $lt: dateTo,
                },
            });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getUserByEmail(email: string) {
        return await this.model.findOne({ email });
    }

    async getUserByTelegramUserId(telegramUserId: string) {
        return await this.model.findOne({ telegramUserId });
    }

    async getAllUsers() {
        try {
            return await this.model.find();
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getQuantityOfUsers() {
        try {
            return await this.model.countDocuments();
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getQuantityOfNewUsers(from: Date, to: Date): Promise<number> {
        try {
            return await this.model.countDocuments({
                createdAt: { $gte: from, $lte: to },
            });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getUsersByIds(ids: string[]) {
        return await this.model.find({ _id: { $in: ids } });
    }

    async getUserByToken(token: string) {
        try {
            const userId = authService.getUserIdFromToken(token);
            const user = await this.model.findById(userId);
            if (!user) {
                throw new Error('User not found');
            }

            return this.createAuthResponse(user, true);
        } catch (err) {
            elevateError(err);
        }
    }

    async getUserById(userId: string): Promise<IUser> {
        try {
            const user = await this.model.findById(userId);
            if (!user) {
                throw new Error('Profile not found');
            }

            return user;
        } catch (err) {
            console.error(err);
            throw err;
        }
    }

    async getNumberNewUsersByDays(days: number) {
        try {
            const ONE_DAY = 24 * 60 * 60 * 1000;
            const startDate = new Date(Date.now() - days * ONE_DAY);
            const endDate = new Date();

            const users = await this.model.find({
                createdAt: {
                    $gte: startDate,
                    $lt: new Date(endDate.setHours(23, 59, 59, 999)),
                },
            });
            return users.length;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getUsersWithFirstUsedFeature(days: number) {
        try {
            const dateStart = new Date();
            dateStart.setTime(dateStart.getTime() - days * 24 * 60 * 60 * 1000);

            return await this.model.find({
                firstUsedFeatureInfo: { $ne: null },
                createdAt: { $gte: dateStart },
            });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getUsersWithFilter(filter: FilterQuery<IUser>): Promise<IUser[]> {
        try {
            return await this.model.find(filter);
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async authThrowThirdParty(input: AuthThrowThirdPartyInput) {
        try {
            let user;
            let email;

            switch (input.authMethod) {
                case AuthMethod.Google:
                    email = (
                        await googleAuthService.verifyGoogleToken(
                            input.googleIdToken
                        )
                    ).email;
                    user = await this.getUserByEmail(email);
                    break;
                case AuthMethod.Apple:
                    email = (
                        await appleAuthService.verifyAppleToken(
                            input.appleIdToken
                        )
                    ).email;
                    user = await this.getUserByEmail(email);
                    break;
                default:
                    throw new Error('Please use Google or Apple to sign in');
            }

            if (user) {
                const isOnboardingCompleted =
                    await userInfoService.checkIsOnboardingCompleted(
                        user._id.toString()
                    );

                return this.createAuthResponse(user, isOnboardingCompleted);
            }

            const newUser = await this.createUser(input.authMethod, email);

            const isOnboardingCompleted =
                await userInfoService.checkIsOnboardingCompleted(
                    newUser._id.toString()
                );

            return this.createAuthResponse(newUser, isOnboardingCompleted);
        } catch (error) {
            elevateError(error);
        }
    }

    async createUser(authMethod: AuthMethod, email?: string) {
        try {
            const newUser = await this.model.create({
                email,
                authMethod,
            });
            await notificationsService.initializeNotification(
                newUser._id.toString()
            );
            await referralProgramService.initializeReferralProgram(
                newUser._id.toString()
            );
            return newUser;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async changeUser(input: ChangeUserInput, userId: string) {
        return await this.model.findByIdAndUpdate(userId, input);
    }

    async deleteUser(userId: string) {
        try {
            await this.model.deleteOne({ _id: userId });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async incrementReceivedLikes(userId: string): Promise<IUser> {
        try {
            const user = await this.model.findByIdAndUpdate(
                userId,
                {
                    $inc: { receivedLikes: 1 },
                },
                { new: true }
            );
            if (!user) {
                throw new Error('Sorry but profile not found');
            }
            return user;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }
}
const userService = new UserService();
export default userService;
