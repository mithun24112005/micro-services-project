const encodeCursor = (conversationId, sequence) => Buffer.from(JSON.stringify({
    conversationId: String(conversationId),
    sequence,
})).toString('base64url');

const decodeCursor = (cursor, conversationId) => {
    if (!cursor) return null;

    try {
        const decoded = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
        if (decoded.conversationId !== String(conversationId) || !Number.isInteger(decoded.sequence) || decoded.sequence < 1) {
            throw new Error('Invalid cursor');
        }
        return decoded.sequence;
    } catch (error) {
        const cursorError = new Error('Invalid cursor');
        cursorError.statusCode = 400;
        cursorError.code = 'INVALID_CURSOR';
        throw cursorError;
    }
};

export { encodeCursor, decodeCursor };
