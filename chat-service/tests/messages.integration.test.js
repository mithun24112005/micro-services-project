import net from 'node:net';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Conversation from '../src/models/Conversation.js';
import Message from '../src/models/Message.js';
import { connectRedis, disconnectRedis, redisClient } from '../src/config/redis.js';
import { getMessages, reconcileConversationMetadata, sendMessage, synchronize } from '../src/services/messageService.js';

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

suite('message persistence and synchronization', () => {
    let conversation;
    const firstUser = '507f1f77bcf86cd799439011';
    const secondUser = '507f1f77bcf86cd799439012';

    beforeAll(async () => {
        process.env.REDIS_KEY_PREFIX = 'chat:test:messages:';
        await mongoose.connect(process.env.MONGO_URI);
        await connectRedis();
        conversation = await Conversation.create({
            participants: [firstUser, secondUser],
            directKey: `message-test-${new mongoose.Types.ObjectId()}`,
        });
    });

    afterAll(async () => {
        if (conversation) {
            await Message.deleteMany({ conversationId: conversation._id });
            await Conversation.deleteOne({ _id: conversation._id });
        }
        await disconnectRedis();
        await mongoose.disconnect();
    });

    it('prevents duplicate messages during concurrent retries', async () => {
        const clientMessageId = `duplicate-${Date.now()}`;
        const results = await Promise.all([
            sendMessage({ conversationId: conversation._id, senderId: firstUser, clientMessageId, body: 'hello' }),
            sendMessage({ conversationId: conversation._id, senderId: firstUser, clientMessageId, body: 'hello' }),
        ]);
        const messages = await Message.find({ conversationId: conversation._id, clientMessageId });
        expect(messages).toHaveLength(1);
        expect(results.map((result) => result.message.sequence)).toEqual([1, 1]);
    });

    it('reconciles stale metadata when an existing message is retried', async () => {
        const message = await Message.findOne({ conversationId: conversation._id, sequence: 1 });
        await Conversation.updateOne({ _id: conversation._id }, {
            $set: { lastMessageAt: new Date(0), lastMessageSequence: message.sequence },
        });
        await reconcileConversationMetadata(message);
        const updated = await Conversation.findById(conversation._id);
        expect(updated.lastMessageSequence).toBe(message.sequence);
        expect(updated.lastMessageAt.getTime()).toBe(message.createdAt.getTime());
    });

    it('does not allow a lower sequence to move conversation metadata backwards', async () => {
        const higher = await sendMessage({
            conversationId: conversation._id,
            senderId: secondUser,
            clientMessageId: `higher-${Date.now()}`,
            body: 'higher',
        });
        const lower = await Message.findOne({ conversationId: conversation._id, sequence: 1 });
        await reconcileConversationMetadata(lower);
        const updated = await Conversation.findById(conversation._id);
        expect(updated.lastMessageSequence).toBe(higher.message.sequence);
    });

    it('supports cursor history and offline synchronization', async () => {
        await sendMessage({ conversationId: conversation._id, senderId: firstUser, clientMessageId: `third-${Date.now()}`, body: 'third' });
        const history = await getMessages({ conversationId: conversation._id, userId: firstUser, limit: 1 });
        expect(history.messages).toHaveLength(1);
        expect(history.hasMore).toBe(true);
        const sync = await synchronize({
            userId: firstUser,
            conversations: [{ conversationId: conversation._id, cursor: history.nextCursor, limit: 10 }],
        });
        expect(sync[0].messages.length).toBeGreaterThan(0);
        expect(sync[0].messages.every((message, index, values) => index === 0 || values[index - 1].sequence < message.sequence)).toBe(true);
    });
});
