import net from 'node:net';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Conversation from '../src/models/Conversation.js';
import { canonicalDirectKey, normalizeParticipants } from '../src/services/conversationService.js';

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

const suite = process.env.MONGO_URI && await canReach(process.env.MONGO_URI, 27017) ? describe : describe.skip;

suite('conversation persistence', () => {
    beforeAll(async () => {
        await mongoose.connect(process.env.MONGO_URI);
    });

    afterAll(async () => {
        await mongoose.disconnect();
    });

    it('creates a canonical direct key from sorted distinct participants', () => {
        expect(normalizeParticipants(['b', 'a'])).toEqual(['a', 'b']);
        expect(canonicalDirectKey('b', 'a')).toBe('a:b');
    });

    it('enforces two distinct participants at the model boundary', async () => {
        await expect(Conversation.create({ participants: ['a'], directKey: 'a' })).rejects.toThrow();
    });

    it('enforces a unique direct key under concurrent inserts', async () => {
        const directKey = `test-${new mongoose.Types.ObjectId()}-${new mongoose.Types.ObjectId()}`;
        const participants = ['507f1f77bcf86cd799439011', '507f1f77bcf86cd799439012'];
        const results = await Promise.allSettled([
            Conversation.create({ participants, directKey }),
            Conversation.create({ participants, directKey }),
        ]);
        expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
        await Conversation.deleteOne({ directKey });
    });
});
