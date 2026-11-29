import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import authenticateSocket from '../src/socket/socketAuth.js';

process.env.JWT_SECRET = 'chat-test-secret';

describe('Socket.IO authentication contract', () => {
    it('rejects an expired socket token', () => {
        const token = jwt.sign({ id: '507f1f77bcf86cd799439011' }, process.env.JWT_SECRET, { expiresIn: -1 });
        const socket = { handshake: { auth: { token } }, data: {} };
        authenticateSocket(socket, (error) => expect(error.message).toBe('AUTH_TOKEN_EXPIRED'));
    });

    it('accepts a valid socket token and records its expiry', () => {
        const token = jwt.sign({ id: '507f1f77bcf86cd799439011' }, process.env.JWT_SECRET, { expiresIn: '1m' });
        const socket = { handshake: { auth: { token } }, data: {} };
        authenticateSocket(socket, (error) => {
            expect(error).toBeUndefined();
            expect(socket.data.userId).toBe('507f1f77bcf86cd799439011');
            expect(socket.data.tokenExp).toBeTypeOf('number');
        });
    });
});
