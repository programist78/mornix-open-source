import { randomInt } from 'crypto';
import { Types } from 'mongoose';
import {
    CheckRefferalCodeInput,
    Environment,
    PeriodType,
    Store,
    SubscriptionEventType,
    MarkAsReferredInput,
} from '../generated/graphql';
import ReferralProgramModel from '../models/ReferralProgramModel';
import SubscriptionEventModel from '../models/SubscriptionEventModel';
import { config } from '../constants/config/env';
import { TgApi } from '../managers/tg/TgApi';

const REFERRAL_REWARD_AMOUNT = 10;
const WITHDRAWAL_LINK_DELAY_DAYS = 7;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const REFERRAL_CODE_LENGTH = 6;
const REFERRAL_CODE_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MAX_REFERRAL_CODE_GENERATION_ATTEMPTS = 10;

class ReferralProgramService {
    private readonly model: typeof ReferralProgramModel = ReferralProgramModel;

    async initializeReferralProgram(userId: string) {
        try {
            const existingReferralProgram = await this.model.findOne({
                userId,
            });

            if (existingReferralProgram) {
                return existingReferralProgram;
            }

            for (
                let attempt = 0;
                attempt < MAX_REFERRAL_CODE_GENERATION_ATTEMPTS;
                attempt++
            ) {
                try {
                    return await this.model.create({
                        userId,
                        referralCode: this.generateReferralCode(),
                    });
                } catch (error) {
                    if (this.isDuplicateKeyErrorForField(error, 'userId')) {
                        const referralProgram = await this.model.findOne({
                            userId,
                        });

                        if (referralProgram) {
                            return referralProgram;
                        }
                    }

                    if (
                        !this.isDuplicateKeyErrorForField(
                            error,
                            'referralCode'
                        )
                    ) {
                        throw error;
                    }
                }
            }

            throw new Error('Failed to generate unique referral code');
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async getReferralProgram(userId: string) {
        try {
            const referralProgram = await this.model.findOne({ userId });

            if (!referralProgram) {
                return await this.initializeReferralProgram(userId);
            }

            return referralProgram;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async checkRefferalCode(input: CheckRefferalCodeInput): Promise<boolean> {
        try {
            const referralCode = this.normalizeReferralCode(input.referralCode);
            const referralProgram = await this.model.exists({ referralCode });

            return !!referralProgram;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async markAsReferred(
        input: MarkAsReferredInput,
        currentUserId: string
    ): Promise<boolean> {
        try {
            const referralCode = this.normalizeReferralCode(input.referralCode);
            const referralProgram = await this.model.findOne({ referralCode });

            if (!referralProgram) {
                throw new Error('Referral code not found');
            }

            if (referralProgram.userId.toString() === currentUserId) {
                throw new Error('You cannot use your own referral code');
            }

            const alreadyReferred = await this.model.exists({
                referredUserIds: currentUserId,
            });

            if (alreadyReferred) {
                throw new Error('User has already activated a referral code');
            }

            const updateResult = await this.model.updateOne(
                {
                    _id: referralProgram._id,
                    referredUserIds: { $ne: currentUserId },
                },
                {
                    $addToSet: {
                        referredUserIds: new Types.ObjectId(currentUserId),
                    },
                }
            );

            if (updateResult.modifiedCount === 0) {
                throw new Error('User has already activated a referral code');
            }

            await this.sendReferralCodeActivatedNotification(
                referralProgram.userId.toString(),
                currentUserId,
                referralCode
            );

            return true;
        } catch (error) {
            if (this.isDuplicateKeyErrorForField(error, 'referredUserIds')) {
                throw new Error('User has already activated a referral code');
            }

            console.error(error);
            throw error;
        }
    }

    async markReferredAsPaid(currentUserId: string): Promise<boolean> {
        try {
            const referralProgram = await this.model.findOne({
                referredUserIds: currentUserId,
            });

            if (!referralProgram) {
                return false;
            }

            const alreadyPaid = referralProgram.paidUserIds.some(
                (paidUserId) => paidUserId.toString() === currentUserId
            );

            if (alreadyPaid) {
                return true;
            }

            const paidPurchase = await SubscriptionEventModel.exists({
                appUserId: currentUserId,
                webhookVerifiedAt: { $exists: true },
                environment: Environment.Production,
                store: { $in: [Store.AppStore, Store.PlayStore] },
                periodType: { $nin: [PeriodType.Trial, PeriodType.Promotional] },
                eventType: {
                    $in: [SubscriptionEventType.InitialPurchase, SubscriptionEventType.Renewal],
                },
                $or: [{ price: { $gt: 0 } }, { priceInPurchasedCurrency: { $gt: 0 } }],
            });
            if (!paidPurchase) return false;

            const updatedReferralProgram = await this.model.findOneAndUpdate(
                {
                    _id: referralProgram._id,
                    paidUserIds: { $ne: currentUserId },
                },
                {
                    $addToSet: {
                        paidUserIds: new Types.ObjectId(currentUserId),
                    },
                    $inc: {
                        earnedAmount: REFERRAL_REWARD_AMOUNT,
                    },
                },
                { new: true }
            );

            if (updatedReferralProgram) {
                await this.sendReferralPaidConversionNotification(
                    referralProgram.userId.toString(),
                    currentUserId,
                    updatedReferralProgram.earnedAmount
                );
            }

            return true;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async deleteReferralProgram(userId: string) {
        try {
            await this.model.deleteOne({ userId });
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    private normalizeReferralCode(referralCode: string): string {
        const normalizedReferralCode = referralCode.trim().toUpperCase();

        if (!normalizedReferralCode) {
            throw new Error('Referral code is required');
        }

        return normalizedReferralCode;
    }

    private generateReferralCode(): string {
        return Array.from({ length: REFERRAL_CODE_LENGTH }, () =>
            REFERRAL_CODE_LETTERS.charAt(
                randomInt(REFERRAL_CODE_LETTERS.length)
            )
        ).join('');
    }

    private async sendReferralCodeActivatedNotification(
        referralOwnerUserId: string,
        referredUserId: string,
        referralCode: string
    ): Promise<void> {
        await TgApi.sendMessage(
            Number(config.TG_STATISTICS.CHAT_ID),
            [
                'Referral code activated',
                `Referral owner userId: ${referralOwnerUserId}`,
                `Referred userId: ${referredUserId}`,
                `Referral code: ${referralCode}`,
            ].join('\n')
        );
    }

    private async sendReferralPaidConversionNotification(
        referralOwnerUserId: string,
        paidUserId: string,
        earnedAmount: number
    ): Promise<void> {
        const withdrawalLinkDueAt = new Date(
            Date.now() + WITHDRAWAL_LINK_DELAY_DAYS * ONE_DAY_MS
        );

        await TgApi.sendMessage(
            Number(config.TG_STATISTICS.CHAT_ID),
            [
                'Referral user converted to paid',
                `Referral owner userId: ${referralOwnerUserId}`,
                `Paid userId: ${paidUserId}`,
                `Reward added: $${REFERRAL_REWARD_AMOUNT}`,
                `Earned amount: $${earnedAmount}`,
                `Add withdrawal link after ${WITHDRAWAL_LINK_DELAY_DAYS} days: ${withdrawalLinkDueAt.toISOString()}`,
            ].join('\n')
        );
    }

    private isDuplicateKeyErrorForField(
        error: unknown,
        fieldName: string
    ): boolean {
        return (
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            error.code === 11000 &&
            'keyPattern' in error &&
            typeof error.keyPattern === 'object' &&
            error.keyPattern !== null &&
            fieldName in error.keyPattern
        );
    }
}

const referralProgramService = new ReferralProgramService();
export default referralProgramService;
