import dotenv from 'dotenv';
dotenv.config();

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connectDB, disconnectDB, isMongoReady } from './config/db.js';
import { connectRedis, disconnectRedis, redisClient } from './config/redis.js';
import chatRoutes from './routes/chatRoutes.js';
import requestId from './middleware/requestId.js';
import errorHandler from './middleware/errorHandler.js';
import logger from './utils/logger.js';
import { createSocketServer } from './socket/socketServer.js';
import { rebuildKnownUsers, startCleanup } from './services/presenceService.js';

const PORT = Number(process.env.PORT || 3005);
const app = express();
const httpServer = http.createServer(app);

app.use(requestId);
app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '64kb' }));

app.get('/health', (req, res) => {
    res.status(200).json({ success: true, status: 'ok' });
});

app.get('/ready', async (req, res) => {
    let redisReady = false;
    try {
        redisReady = (await redisClient.ping()) === 'PONG';
    } catch (error) {
        logger.warn('Readiness Redis check failed', { error: error.message, requestId: req.requestId });
    }

    const ready = isMongoReady() && redisReady;
    return res.status(ready ? 200 : 503).json({
        success: ready,
        status: ready ? 'ready' : 'not-ready',
        dependencies: { mongo: isMongoReady(), redis: redisReady },
    });
});

app.use('/api/chat', chatRoutes);
app.use(errorHandler);

let cleanupTimer;
let io;

const startServer = async () => {
    redisClient.on('ready', () => {
        rebuildKnownUsers().catch((error) => logger.warn('Presence key rebuild failed after Redis ready', { error: error.message }));
    });
    await connectDB();
    await connectRedis();
    await rebuildKnownUsers();
    cleanupTimer = startCleanup();
    io = createSocketServer(httpServer);

    await new Promise((resolve) => httpServer.listen(PORT, resolve));
    logger.info(`Chat Service running on port ${PORT}`);
    return { app, httpServer, io };
};

const stopServer = async () => {
    if (cleanupTimer) clearInterval(cleanupTimer);
    if (io) await new Promise((resolve) => io.close(resolve));
    if (httpServer.listening) await new Promise((resolve) => httpServer.close(resolve));
    await disconnectRedis();
    await disconnectDB();
};

const isMain = process.argv[1]
    && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
    startServer().catch((error) => {
        logger.error('Failed to start Chat Service', { error: error.message, stack: error.stack });
        process.exitCode = 1;
    });
}

export { app, httpServer, startServer, stopServer };
