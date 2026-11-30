import express from 'express';
import crypto from 'node:crypto';
import dotenv from 'dotenv';
import cors from 'cors';
import Redis from 'ioredis';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import logger from './utils/logger.js';
import proxy from 'express-http-proxy';
import errorHandler from './middleware/errorHandler.js';
import validateToken from './middleware/authMiddleware.js';

dotenv.config();

const app = express();

const PORT = process.env.PORT || 3000;
const MEDIA_SERVICE_URL = process.env.MEDIA_SERVICE_URL || 'http://localhost:3003';
const SEARCH_SERVICE_URL = process.env.SEARCH_SERVICE_URL || 'http://localhost:3004';
const CHAT_SERVICE_URL = process.env.CHAT_SERVICE_URL || 'http://localhost:3005';
const redisClient = new Redis(process.env.REDIS_URL);

app.use(helmet());
app.use(cors());

// rate limiting
const ratelimit= rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 150, // Limit each IP to 100 requests per windowMs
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

app.use(ratelimit);

app.use((req, res, next) => {
    logger.info(`Recieved ${req.method} request to ${req.url}`);
    logger.info(`Request body: ${JSON.stringify(req.body)}`);
    next();
});

const proxyOptions = {
    proxyReqPathResolver: (req) => {
        return req.originalUrl.replace(/^\/v1/, '/api');
    },
    proxyErrorHandler: (err, res, next) => {
        logger.error(`Proxy error: ${err.message}`);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
};

// setting up proxy for our identity service
app.use('/v1/auth', proxy(process.env.IDENTITY_SERVICE_URL,{
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
        proxyReqOpts.headers['content-type'] = 'application/json';
        return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
        logger.info(`Response from identity service: ${proxyRes.statusCode}`);
        return proxyResData;
    }
}));

// setting up proxy for our post service
app.use('/v1/posts', validateToken, proxy(process.env.POST_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
        proxyReqOpts.headers['content-type'] = 'application/json';
        proxyReqOpts.headers['x-user-id'] = srcReq.user.id; // Pass the user ID to the post service
        return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
        logger.info(`Response from post service: ${proxyRes.statusCode}`);
        return proxyResData;
    }
}));

// setting up proxy for our media service
app.use('/v1/media', validateToken, proxy(MEDIA_SERVICE_URL, {
    ...proxyOptions,
    parseReqBody: false,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
        proxyReqOpts.headers['x-user-id'] = srcReq.user.id;
        return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
        logger.info(`Response from media service: ${proxyRes.statusCode}`);
        return proxyResData;
    }
}));

// setting up proxy for our search service
app.use('/v1/search', validateToken, proxy(SEARCH_SERVICE_URL, {
    ...proxyOptions,
    proxyReqPathResolver: (req) => req.originalUrl.replace(/^\/v1/, ''),
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
        proxyReqOpts.headers['x-user-id'] = srcReq.user.id;
        return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData) => {
        logger.info(`Response from search service: ${proxyRes.statusCode}`);
        return proxyResData;
    }
}));

// REST proxy for the chat service. Socket.IO connects directly to chat-service.
app.use('/v1/chat', validateToken, proxy(CHAT_SERVICE_URL, {
    ...proxyOptions,
    proxyReqPathResolver: (req) => `/api/chat${req.url.startsWith('/') ? req.url : `/${req.url}`}`,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
        proxyReqOpts.headers['content-type'] = 'application/json';
        proxyReqOpts.headers['x-request-id'] = srcReq.headers['x-request-id'] || crypto.randomUUID();
        return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData) => {
        logger.info(`Response from chat service: ${proxyRes.statusCode}`);
        return proxyResData;
    },
}));

app.use(errorHandler);

app.get('/', (req, res) => {
    res.json({ success: true, message: 'API Gateway is running' });
});

app.listen(PORT, () => {
    logger.info(`API Gateway is running on port ${PORT}`);
    logger.info('Identity service proxy configured');
    logger.info('Post service proxy configured');
    logger.info('Media service proxy configured');
    logger.info('Search service proxy configured');
    logger.info('Chat service REST proxy configured');
    logger.info('Redis client initialized for rate limiting');
});
