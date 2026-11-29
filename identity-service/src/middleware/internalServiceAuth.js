import crypto from 'node:crypto';

const internalServiceAuth = (req, res, next) => {
    const expectedToken = process.env.INTERNAL_SERVICE_TOKEN;
    const providedToken = req.header('X-Internal-Service-Token');

    if (!expectedToken || !providedToken) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const expected = Buffer.from(expectedToken);
    const provided = Buffer.from(providedToken);

    if (expected.length !== provided.length || !crypto.timingSafeEqual(expected, provided)) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    next();
};

export default internalServiceAuth;
