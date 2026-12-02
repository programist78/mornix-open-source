import appleSignin from 'apple-signin-auth';
import { config } from '../constants/config/env';

class AppleAuthService {
    async verifyAppleToken(appleIdToken?: string | null) {
        try {
            if (!config.APPLE_CLIENT_ID) {
                throw new Error('Apple sign-in is not configured');
            }
            if (!appleIdToken) {
                throw new Error('Apple ID token is required');
            }
            const { email, sub: appleUserId } = await appleSignin.verifyIdToken(
                appleIdToken,
                {
                    audience: config.APPLE_CLIENT_ID,
                    ignoreExpiration: false,
                }
            );

            return { email, appleUserId };
        } catch (err) {
            console.error('Error', err);
            throw err;
        }
    }
}

const appleAuthService = new AppleAuthService();
export default appleAuthService;
