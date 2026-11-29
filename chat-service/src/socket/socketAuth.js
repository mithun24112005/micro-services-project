import jwt from 'jsonwebtoken';

const getSocketToken = (socket) => {
    const authToken = socket.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.length > 0) return authToken;
    const header = socket.handshake.headers.authorization;
    return header?.startsWith('Bearer ') ? header.slice(7) : null;
};

const authenticateSocket = (socket, next) => {
    const token = getSocketToken(socket);
    if (!token) return next(new Error('AUTH_TOKEN_MISSING'));

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        if (!payload?.id || !payload?.exp) return next(new Error('AUTH_TOKEN_INVALID'));
        socket.data.userId = String(payload.id);
        socket.data.tokenExp = Number(payload.exp);
        return next();
    } catch (error) {
        return next(new Error(error.name === 'TokenExpiredError' ? 'AUTH_TOKEN_EXPIRED' : 'AUTH_TOKEN_INVALID'));
    }
};

export default authenticateSocket;
