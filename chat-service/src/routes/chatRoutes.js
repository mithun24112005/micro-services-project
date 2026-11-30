import express from 'express';
import authenticateRequest from '../middleware/authMiddleware.js';
import { createConversation, getConversation, getConversations } from '../controllers/conversationController.js';
import { getConversationMessages, synchronizeMessages } from '../controllers/messageController.js';
import { getUserPresence, listUsersController, searchUsersController } from '../controllers/userController.js';

const router = express.Router();

router.use(authenticateRequest);
router.post('/conversations', createConversation);
router.get('/conversations', getConversations);
router.get('/conversations/:conversationId', getConversation);
router.get('/conversations/:conversationId/messages', getConversationMessages);
router.post('/sync', synchronizeMessages);
router.get('/users', listUsersController);
router.get('/users/search', searchUsersController);
router.get('/users/:userId/presence', getUserPresence);

export default router;
