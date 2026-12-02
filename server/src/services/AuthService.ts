import jwt from 'jsonwebtoken';
import { EXPIRE_TIME_TOKEN } from '../constants/others';
import type { Payload } from '../types';

class AuthService {
    generateTokenWithJwtSecret(id: string, jwtSecret: string): string {
        const payload: Payload = { id };
        return jwt.sign(payload, jwtSecret, { expiresIn: EXPIRE_TIME_TOKEN });
    }

    generateToken(id: string): string {
        return this.generateTokenWithJwtSecret(id, process.env.JWT_SECRET!);
    }

    private verify(token: string): string | jwt.JwtPayload {
        try {
            return jwt.verify(token, process.env.JWT_SECRET!);
        } catch (error) {
            console.error('Error:', error);
            throw error;
        }
    }

    getDataFromToken(token: string): Payload {
        const decoded = this.verify(token) as Payload;
        if (!decoded) throw new Error('Invalid token');
        return { id: decoded.id };
    }

    getUserIdFromToken(token: string): string {
        return this.getDataFromToken(token).id;
    }

    verifyToken(token: string): true {
        this.verify(token);
        return true;
    }

    checkToken(token: string): string {
        if (!token) throw new Error('Token is missing.');
        this.verifyToken(token);
        return token;
    }
}

const authService = new AuthService();
export default authService;
