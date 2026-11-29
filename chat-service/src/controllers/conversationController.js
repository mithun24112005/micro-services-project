import { conversationDetails, createOrFindConversation, getConversationForUser, listConversations } from '../services/conversationService.js';

const createConversation = async (req, res, next) => {
    try {
        const conversation = await createOrFindConversation({
            requesterId: req.user.userId,
            participantId: req.body?.participantId,
        });
        return res.status(201).json({ success: true, conversation: await conversationDetails(conversation) });
    } catch (error) {
        return next(error);
    }
};

const getConversations = async (req, res, next) => {
    try {
        return res.status(200).json({ success: true, conversations: await listConversations(req.user.userId) });
    } catch (error) {
        return next(error);
    }
};

const getConversation = async (req, res, next) => {
    try {
        const conversation = await getConversationForUser(req.params.conversationId, req.user.userId);
        return res.status(200).json({ success: true, conversation: await conversationDetails(conversation) });
    } catch (error) {
        return next(error);
    }
};

export { createConversation, getConversation, getConversations };
