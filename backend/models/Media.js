import mongoose from 'mongoose';

export const MEDIA_PROVIDERS = ['cloudinary', 's3', 'imagekit', 'external'];

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const mediaSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: [true, 'Media URL is required'],
      trim: true,
      validate: {
        validator: isValidHttpUrl,
        message: 'Media URL must be a valid http or https URL',
      },
    },
    publicId: {
      type: String,
      trim: true,
      default: '',
    },
    provider: {
      type: String,
      enum: {
        values: MEDIA_PROVIDERS,
        message: 'Invalid media provider',
      },
      default: 'external',
    },
    mimeType: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      validate: {
        validator: (value) => !value || /^image\/[a-z0-9.+-]+$/i.test(value),
        message: 'mimeType must be a valid image MIME type',
      },
    },
    sizeBytes: {
      type: Number,
      min: [0, 'File size cannot be negative'],
      default: 0,
    },
    width: {
      type: Number,
      min: [0, 'Image width cannot be negative'],
    },
    height: {
      type: Number,
      min: [0, 'Image height cannot be negative'],
    },
    altText: {
      type: String,
      trim: true,
      maxlength: [200, 'Alt text cannot exceed 200 characters'],
      default: '',
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Uploader reference is required'],
    },
  },
  {
    timestamps: true,
  }
);

mediaSchema.index({ uploadedBy: 1, createdAt: -1 });

const Media = mongoose.model('Media', mediaSchema);

export default Media;
