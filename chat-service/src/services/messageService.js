import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { decodeCursor, encodeCursor } from '../utils/cursors.js';
import { appError, assertParticipant, assertValidConversationId, getConversationForUser } from './conversationService.js';
import { redisClient, redisKey } from '../config/redis.js';

const maxMessageLength = () => Number(process.env.MESSAGE_MAX_LENGTH || 4000);

const validateMessagePayload = ({ conversationId, clientMessageId, body }) => {
    assertValidConversationId(conversationId);
    if (typeof clientMessageId !== 'string' || clientMessageId.length < 1 || clientMessageId.length > 128) {
        throw appError(400, 'INVALID_CLIENT_MESSAGE_ID', 'clientMessageId must contain 1 to 128 characters');
    }
    if (typeof body !== 'string' || body.trim().length === 0 || body.length > maxMessageLength()) {
        throw appError(400, 'INVALID_MESSAGE_BODY', `Message body must contain 1 to ${maxMessageLength()} characters`);
    }
};

const consumeMessageRateLimit = async (userId) => {
    const points = Number(process.env.MESSAGE_RATE_LIMIT_POINTS || 20);
    const duration = Number(process.env.MESSAGE_RATE_LIMIT_DURATION_SECONDS || 10);
    const key = redisKey(`rate:messages:${userId}`);
    const count = await redisClient.incr(key);
    if (count === 1) await redisClient.expire(key, duration);
    if (count > points) {
        throw appError(429, 'MESSAGE_RATE_LIMITED', 'Too many messages; retry later');
    }
};

const reconcileConversationMetadata = async (message) => {
    const updated = await Conversation.findOneAndUpdate(
        {
            _id: message.conversationId,
            $or: [
                { lastMessageSequence: { $exists: false } },
                { lastMessageSequence: { $lt: message.sequence } },
                {
                    lastMessageSequence: message.sequence,
                    $or: [
                        { lastMessageAt: { $exists: false } },
                        { lastMessageAt: { $ne: message.createdAt } },
                    ],
                },
            ],
        },
        {
            $set: {
                lastMessageAt: message.createdAt,
                lastMessageSequence: message.sequence,
            },
        },
        { new: true },
    );

    if (!updated) {
        const conversation = await Conversation.findById(message.conversationId).select('_id lastMessageSequence lastMessageAt');
        if (!conversation) throw appError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
        if (conversation.lastMessageSequence > message.sequence) return conversation;
        if (conversation.lastMessageSequence === message.sequence && conversation.lastMessageAt?.getTime() === message.createdAt.getTime()) {
            return conversation;
        }
        throw appError(503, 'CONVERSATION_METADATA_UNAVAILABLE', 'Conversation metadata could not be reconciled');
    }
    return updated;
};

const serializeMessage = (message) => ({
    id: message._id.toString(),
    conversationId: message.conversationId.toString(),
    senderId: message.senderId,
    clientMessageId: message.clientMessageId,
    sequence: message.sequence,
    body: message.body,
    createdAt: message.createdAt,
    updatedAt: message.updatedAt,
});

const sendMessage = async ({ conversationId, senderId, clientMessageId, body }) => {
    validateMessagePayload({ conversationId, clientMessageId, body });
    const conversation = await getConversationForUser(conversationId, senderId);
    const idempotencyFilter = { conversationId, senderId: String(senderId), clientMessageId };
    const existing = await Message.findOne(idempotencyFilter);
    if (existing) {
        await reconcileConversationMetadata(existing);
        return { message: existing, duplicate: true };
    }
    await consumeMessageRateLimit(senderId);

    const sequenceSource = await Conversation.findOneAndUpdate(
        { _id: conversation._id, participants: String(senderId) },
        { $inc: { nextSequence: 1 } },
        { new: true },
    ).select('nextSequence');
    if (!sequenceSource) throw appError(403, 'CONVERSATION_FORBIDDEN', 'You are not a participant in this conversation');

    const message = new Message({
        conversationId: conversation._id,
        senderId: String(senderId),
        clientMessageId,
        sequence: sequenceSource.nextSequence,
        body: body.trim(),
    });

    try {
        await message.save();
    } catch (error) {
        if (error?.code === 11000) {
            const racedMessage = await Message.findOne(idempotencyFilter);
            if (racedMessage) {
                await reconcileConversationMetadata(racedMessage);
                return { message: racedMessage, duplicate: true };
            }
        }
        throw error;
    }

    await reconcileConversationMetadata(message);
    return { message, duplicate: false };
};

const getMessages = async ({ conversationId, userId, cursor, direction = 'older', limit = 50 }) => {
    const conversation = await getConversationForUser(conversationId, userId);
    if (!['older', 'newer'].includes(direction)) {
        throw appError(400, 'INVALID_MESSAGE_DIRECTION', 'direction must be older or newer');
    }
    const boundedLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const sequence = decodeCursor(cursor, conversationId);
    const filter = { conversationId: conversation._id };
    if (sequence !== null) {
        filter.sequence = direction === 'newer' ? { $gt: sequence } : { $lt: sequence };
    }

    const query = Message.find(filter).limit(boundedLimit + 1);
    query.sort({ sequence: direction === 'newer' ? 1 : -1 });
    let messages = await query;
    const hasMore = messages.length > boundedLimit;
    if (hasMore) messages = messages.slice(0, boundedLimit);
    if (direction !== 'newer') messages.reverse();

    const nextSequence = direction === 'newer'
        ? messages.at(-1)?.sequence
        : messages[0]?.sequence;

    return {
        messages: messages.map(serializeMessage),
        nextCursor: hasMore && nextSequence ? encodeCursor(conversationId, nextSequence) : null,
        hasMore,
    };
};

const synchronize = async ({ userId, conversations }) => {
    if (!Array.isArray(conversations) || conversations.length < 1 || conversations.length > 50) {
        throw appError(400, 'INVALID_SYNC_REQUEST', 'conversations must contain 1 to 50 entries');
    }
    const results = [];
    for (const item of conversations) {
        if (!item || !mongoose.isValidObjectId(item.conversationId)) {
            throw appError(400, 'INVALID_SYNC_REQUEST', 'Invalid conversation ID in sync request');
        }
        results.push({
            conversationId: String(item.conversationId),
            ...(await getMessages({
                conversationId: item.conversationId,
                userId,
                cursor: item.cursor,
                direction: 'newer',
                limit: item.limit,
            })),
        });
    }
    return results;
};

export {
    getMessages,
    reconcileConversationMetadata,
    sendMessage,
    serializeMessage,
    synchronize,
    validateMessagePayload,
};
