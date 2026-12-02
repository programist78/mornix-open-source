import jwt from 'jsonwebtoken';
import { EXPIRE_TIME_TOKEN } from '../constants/others';
import { Payload } from '../types';

class AuthService {
    generateTokenWithJwtSecret(id: string, jwtSecret: string): string {
        const payload: Payload = { id };

        return jwt.sign(payload, jwtSecret, {
            expiresIn: EXPIRE_TIME_TOKEN,
        });
    }

    generateToken(id: string): string {
        const payload: Payload = { id };

        return jwt.sign(payload, process.env.JWT_SECRET!, {
            expiresIn: EXPIRE_TIME_TOKEN,
        });
    }

    getDataFromToken(token: string) {
        try {
            const decoded = jwt.verify(
                token,
                process.env.JWT_SECRET!
            ) as Payload;

            if (!decoded) throw new Error('Invalid token');

            return { id: decoded.id };
        } catch (err) {
            console.error('Error:', err);
            throw err;
        }
    }

    getUserIdFromToken(token: string) {
        const data = this.getDataFromToken(token);
        if (!data) throw new Error('Invalid token');

        return data.id;
    }


    verifyToken(token: string): boolean | null {
        try {
            jwt.verify(token, process.env.JWT_SECRET!);

            return true;
        } catch (err) {
            console.error('Error:', err);
            throw err;
        }
    }

    checkToken(token: string): string {
        if (!token) throw new Error('Token is missing.');
        if (!this.verifyToken(token))
            throw new Error('Invalid or expired token.');
        return token;
    }
}

const authService = new AuthService();
export default authService;
