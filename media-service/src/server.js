import express from 'express';
import dotenv from 'dotenv';
dotenv.config();
import mediaRoutes from './routes/mediaRoutes.js';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import logger from './utils/logger.js';
import errorHandler from './middleware/errorHandler.js';
import { connectToRabbitMQ, consumeFromRabbitMQ } from './utils/rabbitmq.js';
import { handleMediaDeletedEvent } from '../eventHandlers/mediaEventHandlers.js';

const PORT = process.env.PORT || 3003;
const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());


app.use((req, res, next) => {
    logger.info(`Received request: ${req.method} request to ${req.url}`);
    logger.info(`Request body: ${JSON.stringify(req.body)}`);
    next();
});

// implement IP based rate limiting for sensitive endpoints

app.use('/api/media', mediaRoutes);
app.use(errorHandler);

const startServer = async () => {
    try{
        await mongoose.connect(process.env.MONGO_URI);
        logger.info('MongoDB connected successfully');
        await connectToRabbitMQ();
        await consumeFromRabbitMQ('post.deleted', handleMediaDeletedEvent);
        app.listen(PORT, () => {
            logger.info(`Media service is running on port ${PORT}`);
        });
    }
    catch (error) {
        logger.error('Failed to connect to required services', { error: error.message, stack: error.stack });
        process.exitCode = 1;
    }
};

startServer().catch((error) => {
    logger.error('Failed to start media service', { error: error.message, stack: error.stack });
    process.exitCode = 1;
});

process.on('unhandledRejection', (reason, promise) => {
    logger.error(`Unhandled Rejection at: ${promise}, reason: ${reason}`);
    // Application specific logging, throwing an error, or other logic here
});