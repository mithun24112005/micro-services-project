import mongoose from 'mongoose';
import dotenv from 'dotenv';
import logger from '../utils/logger.js';

dotenv.config();

const connectDB = async () => {
    await mongoose.connect(process.env.MONGO_URI, {
        serverSelectionTimeoutMS: 5000,
    });
    logger.info('MongoDB connected successfully');
};

const disconnectDB = async () => {
    await mongoose.disconnect();
};

const isMongoReady = () => mongoose.connection.readyState === 1;

export { connectDB, disconnectDB, isMongoReady };
