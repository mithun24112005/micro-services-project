import Search from '../models/Search.js';
import logger from '../utils/logger.js';

const searchPostController = async (req, res) => {
    logger.info('Received search request');
    try{
        const { query } = req.query;
        if (typeof query !== 'string' || !query.trim()) {
            logger.warn('Search query parameter is missing');
            return res.status(400).json({ success: false, message: 'Query parameter is required' });
        }
        const normalizedQuery = query.trim();
        const cacheKey = `search:results:${normalizedQuery.toLowerCase()}`;
        const redisClient = req.redisClient;
        const cachedResults = await redisClient.get(cacheKey);
        if (cachedResults !== null) {
            logger.info('Search results cache hit', { query: normalizedQuery });
            return res.status(200).json({ success: true, data: JSON.parse(cachedResults) });
        }

        const searchResults = await Search.find(
            { $text: { $search: normalizedQuery } },
            { score: { $meta: 'textScore' } }
        ).sort({ score: { $meta: 'textScore' } }).limit(10);
        await redisClient.setex(cacheKey, 180, JSON.stringify(searchResults));
        logger.info('Search completed successfully', { query: normalizedQuery, resultsCount: searchResults.length });
        return res.status(200).json({ success: true, data: searchResults });
    } catch (error) {
        logger.error('Error occurred during search', { error: error.message, stack: error.stack });
        return res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
};

export { searchPostController };