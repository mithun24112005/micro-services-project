import express from 'express';
import { lookupUsers, searchUsers } from '../controllers/internalUserController.js';
import internalServiceAuth from '../middleware/internalServiceAuth.js';

const router = express.Router();

router.use(internalServiceAuth);
router.get('/search', searchUsers);
router.post('/lookup', lookupUsers);

export default router;
