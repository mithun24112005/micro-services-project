import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import RefreshToken from '../models/RefreshToken.js';

const generateToken = async (user) => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET is not configured');
    }

    const accessToken = jwt.sign({ id: user._id, username: user.username }, secret, { expiresIn: '10m' });
    const refreshToken = crypto.randomBytes(64).toString('hex');
    const expirationDate = new Date();
    expirationDate.setDate(expirationDate.getDate() + 7); ///refresh token expires in 7 days
    await RefreshToken.create({ token: refreshToken, userId: user._id, expiresAt: expirationDate });
    return { accessToken, refreshToken };
}

export { generateToken };