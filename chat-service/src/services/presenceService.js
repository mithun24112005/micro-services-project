import UserPresence from '../models/UserPresence.js';
import { redisClient, redisKey } from '../config/redis.js';
import logger from '../utils/logger.js';

const registerScript = `
local connections = KEYS[1]
local state = KEYS[2]
local known = KEYS[3]
local now = tonumber(ARGV[1])
local expires = tonumber(ARGV[2])
local socketId = ARGV[3]
local userId = ARGV[4]
redis.call('ZREMRANGEBYSCORE', connections, '-inf', now)
redis.call('ZADD', connections, expires, socketId)
redis.call('SADD', known, userId)
redis.call('HSET', state, 'online', '1')
return redis.call('ZCARD', connections)
`;

const removeScript = `
local connections = KEYS[1]
local state = KEYS[2]
local known = KEYS[3]
local now = tonumber(ARGV[1])
local socketId = ARGV[2]
local userId = ARGV[3]
redis.call('ZREMRANGEBYSCORE', connections, '-inf', now)
if socketId ~= '' then redis.call('ZREM', connections, socketId) end
local count = redis.call('ZCARD', connections)
if count > 0 then
  redis.call('HSET', state, 'online', '1')
  redis.call('SADD', known, userId)
  return { count, '' }
end
local wasOnline = redis.call('HGET', state, 'online')
if wasOnline == '1' then
  redis.call('HSET', state, 'online', '0', 'pendingLastSeenAt', tostring(now))
end
local pending = redis.call('HGET', state, 'pendingLastSeenAt') or ''
return { count, pending }
`;

const acknowledgeScript = `
local state = KEYS[1]
local known = KEYS[2]
local userId = ARGV[1]
local candidate = ARGV[2]
local pending = redis.call('HGET', state, 'pendingLastSeenAt')
if pending == candidate then
  redis.call('HSET', state, 'lastSeenPersistedAt', candidate)
  redis.call('HDEL', state, 'pendingLastSeenAt')
  if redis.call('HGET', state, 'online') ~= '1' then redis.call('SREM', known, userId) end
  return 1
end
return 0
`;

const prefix = (suffix) => redisKey(`presence:${suffix}`);
const userKeys = (userId) => ({
    connections: prefix(`user:${userId}:connections`),
    state: prefix(`user:${userId}:state`),
    known: prefix('known-users'),
});

const nowSeconds = () => Math.floor(Date.now() / 1000);
const ttlSeconds = () => Number(process.env.PRESENCE_TTL_SECONDS || 60);

const persistPendingLastSeen = async (userId, pending) => {
    if (!pending) return null;
    const lastSeenAt = new Date(Number(pending) * 1000);
    await UserPresence.findOneAndUpdate(
        { userId: String(userId) },
        { $set: { lastSeenAt } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    const keys = userKeys(userId);
    await redisClient.eval(acknowledgeScript, 2, keys.state, keys.known, String(userId), String(pending));
    return lastSeenAt;
};

const registerConnection = async (userId, socketId) => {
    const keys = userKeys(userId);
    const now = nowSeconds();
    await redisClient.eval(registerScript, 3, keys.connections, keys.state, keys.known, now, now + ttlSeconds(), socketId, String(userId));
    return { online: true };
};

const removeOrCleanup = async (userId, socketId = '') => {
    const keys = userKeys(userId);
    const result = await redisClient.eval(removeScript, 3, keys.connections, keys.state, keys.known, nowSeconds(), socketId, String(userId));
    const pending = Array.isArray(result) ? result[1]?.toString() : '';
    const count = Number(Array.isArray(result) ? result[0] : result);
    let lastSeenAt = null;
    if (pending) lastSeenAt = await persistPendingLastSeen(userId, pending);
    return { online: count > 0, lastSeenAt };
};

const heartbeat = async (userId, socketId) => registerConnection(userId, socketId);

const getPresence = async (userId) => {
    try {
        const state = await removeOrCleanup(userId);
        if (state.online) return { online: true, lastSeenAt: null, degraded: false };
        const persisted = await UserPresence.findOne({ userId: String(userId) }).lean();
        return { online: false, lastSeenAt: persisted?.lastSeenAt || state.lastSeenAt || null, degraded: false };
    } catch (error) {
        logger.warn('Redis presence unavailable; serving durable last-seen state', { error: error.message, userId: String(userId) });
        const persisted = await UserPresence.findOne({ userId: String(userId) }).lean();
        return { online: false, lastSeenAt: persisted?.lastSeenAt || null, degraded: true };
    }
};

const getOnlineUserIds = async () => redisClient.smembers(prefix('known-users'));

const scanKnownUsers = async () => {
    const key = prefix('known-users');
    let cursor = '0';
    do {
        const [nextCursor, users] = await redisClient.sscan(key, cursor, 'COUNT', 50);
        cursor = nextCursor;
        for (const userId of users) await removeOrCleanup(userId);
    } while (cursor !== '0');
};

const rebuildKnownUsers = async () => {
    const key = prefix('known-users');
    let lastId = null;
    const pageSize = 100;
    while (true) {
        const filter = lastId ? { _id: { $gt: lastId } } : {};
        const rows = await UserPresence.find(filter).sort({ _id: 1 }).limit(pageSize).select('userId _id').lean();
        if (rows.length === 0) break;
        await redisClient.sadd(key, ...rows.map((row) => row.userId));
        lastId = rows.at(-1)._id;
        if (rows.length < pageSize) break;
    }
};

const startCleanup = () => {
    const interval = Number(process.env.PRESENCE_CLEANUP_INTERVAL_SECONDS || 30) * 1000;
    return setInterval(() => scanKnownUsers().catch((error) => logger.warn('Presence cleanup failed', { error: error.message })), interval);
};

export {
    getOnlineUserIds,
    getPresence,
    heartbeat,
    rebuildKnownUsers,
    registerConnection,
    removeOrCleanup,
    startCleanup,
};
