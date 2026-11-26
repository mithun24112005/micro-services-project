import logger from '../utils/logger.js';
import Search from '../models/Search.js';
import { invalidateSearchCache } from '../utils/searchCache.js';

async function handlePostCreatedEvent(event, redisClient) {
    try{
        if (!event.postId || !event.userId || typeof event.content !== 'string') {
            throw new Error('post.created event must include postId, userId, and content');
        }
        await Search.updateOne(
            { postId: String(event.postId) },
            {
                $set: {
                    userId: String(event.userId),
                    content: event.content,
                    createdAt: event.createdAt || new Date(),
                },
            },
            { upsert: true, runValidators: true }
        );
        await invalidateSearchCache(redisClient);
        logger.info('Post created event handled successfully', { postId: event.postId });
    }
    catch(error){
        logger.error('Error handling post.created event', { error: error.message, stack: error.stack });
        throw error;
    }
}

async function handlePostDeletedEvent(event, redisClient) {
    try{
        if (!event.postId) {
            throw new Error('post.deleted event must include postId');
        }
        await Search.deleteOne({ postId: String(event.postId) });
        await invalidateSearchCache(redisClient);
        logger.info('Post deleted event handled successfully', { postId: event.postId });
    }
    catch(error){
        logger.error('Error handling post.deleted event', { error: error.message, stack: error.stack });
        throw error;
    }
}

export { handlePostCreatedEvent, handlePostDeletedEvent };