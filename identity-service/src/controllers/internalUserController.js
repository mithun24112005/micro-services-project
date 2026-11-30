import mongoose from 'mongoose';
import User from '../models/User.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const publicUser = (user) => ({
    id: user._id.toString(),
    username: user.username,
});

const listUsers = async (req, res, next) => {
    try {
        const excludeUserId = typeof req.query.excludeUserId === 'string' ? req.query.excludeUserId.trim() : '';
        if (excludeUserId && !mongoose.isValidObjectId(excludeUserId)) {
            return res.status(400).json({ success: false, message: 'excludeUserId must be a valid user ID' });
        }

        const filter = excludeUserId ? { _id: { $ne: excludeUserId } } : {};
        const users = await User.find(filter)
            .select('_id username')
            .sort({ username: 1 })
            .limit(100)
            .lean();

        return res.status(200).json({ success: true, users: users.map(publicUser) });
    } catch (error) {
        return next(error);
    }
};

const searchUsers = async (req, res, next) => {
    try {
        const username = typeof req.query.username === 'string' ? req.query.username.trim() : '';
        if (!username || username.length > 50) {
            return res.status(400).json({ success: false, message: 'username must contain 1 to 50 characters' });
        }

        const users = await User.find({
            username: { $regex: escapeRegex(username), $options: 'i' },
        })
            .select('_id username')
            .sort({ username: 1 })
            .limit(20)
            .lean();

        return res.status(200).json({ success: true, users: users.map(publicUser) });
    } catch (error) {
        return next(error);
    }
};

const lookupUsers = async (req, res, next) => {
    try {
        const userIds = req.body?.userIds;
        if (!Array.isArray(userIds) || userIds.length === 0 || userIds.length > 50) {
            return res.status(400).json({ success: false, message: 'userIds must contain 1 to 50 IDs' });
        }

        const normalizedIds = [...new Set(userIds.map((id) => String(id)))];
        if (normalizedIds.some((id) => !mongoose.isValidObjectId(id))) {
            return res.status(400).json({ success: false, message: 'userIds contains an invalid ID' });
        }

        const users = await User.find({ _id: { $in: normalizedIds } })
            .select('_id username')
            .sort({ username: 1 })
            .lean();

        return res.status(200).json({ success: true, users: users.map(publicUser) });
    } catch (error) {
        return next(error);
    }
};

export { listUsers, searchUsers, lookupUsers };
