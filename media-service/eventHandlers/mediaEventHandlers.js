import logger from '../src/utils/logger.js';
import Media from '../src/models/Media.js';
import { deleteMediaFromCloudinary } from '../src/utils/cloudinary.js';

const handleMediaDeletedEvent = async (eventData) => {
    const { postId, mediaIds } = eventData;
    try {
        if (!Array.isArray(mediaIds)) {
            throw new Error('post.deleted event must include a mediaIds array');
        }
        const mediaToDelete = await Media.find({ _id: { $in: mediaIds } });
        for (const media of mediaToDelete) {
            await deleteMediaFromCloudinary(media.public_id, media.resourceType || 'image');
            await Media.deleteOne({ _id: media._id });
            logger.info(`Deleted media with ID: ${media._id} and public ID: ${media.public_id}`);
        }
        logger.info(`Successfully handled media.deleted event for post ID: ${postId}`);
    }
    catch (error) {
        logger.error('Error handling media.deleted event: %o', error);
        throw error;
    }
};

export { handleMediaDeletedEvent };