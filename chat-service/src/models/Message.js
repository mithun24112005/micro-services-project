import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
    conversationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Conversation',
        required: true,
        index: false,
    },
    senderId: {
        type: String,
        required: true,
    },
    clientMessageId: {
        type: String,
        required: true,
        maxlength: 128,
    },
    sequence: {
        type: Number,
        required: true,
        min: 1,
    },
    body: {
        type: String,
        required: true,
        maxlength: 4000,
    },
}, { timestamps: true });

messageSchema.index({ conversationId: 1, sequence: 1 }, { unique: true });
messageSchema.index({ conversationId: 1, senderId: 1, clientMessageId: 1 }, { unique: true });
messageSchema.index({ conversationId: 1, sequence: -1 });

const Message = mongoose.model('Message', messageSchema);

export default Message;
