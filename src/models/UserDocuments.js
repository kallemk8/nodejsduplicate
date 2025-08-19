const mongoose = require('mongoose');

const userDocumentsSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    filename: {
        type: String,
        required: true
    },
    originalName: {
        type: String,
        required: true
    },
    url: {
        type: String,
        required: true
    },
    type: {
        type: String,
        required: true,
        enum: ['avatar', 'resume', 'certificate', 'portfolio', 'document']
    },
    fileSize: {
        type: Number,
        required: true
    },
    mimeType: {
        type: String,
        required: true
    },
    description: {
        type: String,
        maxlength: 500
    },
    isPublic: {
        type: Boolean,
        default: false
    },
    uploadedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Index for better query performance
userDocumentsSchema.index({ userId: 1 });
userDocumentsSchema.index({ type: 1 });
userDocumentsSchema.index({ uploadedAt: -1 });

// Virtual for file size in human readable format
userDocumentsSchema.virtual('fileSizeFormatted').get(function () {
    const bytes = this.fileSize;
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
});

// Method to check if file is image
userDocumentsSchema.methods.isImage = function () {
    return this.mimeType.startsWith('image/');
};

// Method to check if file is document
userDocumentsSchema.methods.isDocument = function () {
    const documentTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain'
    ];
    return documentTypes.includes(this.mimeType);
};

// Static method to get file type category
userDocumentsSchema.statics.getFileCategory = function (mimeType) {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType === 'application/pdf') return 'pdf';
    if (mimeType.includes('word') || mimeType.includes('document')) return 'document';
    if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return 'spreadsheet';
    if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) return 'presentation';
    return 'other';
};

// Pre-save middleware to set file category
userDocumentsSchema.pre('save', function (next) {
    if (this.isNew) {
        this.category = this.constructor.getFileCategory(this.mimeType);
    }
    next();
});

module.exports = mongoose.model('UserDocuments', userDocumentsSchema);
