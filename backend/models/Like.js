import mongoose from 'mongoose';
import { attachPostCounterHooks } from '../utils/postCounterSync.js';

const likeSchema = new mongoose.Schema(
  {
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      required: [true, 'Post reference is required'],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
  },
  {
    timestamps: true,
  }
);

likeSchema.index({ post: 1, user: 1 }, { unique: true });
likeSchema.index({ user: 1, createdAt: -1 });

/**
 * Recalculate and store the likes count on the parent Post.
 */
likeSchema.statics.syncPostLikesCount = async function (postId) {
  const likesCount = await this.countDocuments({ post: postId });
  await mongoose.model('Post').findByIdAndUpdate(postId, { likesCount });
};

attachPostCounterHooks(likeSchema, 'syncPostLikesCount');

const Like = mongoose.model('Like', likeSchema);

export default Like;
