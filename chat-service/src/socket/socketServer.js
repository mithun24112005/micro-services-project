import { createAdapter } from '@socket.io/redis-adapter';
import { Server } from 'socket.io';
import Joi from 'joi';
import { redisPubClient, redisSubClient } from '../config/redis.js';
import Conversation from '../models/Conversation.js';
import { getConversationForUser } from '../services/conversationService.js';
import { heartbeat, registerConnection, removeOrCleanup } from '../services/presenceService.js';
import { sendMessage, serializeMessage } from '../services/messageService.js';
import authenticateSocket from './socketAuth.js';

const conversationIdSchema = Joi.object({ conversationId: Joi.string().hex().length(24).required() });
const messageSchema = Joi.object({
    conversationId: Joi.string().hex().length(24).required(),
    clientMessageId: Joi.string().trim().min(1).max(128).required(),
    body: Joi.string().min(1).max(Number(process.env.MESSAGE_MAX_LENGTH || 4000)).required(),
}).required();

const roomName = (conversationId) => `conversation:${conversationId}`;
const userRoom = (userId) => `user:${userId}`;

const allowedOrigins = () => (process.env.SOCKET_IO_ALLOWED_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

const errorPayload = (error) => ({
    code: error.code || 'SOCKET_ERROR',
    message: error.statusCode && error.statusCode < 500 ? error.message : 'Request failed',
});

const broadcastPresence = async (io, userId, presence) => {
    const conversations = await Conversation.find({ participants: String(userId) }).select('participants').lean();
    const peerIds = new Set(
        conversations.flatMap((conversation) => conversation.participants)
            .filter((participantId) => participantId !== String(userId)),
    );
    for (const peerId of peerIds) {
        io.to(userRoom(peerId)).emit('presence:update', {
            userId: String(userId),
            online: presence.online,
            lastSeenAt: presence.lastSeenAt || null,
        });
    }
};

const createSocketServer = (httpServer) => {
    const io = new Server(httpServer, {
        cors: { origin: allowedOrigins(), credentials: true },
        transports: ['websocket'],
        allowUpgrades: false,
    });
    io.adapter(createAdapter(redisPubClient, redisSubClient));
    io.use(authenticateSocket);

    io.on('connection', async (socket) => {
        const userId = socket.data.userId;
        const expiryTimer = setTimeout(() => {
            socket.emit('error', { code: 'AUTH_TOKEN_EXPIRED', message: 'Access token expired' });
            socket.disconnect(true);
        }, Math.max(1, (socket.data.tokenExp * 1000) - Date.now()));
        const heartbeatTimer = setInterval(() => {
            heartbeat(userId, socket.id).catch(() => socket.disconnect(true));
        }, Number(process.env.PRESENCE_HEARTBEAT_SECONDS || 20) * 1000);

        try {
            await registerConnection(userId, socket.id);
            socket.join(userRoom(userId));
            await broadcastPresence(io, userId, { online: true });
        } catch (error) {
            socket.emit('error', { code: 'PRESENCE_UNAVAILABLE', message: 'Presence is temporarily unavailable' });
            socket.disconnect(true);
            return;
        }

        socket.on('conversation:subscribe', async (payload, acknowledgement) => {
            try {
                const { error, value } = conversationIdSchema.validate(payload, { abortEarly: true, allowUnknown: false });
                if (error) throw Object.assign(new Error(error.details[0].message), { statusCode: 400, code: 'INVALID_EVENT_PAYLOAD' });
                await getConversationForUser(value.conversationId, userId);
                socket.join(roomName(value.conversationId));
                acknowledgement?.({ success: true });
            } catch (error) {
                const payload = errorPayload(error);
                socket.emit('error', payload);
                acknowledgement?.({ success: false, error: payload });
            }
        });

        socket.on('conversation:unsubscribe', async (payload, acknowledgement) => {
            try {
                const { error, value } = conversationIdSchema.validate(payload, { abortEarly: true, allowUnknown: false });
                if (error) throw Object.assign(new Error(error.details[0].message), { statusCode: 400, code: 'INVALID_EVENT_PAYLOAD' });
                socket.leave(roomName(value.conversationId));
                acknowledgement?.({ success: true });
            } catch (error) {
                const payload = errorPayload(error);
                socket.emit('error', payload);
                acknowledgement?.({ success: false, error: payload });
            }
        });

        socket.on('message:send', async (payload, acknowledgement) => {
            try {
                const { error, value } = messageSchema.validate(payload, { abortEarly: true, allowUnknown: false });
                if (error) throw Object.assign(new Error(error.details[0].message), { statusCode: 400, code: 'INVALID_EVENT_PAYLOAD' });
                const result = await sendMessage({ ...value, senderId: userId });
                const serialized = serializeMessage(result.message);
                io.to(roomName(value.conversationId)).emit('message:new', serialized);
                acknowledgement?.({ success: true, duplicate: result.duplicate, message: serialized });
            } catch (error) {
                const payload = errorPayload(error);
                socket.emit('error', payload);
                acknowledgement?.({ success: false, error: payload });
            }
        });

        socket.on('disconnect', async () => {
            clearTimeout(expiryTimer);
            clearInterval(heartbeatTimer);
            const presence = await removeOrCleanup(userId, socket.id).catch(() => ({ online: false }));
            if (!presence.online) {
                await broadcastPresence(io, userId, presence).catch(() => undefined);
            }
        });
    });

    return io;
};

export { createSocketServer, roomName, userRoom };
