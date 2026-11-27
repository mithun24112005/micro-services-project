import logger from '../utils/logger.js';
import mongoose from 'mongoose';
import Post from '../models/Post.js';
import {validateCreatePost} from '../utils/validation.js';
import { publishToRabbitMQ } from '../utils/rabbitmq.js';

const invalidatePostListCache = async (redisClient) => { // this function will delete all cached post lists in Redis
    let cursor = '0';
    do {
        const [nextCursor, keys] = await redisClient.scan(
            cursor,
            'MATCH',
            'posts:*:limit:*',
            'COUNT',
            100
        );
        if (keys.length) {
            await redisClient.del(...keys);
        }
        cursor = nextCursor;
    } while (cursor !== '0');
};

const createPost = async (req, res) => {
    logger.info('Received request to create a post');
    try {
        // validate schema for post creation
        const {error} = validateCreatePost(req.body);
        if (error) {
            logger.warn('Validation error: %o', error.details[0].message);
            return res.status(400).json({ success:false, message: error.details[0].message });
        }
        const { content, mediaIds } = req.body;
        const newlyCreatedPost = new Post({
            user: req.user.userId,
            content,
            mediaIds: mediaIds || []
        });
        const savedPost = await newlyCreatedPost.save();
        await publishToRabbitMQ('post.created', { postId: savedPost._id.toString(),userId: savedPost.user, content: savedPost.content, createdAt: savedPost.createdAt, mediaIds: savedPost.mediaIds });
        await invalidatePostListCache(req.redisClient);
        logger.info('Post created successfully');
        res.status(201).json({ success:true, message: 'Post created successfully', post: savedPost });
    }
    catch (error) {
        logger.error('Error creating post: %o', error);
        res.status(500).json({ success:false, message: 'Internal server error' });
    }
};

const getAllPosts = async (req, res) => {
    try {
        const page=parseInt(req.query.page) || 1;
        const limit=parseInt(req.query.limit) || 10;
        const startIndex=(page-1)*limit;
        const cacheKey=`posts:${page}:limit:${limit}`;
        const redisClient = req.redisClient;
        const cachedPosts=await redisClient.get(cacheKey);
        if (cachedPosts) {
            return res.status(200).json({ success:true, posts: JSON.parse(cachedPosts) });
        }
        const posts=await Post.find().sort({ createdAt: -1 }).skip(startIndex).limit(limit);
        const totalPosts=await Post.countDocuments();
        const result={posts, currentPage: page, totalPages: Math.ceil(totalPosts/limit)};
        await redisClient.setex(cacheKey, 300, JSON.stringify(result)); // save to cache for 5 minutes
        res.status(200).json({ success:true, posts: result });
    } catch (error) {
        logger.error('Error getting all posts: %o', error);
        res.status(500).json({ success:false, message: 'Internal server error' });
    }
};

const getPost = async (req, res) => {
    try {
        const { postId } = req.params;
        if (!mongoose.isValidObjectId(postId)) {
            return res.status(400).json({ success: false, message: 'Invalid post ID' });
        }
        const cacheKey = `post:${postId}`;
        const redisClient = req.redisClient;
        const cachedPost = await redisClient.get(cacheKey);
        if (cachedPost) {
            return res.status(200).json({ success: true, post: JSON.parse(cachedPost) });
        }
        const post = await Post.findById(postId);
        if (!post) {
            return res.status(404).json({ success: false, message: 'Post not found' });
        }
        await redisClient.setex(cacheKey, 300, JSON.stringify(post));
        return res.status(200).json({ success: true, post });
    }
    catch (error) {
        logger.error('Error getting post: %o', error);
        res.status(500).json({ success:false, message: 'Internal server error' });
    }
};

const deletePost = async (req, res) => {
    try {
        const { postId } = req.params;
        if (!mongoose.isValidObjectId(postId)) {
            return res.status(400).json({ success: false, message: 'Invalid post ID' });
        }
        const deletedPost = await Post.findOneAndDelete({
            _id: postId,
            user: req.user.userId,
        });
        if (!deletedPost) {
            return res.status(404).json({ success: false, message: 'Post not found' });
        }
        await publishToRabbitMQ('post.deleted', { postId: deletedPost._id, mediaIds: deletedPost.mediaIds });
        const redisClient = req.redisClient;
        await redisClient.del(`post:${postId}`);
        await invalidatePostListCache(redisClient);
        return res.status(200).json({ success: true, message: 'Post deleted successfully' });
    }
    catch (error) {
        logger.error('Error deleting post: %o', error);
        res.status(500).json({ success:false, message: 'Internal server error' });
    }
};

export { createPost, getAllPosts, getPost, deletePost };