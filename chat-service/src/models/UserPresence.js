import mongoose from 'mongoose';

const userPresenceSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
        unique: true,
    },
    lastSeenAt: {
        type: Date,
        required: true,
    },
}, { timestamps: true });

const UserPresence = mongoose.model('UserPresence', userPresenceSchema);

export default UserPresence;
