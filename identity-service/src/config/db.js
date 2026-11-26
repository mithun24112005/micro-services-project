import mongoose from 'mongoose';
import Redis from 'ioredis';
import dotenv from 'dotenv';
import logger from '../utils/logger.js';

dotenv.config();

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        logger.info('MongoDB connected successfully');
    }
    catch (err) {
        logger.error('Error connecting to MongoDB', { error: err.message, stack: err.stack });
        process.exit(1);
    }
};

const redisClient = new Redis(process.env.REDIS_URL);

export { connectDB, redisClient };