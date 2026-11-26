import logger from '../utils/logger.js';
import jwt from 'jsonwebtoken';

const validateToken= (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        logger.warn(`Unauthorized access attempt to ${req.url}`);
        return res.status(401).json({ success: false, error: 'Access token is missing' });
    }
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            logger.warn(`Invalid access token for ${req.url}`);
            return res.status(401).json({ success: false, error: 'Invalid access token' });
        }
        req.user = user;
        next();
    });
};

export default validateToken;