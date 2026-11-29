import net from 'node:net';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectRedis, disconnectRedis } from '../src/config/redis.js';
import UserPresence from '../src/models/UserPresence.js';
import { getPresence, registerConnection, removeOrCleanup } from '../src/services/presenceService.js';

const canReach = async (uri, defaultPort) => {
    if (!uri) return false;
    try {
        const parsed = new URL(uri.replace('mongodb+srv://', 'mongodb://'));
        return await new Promise((resolve) => {
            const socket = net.createConnection({ host: parsed.hostname, port: Number(parsed.port) || defaultPort });
            const finish = (value) => { socket.destroy(); resolve(value); };
            socket.setTimeout(500, () => finish(false));
            socket.once('connect', () => finish(true));
            socket.once('error', () => finish(false));
        });
    } catch (error) {
        return false;
    }
};

const infrastructureAvailable = process.env.MONGO_URI
    && process.env.REDIS_URL
    && await canReach(process.env.MONGO_URI, 27017)
    && await canReach(process.env.REDIS_URL, 6379);
const suite = infrastructureAvailable ? describe : describe.skip;

suite('multi-device presence', () => {
    const userId = '507f1f77bcf86cd799439099';

    beforeAll(async () => {
        process.env.REDIS_KEY_PREFIX = 'chat:test:presence:';
        await mongoose.connect(process.env.MONGO_URI);
        await connectRedis();
    });

    afterAll(async () => {
        await UserPresence.deleteOne({ userId });
        await disconnectRedis();
        await mongoose.disconnect();
    });

    it('keeps a user online while another device remains connected', async () => {
        await registerConnection(userId, 'device-a');
        await registerConnection(userId, 'device-b');
        const firstDisconnect = await removeOrCleanup(userId, 'device-a');
        expect(firstDisconnect.online).toBe(true);
        const secondDisconnect = await removeOrCleanup(userId, 'device-b');
        expect(secondDisconnect.online).toBe(false);
        expect(secondDisconnect.lastSeenAt).toBeInstanceOf(Date);
    });

    it('reads durable last-seen state after the user goes offline', async () => {
        await registerConnection(userId, 'device-c');
        await removeOrCleanup(userId, 'device-c');
        const presence = await getPresence(userId);
        expect(presence.online).toBe(false);
        expect(presence.lastSeenAt).toBeInstanceOf(Date);
    });
});
