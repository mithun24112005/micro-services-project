import dotenv from 'dotenv';
dotenv.config();
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import logger from './utils/logger.js';
import errorHandler from './middleware/errorHandler.js';
import { connectDB, redisClient } from './config/db.js';
import { connectToRabbitMQ, consumeFromRabbitMQ } from './utils/rabbitmq.js';
import searchRoutes from './routes/searchRoutes.js';
import { handlePostCreatedEvent, handlePostDeletedEvent } from './eventHandlers/searchEventHandler.js';

const PORT = process.env.PORT || 3004;
const app = express();

const apiRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        logger.warn(`API rate limit exceeded for IP: ${req.ip}`);
        res.status(429).json({ success: false, message: 'Too many requests. Please try again later.' });
    },
});

app.use(cors());
app.use(helmet());
app.use(express.json());
app.use(apiRateLimit);
app.use('/search', (req, res, next) => {
    req.redisClient = redisClient;
    next();
}, searchRoutes);

app.use((req, res, next) => {
    logger.info(`Received ${req.method} request to ${req.url}`);
    next();
});

app.get('/health', (req, res) => {
    res.status(200).json({ success: true, service: 'search-service' });
});

app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
});

app.use(errorHandler);

redisClient.on('error', (error) => {
    logger.error('Redis connection error', { error: error.message });
});

const startServer = async () => {
    await connectDB();
    await redisClient.ping();
    logger.info('Redis connected successfully');
    await connectToRabbitMQ();
    await consumeFromRabbitMQ({
        'post.created': (event) => handlePostCreatedEvent(event, redisClient),
        'post.deleted': (event) => handlePostDeletedEvent(event, redisClient),
    });
    await new Promise((resolve, reject) => {
        const server = app.listen(PORT, () => {
            logger.info(`Search service is running on port ${PORT}`);
            resolve(server);
        });
        server.once('error', reject);
    });
};

startServer().catch(async (error) => {
    logger.error('Failed to start search service', { error: error.message, stack: error.stack });
    redisClient.disconnect();
    await mongoose.disconnect();
    process.exitCode = 1;
});

process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', { reason });
});
