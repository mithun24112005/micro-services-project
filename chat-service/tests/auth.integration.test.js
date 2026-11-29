import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import authenticateRequest from '../src/middleware/authMiddleware.js';

process.env.JWT_SECRET = 'chat-test-secret';

const app = express();
app.get('/protected', authenticateRequest, (req, res) => res.json({ userId: req.user.userId }));

describe('REST authentication', () => {
    it('rejects a missing access token', async () => {
        const response = await request(app).get('/protected');
        expect(response.status).toBe(401);
    });

    it('accepts the JWT id claim and exposes it as the authenticated user ID', async () => {
        const token = jwt.sign({ id: '507f1f77bcf86cd799439011' }, process.env.JWT_SECRET, { expiresIn: '1m' });
        const response = await request(app).get('/protected').set('Authorization', `Bearer ${token}`);
        expect(response.status).toBe(200);
        expect(response.body.userId).toBe('507f1f77bcf86cd799439011');
    });
});
