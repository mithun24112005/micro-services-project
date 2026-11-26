import logger from '../utils/logger.js';
import { uploadMediaToCloudinary } from '../utils/cloudinary.js';
import Media from '../models/Media.js';

const uploadMedia = async (req, res) => {
    logger.info('Uploading media...');
    try{
        if(!req.file) {
            logger.warn('No file uploaded');
            return res.status(400).json({ success:false,message: 'No file uploaded' });
        }
        const {originalname, mimetype, buffer} = req.file;
        const userId=req.user.userId;
        logger.info(`User ${userId} is uploading file: ${originalname} with mimetype: ${mimetype}`);
        const cloudinaryResponse = await uploadMediaToCloudinary(req.file);
        logger.info(`Media uploaded successfully for user ${userId}: ${cloudinaryResponse.secure_url}`);
        const newlyCreatedMedia =new Media( {
            public_id: cloudinaryResponse.public_id,
            resourceType: cloudinaryResponse.resource_type,
            originalName: originalname,
            mimeType: mimetype,
            url: cloudinaryResponse.secure_url,
            userId: userId,
        })
        await newlyCreatedMedia.save();
        res.status(201).json({ success: true, message: 'Media uploaded successfully', mediaId: newlyCreatedMedia._id, url: cloudinaryResponse.secure_url });
    }
    catch (error) {
        logger.error('Error uploading media:', error);
        res.status(500).json({ success: false, message: 'Error uploading media', error: error.message });
    } 
};

const getAllMedia = async (req, res) => {
    logger.info('Fetching all media...');
    try {
        const mediaList = await Media.find();
        logger.info(`Fetched ${mediaList.length} media items`);
        res.status(200).json({ success: true, media: mediaList });
    }
    catch (error) {
        logger.error('Error fetching media:', error);
        res.status(500).json({ success: false, message: 'Error fetching media', error: error.message });
    }
};

export { uploadMedia , getAllMedia };