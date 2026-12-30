import mongoose from 'mongoose';
import { generateUniqueSlug } from '../utils/slug.js';

export const POST_STATUSES = [
  'draft',
  'pending',
  'approved',
  'rejected',
  'changes_requested',
];

const deduplicateObjectIds = (ids) => {
  if (!Array.isArray(ids)) return [];
  const seen = new Set();
  const result = [];
  for (const id of ids) {
    const key = String(id);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(id);
    }
  }
  return result;
};

const postSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Post title is required'],
      trim: true,
      minlength: [3, 'Post title must be at least 3 characters'],
      maxlength: [180, 'Post title cannot exceed 180 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Post slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    excerpt: {
      type: String,
      trim: true,
      maxlength: [350, 'Excerpt cannot exceed 350 characters'],
      default: '',
    },
    content: {
      type: String,
      required: [true, 'Post content is required'],
      trim: true,
      minlength: [10, 'Post content must be at least 10 characters'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Post author is required'],
    },
    categories: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Category',
        },
      ],
      default: [],
      validate: {
        validator: function (value) {
          if (this.status === 'draft') return true;
          return Array.isArray(value) && value.length > 0;
        },
        message: 'At least one category is required before submitting a post',
      },
    },
    coverImage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Media',
      default: null,
    },
    featuredImageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    media: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Media',
        },
      ],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: POST_STATUSES,
        message: 'Status must be draft, pending, approved, rejected, or changes_requested',
      },
      default: 'draft',
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Rejection reason cannot exceed 500 characters'],
      default: '',
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    revision: {
      type: Number,
      default: 1,
      min: [1, 'Revision must be at least 1'],
    },
    likesCount: {
      type: Number,
      default: 0,
      min: [0, 'Likes count cannot be negative'],
    },
    commentsCount: {
      type: Number,
      default: 0,
      min: [0, 'Comments count cannot be negative'],
    },
  },
  {
    timestamps: true,
  }
);

postSchema.index({ status: 1, publishedAt: -1 });
postSchema.index({ author: 1, status: 1, updatedAt: -1 });
postSchema.index({ categories: 1, status: 1, publishedAt: -1 });
postSchema.index({ title: 'text', excerpt: 'text', content: 'text' });

postSchema.pre('validate', async function () {
  this.categories = deduplicateObjectIds(this.categories);
  this.media = deduplicateObjectIds(this.media);

  if (this.isNew || !this.slug || this.isModified('slug')) {
    const source = this.slug || this.title;
    if (source) {
      this.slug = await generateUniqueSlug(
        this.constructor,
        source,
        this._id,
        'post'
      );
    }
  }
});

/**
 * Helper for the controller/service layer when an approved post's content is edited:
 * moves status back to pending, increments revision, and clears previous review info.
 */
postSchema.methods.markEditedForReapproval = function () {
  this.status = 'pending';
  this.revision += 1;
  this.approvedBy = null;
  this.approvedAt = null;
  this.reviewedBy = null;
  this.reviewedAt = null;
  this.rejectionReason = '';
};

const Post = mongoose.model('Post', postSchema);

export default Post;
