const invalidateSearchCache = async (redisClient) => {
    let cursor = '0';
    do {
        const [nextCursor, keys] = await redisClient.scan(
            cursor,
            'MATCH',
            'search:results:*',
            'COUNT',
            100
        );
        if (keys.length) {
            await redisClient.del(...keys);
        }
        cursor = nextCursor;
    } while (cursor !== '0');
};

export { invalidateSearchCache };
