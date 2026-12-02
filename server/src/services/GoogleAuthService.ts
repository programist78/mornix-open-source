import { OAuth2Client } from 'google-auth-library';
import { config } from '../constants/config/env';
const client = new OAuth2Client();

class GoogleAuthService {
    async verifyGoogleToken(
        googleIdToken?: string | null
    ): Promise<{ email: string; fullName: string }> {
        try {
            if (!config.GOOGLE_CLIENT_IDS.length) {
                throw new Error('Google sign-in is not configured');
            }
            if (!googleIdToken) {
                throw new Error('Google ID token is required');
            }
            const ticket = await client.verifyIdToken({
                idToken: googleIdToken,
                audience: config.GOOGLE_CLIENT_IDS,
            });
            const payload = ticket.getPayload();
            if (!payload) throw new Error('Invalid token');
            const payloadEmail = payload.email;
            if (!payloadEmail || !payload.email_verified)
                throw new Error(
                    'Invalid configuration, user must have an email, please contact the support'
                );

            return {
                email: payloadEmail,
                fullName: payload.name || payloadEmail,
            };
        } catch (error) {
            console.error('Error:', error);
            throw error;
        }
    }
}

const googleAuthService = new GoogleAuthService();
export default googleAuthService;
