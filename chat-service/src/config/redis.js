import Redis from 'ioredis';
import dotenv from 'dotenv';
import logger from '../utils/logger.js';

dotenv.config();

const redisOptions = {
    lazyConnect: true,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
};

const redisClient = new Redis(process.env.REDIS_URL, redisOptions);
const redisPubClient = new Redis(process.env.REDIS_URL, redisOptions);
const redisSubClient = new Redis(process.env.REDIS_URL, redisOptions);

const connectRedis = async () => {
    await Promise.all([redisClient.connect(), redisPubClient.connect(), redisSubClient.connect()]);
    await redisClient.ping();
    logger.info('Redis connected successfully');
};

const disconnectRedis = async () => {
    await Promise.all([
        redisClient.quit(),
        redisPubClient.quit(),
        redisSubClient.quit(),
    ]);
};

const redisKey = (suffix) => `${process.env.REDIS_KEY_PREFIX || 'chat:'}${suffix}`;

export {
    redisClient,
    redisPubClient,
    redisSubClient,
    connectRedis,
    disconnectRedis,
    redisKey,
};
