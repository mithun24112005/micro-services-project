import jwt from 'jsonwebtoken';

const authenticateRequest = (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
        return res.status(401).json({ success: false, error: 'Access token is missing' });
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        if (!payload?.id) {
            return res.status(401).json({ success: false, error: 'Invalid access token' });
        }

        req.user = { userId: String(payload.id), tokenExp: payload.exp };
        return next();
    } catch (error) {
        return res.status(401).json({ success: false, error: 'Invalid access token' });
    }
};

export default authenticateRequest;
