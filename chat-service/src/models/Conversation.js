import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema({
    participants: {
        type: [String],
        required: true,
        validate: {
            validator: (value) => value.length === 2 && new Set(value).size === 2,
            message: 'A conversation must have exactly two distinct participants',
        },
    },
    directKey: {
        type: String,
        required: true,
    },
    nextSequence: {
        type: Number,
        default: 0,
        min: 0,
    },
    lastMessageAt: {
        type: Date,
    },
    lastMessageSequence: {
        type: Number,
        min: 1,
    },
}, { timestamps: true });

conversationSchema.index(
    { directKey: 1 },
    { unique: true, partialFilterExpression: { directKey: { $type: 'string' } } },
);
conversationSchema.index({ participants: 1, updatedAt: -1 });
conversationSchema.index({ lastMessageAt: -1 });

const Conversation = mongoose.model('Conversation', conversationSchema);

export default Conversation;
