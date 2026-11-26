import mongoose from 'mongoose';
import Redis from 'ioredis';
import dotenv from 'dotenv';
import logger from '../utils/logger.js';

dotenv.config();

const connectDB = async () => {
    await mongoose.connect(process.env.MONGO_URI);
    logger.info('MongoDB connected successfully');
};

const redisClient = new Redis(process.env.REDIS_URL);

export { connectDB, redisClient };