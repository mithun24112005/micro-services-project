import logger from '../utils/logger.js';

const authenticateRequest = (req, res, next) => {
    const userId = req.header('X-User-Id');
    if (!userId) {
        logger.warn('Unauthorized request: Missing X-User-Id header');
        return res.status(401).json({ success:false, message: 'Unauthorized: Missing X-User-Id header' });
    }
    req.user = { userId };
    next();
}

export default authenticateRequest;