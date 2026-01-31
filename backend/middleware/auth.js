import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
    let token;
    let decoded;

    // 1. Check Header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (error) {
            // Token expired or invalid, fall through to refresh token
            token = null;
        }
    }

    // 2. If no valid header token, check Cookie for Refresh Token
    if (!decoded && req.cookies && req.cookies.refreshToken) {
        try {
            const refreshToken = req.cookies.refreshToken;
            const decodedRefresh = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || 'refreshSecret');
            decoded = { id: decodedRefresh.id };
        } catch (error) {
            return res.status(401).json({ error: 'Not authorized, session expired' });
        }
    }

    if (!decoded) {
        return res.status(401).json({ error: 'Not authorized, no token' });
    }

    try {
        req.user = await User.findById(decoded.id).select('-password');
        if (!req.user) {
            return res.status(401).json({ error: 'User not found' });
        }
        next();
    } catch (error) {
        console.error(error);
        return res.status(401).json({ error: 'Not authorized, token failed' });
    }
};

// Middleware to check if user is admin
export const adminOnly = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(403).json({ error: 'Access denied. Admin only.' });
    }
};

// Middleware to check if user is conductor
export const conductorOnly = (req, res, next) => {
    if (req.user && (req.user.role === 'conductor' || req.user.role === 'admin')) {
        next();
    } else {
        res.status(403).json({ error: 'Access denied. Conductor only.' });
    }
};
