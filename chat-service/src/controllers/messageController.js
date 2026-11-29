import { getMessages, synchronize } from '../services/messageService.js';

const getConversationMessages = async (req, res, next) => {
    try {
        const result = await getMessages({
            conversationId: req.params.conversationId,
            userId: req.user.userId,
            cursor: req.query.cursor,
            direction: req.query.direction || 'older',
            limit: req.query.limit,
        });
        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return next(error);
    }
};

const synchronizeMessages = async (req, res, next) => {
    try {
        const result = await synchronize({ userId: req.user.userId, conversations: req.body?.conversations });
        return res.status(200).json({ success: true, conversations: result });
    } catch (error) {
        return next(error);
    }
};

export { getConversationMessages, synchronizeMessages };
