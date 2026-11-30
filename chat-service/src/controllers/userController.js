import { getSharedConversation } from '../services/conversationService.js';
import { listUsers, searchUsers } from '../services/identityClient.js';
import { getPresence } from '../services/presenceService.js';

const listUsersController = async (req, res, next) => {
    try {
        return res.status(200).json({ success: true, users: await listUsers(req.user.userId) });
    } catch (error) {
        return next(error);
    }
};

const searchUsersController = async (req, res, next) => {
    try {
        const username = typeof req.query.username === 'string' ? req.query.username.trim() : '';
        if (!username || username.length > 50) {
            return res.status(400).json({ success: false, error: 'INVALID_USERNAME', message: 'username must contain 1 to 50 characters' });
        }
        return res.status(200).json({ success: true, users: await searchUsers(username) });
    } catch (error) {
        return next(error);
    }
};

const getUserPresence = async (req, res, next) => {
    try {
        await getSharedConversation(req.user.userId, req.params.userId);
        return res.status(200).json({ success: true, userId: req.params.userId, presence: await getPresence(req.params.userId) });
    } catch (error) {
        return next(error);
    }
};

export { getUserPresence, listUsersController, searchUsersController };
