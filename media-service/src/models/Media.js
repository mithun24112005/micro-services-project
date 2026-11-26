import mongoose from 'mongoose';

const mediaSchema = new mongoose.Schema({
    public_id: { 
        type: String, 
        required: true 
    },
    resourceType: {
        type: String,
        enum: ['image', 'video', 'raw'],
        default: 'image'
    },
    originalName: { 
        type: String, 
        required: true
    },
    mimeType: { 
        type: String, 
        required: true
    },
    url:{
        type: String,
        required: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, { timestamps: true });

const Media = mongoose.model('Media', mediaSchema);

export default Media;