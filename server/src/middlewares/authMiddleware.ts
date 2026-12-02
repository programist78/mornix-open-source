import { Request, Response, NextFunction } from 'express';
import { authService } from '../services';

// Extend Express Request type to include userId
declare global {
    namespace Express {
        interface Request {
            userId?: string;
        }
    }
}

export const authMiddleware = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const token = req.headers.authorization
        ? req.headers.authorization.split(' ')[1]
        : '';

    if (!token) {
        return res.status(401).json({ error: 'No token provided.' });
    }

    try {
        const currentUser = authService.getDataFromToken(token);
        req.userId = currentUser.id;
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Invalid or expired token.' });
    }
};
