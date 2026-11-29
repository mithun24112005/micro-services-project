import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { beforeAll, afterAll, afterEach, describe, expect, it } from 'vitest';
import internalUserRoutes from '../src/routes/internalUserRoutes.js';
import User from '../src/models/User.js';

const token = 'identity-integration-test-token';
const app = express();
app.use(express.json());
app.use('/api/internal/users', internalUserRoutes);
app.use((error, req, res, next) => {
    res.status(500).json({ success: false, message: error.message });
});

const canRun = Boolean(process.env.MONGO_URI);
const suite = canRun ? describe : describe.skip;

describe('internal user authentication', () => {
    it('rejects requests without the internal token even when MongoDB is unavailable', async () => {
        process.env.INTERNAL_SERVICE_TOKEN = token;
        const response = await request(app).get('/api/internal/users/search').query({ username: 'someone' });
        expect(response.status).toBe(401);
    });
});

suite('internal user APIs', () => {
    let createdUserIds = [];

    beforeAll(async () => {
        process.env.INTERNAL_SERVICE_TOKEN = token;
        await mongoose.connect(process.env.MONGO_URI);
    });

    afterEach(async () => {
        if (createdUserIds.length > 0) {
            await User.deleteMany({ _id: { $in: createdUserIds } });
            createdUserIds = [];
        }
    });

    afterAll(async () => {
        await mongoose.disconnect();
    });

    it('rejects requests without the internal token', async () => {
        const response = await request(app).get('/api/internal/users/search').query({ username: 'someone' });
        expect(response.status).toBe(401);
    });

    it('returns only public fields from username search', async () => {
        const user = await User.create({
            username: `chatsearch${Date.now()}`,
            email: `chatsearch${Date.now()}@example.test`,
            password: 'test-password',
        });
        createdUserIds.push(user._id);

        const response = await request(app)
            .get('/api/internal/users/search')
            .set('X-Internal-Service-Token', token)
            .query({ username: user.username.slice(0, 8) });

        expect(response.status).toBe(200);
        expect(response.body.users[0]).toEqual({ id: user._id.toString(), username: user.username });
        expect(response.body.users[0]).not.toHaveProperty('email');
        expect(response.body.users[0]).not.toHaveProperty('password');
    });

    it('looks up a bounded list of users without exposing sensitive fields', async () => {
        const user = await User.create({
            username: `chatlookup${Date.now()}`,
            email: `chatlookup${Date.now()}@example.test`,
            password: 'test-password',
        });
        createdUserIds.push(user._id);

        const response = await request(app)
            .post('/api/internal/users/lookup')
            .set('X-Internal-Service-Token', token)
            .send({ userIds: [user._id.toString()] });

        expect(response.status).toBe(200);
        expect(response.body.users).toEqual([{ id: user._id.toString(), username: user.username }]);
    });
});
