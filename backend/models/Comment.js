import mongoose from 'mongoose';
import { attachPostCounterHooks } from '../utils/postCounterSync.js';

const commentSchema = new mongoose.Schema(
  {
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      required: [true, 'Post reference is required'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author reference is required'],
    },
    content: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      minlength: [1, 'Comment cannot be empty'],
      maxlength: [1000, 'Comment cannot exceed 1000 characters'],
    },
    parentComment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Comment',
      default: null,
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

commentSchema.index({ post: 1, createdAt: -1 });
commentSchema.index({ author: 1, createdAt: -1 });
commentSchema.index({ parentComment: 1 });

/**
 * Recalculate and store the active (non-deleted) comments count on the parent Post.
 */
commentSchema.statics.syncPostCommentsCount = async function (postId) {
  const commentsCount = await this.countDocuments({
    post: postId,
    isDeleted: false,
  });
  await mongoose.model('Post').findByIdAndUpdate(postId, { commentsCount });
};

attachPostCounterHooks(commentSchema, 'syncPostCommentsCount', {
  syncOnUpdate: true,
});

const Comment = mongoose.model('Comment', commentSchema);

export default Comment;
