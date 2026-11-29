import express from 'express';
import {connectDB,redisClient} from './config/db.js';
import logger from './utils/logger.js';
import helmet from 'helmet';
import cors from 'cors';
import {RateLimiterRedis} from 'rate-limiter-flexible';
import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import routes from './routes/identityService.js';
import internalUserRoutes from './routes/internalUserRoutes.js';
import errorHandler from './middleware/errorHandler.js';

const PORT = process.env.PORT || 3001;

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());

connectDB();

app.use((req, res, next) => {
    logger.info(`Recieved ${req.method} request to ${req.url}`);
    logger.info(`Request body: ${JSON.stringify(req.body)}`);
    next();
});

// DDOS protection using rate limiting
const rateLimiter = new RateLimiterRedis({ // this function is used to limit the number of requests from a single IP address to prevent DDOS attacks
    storeClient: redisClient,
    keyPrefix: 'middleware',
    points: 10, // Number of points
    duration: 1, // Per second
});

app.use((req,res,next)=>{ // this middleware is used to limit the number of requests from a single IP address to prevent DDOS attacks
    rateLimiter.consume(req.ip)
        .then(() => {
            next();
        })
        .catch(() => {
            logger.warn(`Rate limit exceeded for IP: ${req.ip}`);
            res.status(429).json({success: false, error: 'Too many requests' });
        });
});

// IP based rate limiting for sensitive endpoints
const sensitiveRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 15, // limit each IP to 5 requests per windowMs
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    handler: (req, res) => {
        logger.warn(`Sensitive endpoint rate limit exceeded for IP: ${req.ip}`);
        res.status(429).json({ success: false, error: 'Too many requests from this IP, please try again later.' });
    },
    store: new RedisStore({
        sendCommand: (command, ...args) => redisClient.call(command, ...args),
    }),
});

// apply sensitive rate limiter to sensitive endpoints
app.use('/api/auth/register', sensitiveRateLimiter);

// routes
app.use('/api/auth', routes);
app.use('/api/internal/users', internalUserRoutes);

// error handling middleware
app.use(errorHandler);

app.listen(PORT, () => {
    logger.info(`Identity service running on port ${PORT}`);
});

// unhandled promise rejection --> used to catch unhandled promise rejections and log them for debugging purposes
process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    // Application specific logging, throwing an error, or other logic here
});
