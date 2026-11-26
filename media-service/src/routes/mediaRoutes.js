import express from 'express';
import multer from 'multer';
import { uploadMedia, getAllMedia } from '../controllers/mediaController.js';
import { authenticateRequest } from '../middleware/authMiddleware.js';
import logger from '../utils/logger.js';

const router = express.Router();

// congigure multer for file upload
const upload=multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }, // Limit file size to 10MB
}).single('file');

router.post('/upload', authenticateRequest, (req, res,next) => {
    upload(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            logger.error('Multer error:', err);
            return res.status(400).json({ success: false, message: 'File upload error', error: err.message });
        }
        else if (err) {
            logger.error('Unknown error during file upload:', err);
            return res.status(500).json({ success: false, message: 'Unknown error during file upload', error: err.message });
        }
        if(!req.file) {
            logger.error('No file uploaded');
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }
        next();
    });
}, uploadMedia);

router.get('/get-all', authenticateRequest, getAllMedia);

export default router;
