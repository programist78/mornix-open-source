import { ChangeUserInfoInput, SaveUserInfoInput } from '../generated/graphql';
import UserInfoModel from '../models/UserInfoModel';

class UserInfoService {
    private readonly model: typeof UserInfoModel = UserInfoModel;

    private removeUndefinedFields<T extends Record<string, unknown>>(input: T) {
        return Object.fromEntries(
            Object.entries(input).filter(([, value]) => value !== undefined)
        ) as Partial<T>;
    }

    async getUserInfoWithCheck(userId: string) {
        try {
            const userInfo = await this.getUserInfo(userId);
            if (!userInfo) {
                throw new Error(
                    'Sorry, user info not found, please contact support'
                );
            }
            return userInfo;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getUserInfo(userId: string) {
        try {
            return await this.model.findOne({ userId });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async checkIsOnboardingCompleted(userId: string): Promise<boolean> {
        try {
            const userInfo = await this.model.findOne({ userId });

            return !!userInfo;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async saveUserInfo(input: SaveUserInfoInput, userId: string) {
        try {
            await this.model.updateOne(
                { userId },
                { $set: input },
                {
                    upsert: true,
                    runValidators: true,
                    setDefaultsOnInsert: true,
                }
            );
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async changeUserInfo(input: ChangeUserInfoInput, userId: string) {
        try {
            const updateData = this.removeUndefinedFields(input);
            const userInfo = await this.model.findOneAndUpdate(
                { userId },
                { $set: updateData },
                { runValidators: true }
            );
            if (!userInfo) {
                throw new Error(
                    'Sorry, user info not found, please contact support'
                );
            }
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async deleteUserInfo(userId: string) {
        try {
            await this.model.deleteOne({ userId });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }
}
const userInfoService = new UserInfoService();
export default userInfoService;
