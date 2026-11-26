import cloudinary from 'cloudinary';
import logger from './logger.js';

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

const uploadMediaToCloudinary = async (file) => {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream((result) => {
            if (result?.error) {
                logger.error('Error uploading media to Cloudinary:', result.error);
                reject(result.error);
            } else if (!result) {
                reject(new Error('Cloudinary returned no upload result'));
            } else {
                logger.info(`Media uploaded to Cloudinary: ${result.public_id}`);
                resolve(result);
            }
        }, { resource_type: 'auto' });
        uploadStream.end(file.buffer);
    });
};

const deleteMediaFromCloudinary = async (publicId, resourceType = 'image') => {
    try{
        const result = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
        if (result.result !== 'ok' && result.result !== 'not found') {
            throw new Error(`Cloudinary did not delete media ${publicId}: ${result.result}`);
        }
        logger.info(`Media deleted from Cloudinary: ${publicId} (${result.result})`);
        return result;
    }
    catch (error) {
        logger.error('Error deleting media from Cloudinary:', error);
        throw error;
    }
};

export  {uploadMediaToCloudinary, deleteMediaFromCloudinary};