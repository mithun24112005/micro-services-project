import express from 'express';
import { searchPostController } from '../controllers/searchController.js';
import authenticateRequest from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(authenticateRequest);

router.get('/search', searchPostController);

export default router;