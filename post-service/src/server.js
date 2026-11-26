import dotenv from 'dotenv';
dotenv.config();
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import postRoutes from './routes/postRoutes.js';
import errorHandler from './middleware/errorHandler.js';
import logger from './utils/logger.js';
import {connectDB,redisClient} from './config/db.js';
import {connectToRabbitMQ} from './utils/rabbitmq.js';

const app = express();

const PORT = process.env.PORT || 3002;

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

// Middleware
app.use(cors());
app.use(helmet());
app.use(express.json());
app.use(apiRateLimit);

// Routes
app.use('/api/posts', (req,res,next) => {
    req.redisClient = redisClient;
    next();
}, postRoutes);

// Error handling
app.use(errorHandler);

const startServer = async () => {
    try{
        await connectToRabbitMQ();
        await connectDB();
        app.listen(PORT, () => {
            logger.info(`Server is running on port ${PORT}`);
        });
    } catch (error) {
        logger.error('Failed to connect to services', { error: error.message, stack: error.stack });
        process.exitCode = 1;
    }
};

startServer().catch((error) => {
    logger.error('Failed to start post service', { error: error.message, stack: error.stack });
    redisClient.disconnect();
    process.exitCode = 1;
});