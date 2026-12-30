import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Post from '../models/Post.js';
import User from '../models/User.js';
import { verifyToken } from '../utils/jwt.js';

const populatePostQuery = (query) =>
  query
    .populate('author', 'fullName username email role')
    .populate('categories', 'name slug')
    .populate('reviewedBy', 'fullName username role')
    .populate('approvedBy', 'fullName username role');

/**
 * GET /api/posts
 * Public: strictly return only approved posts, supporting ?search= and ?category=.
 */
export const listApprovedPosts = async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const categoryParam = typeof req.query.category === 'string' ? req.query.category.trim() : '';

    const filter = { status: 'approved' };

    if (categoryParam && categoryParam !== 'all') {
      if (mongoose.isValidObjectId(categoryParam)) {
        filter.categories = categoryParam;
      } else {
        const cat = await Category.findOne({ slug: categoryParam.toLowerCase() })
          .select('_id')
          .lean();
        if (!cat) {
          return res.status(200).json({ success: true, count: 0, posts: [] });
        }
        filter.categories = cat._id;
      }
    }

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ title: regex }, { excerpt: regex }, { content: regex }];
    }

    const posts = await populatePostQuery(
      Post.find(filter).sort({ publishedAt: -1, createdAt: -1 })
    );

    return res.status(200).json({ success: true, count: posts.length, posts });
  } catch (error) {
    console.error('List approved posts error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};

/**
 * GET /api/posts/mine
 * Authenticated contributor/subadmin/admin: list own posts across all statuses.
 */
export const listMyPosts = async (req, res) => {
  try {
    const statusFilter =
      typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    const filter = { author: req.user._id };
    if (
      statusFilter &&
      statusFilter !== 'all' &&
      ['draft', 'pending', 'approved', 'rejected', 'changes_requested'].includes(statusFilter)
    ) {
      filter.status = statusFilter;
    }

    const posts = await populatePostQuery(Post.find(filter).sort({ updatedAt: -1 }));
    return res.status(200).json({ success: true, count: posts.length, posts });
  } catch (error) {
    console.error('List my posts error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};

/**
 * GET /api/posts/pending
 * Sub-admin or Admin: list pending posts for the Post Approvals dashboard.
 * Optional ?status=all returns all posts regardless of status.
 */
export const listPendingPosts = async (req, res) => {
  try {
    const statusParam =
      typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : 'pending';
    const filter = statusParam === 'all' ? {} : { status: statusParam || 'pending' };

    const posts = await populatePostQuery(Post.find(filter).sort({ updatedAt: -1 }));
    return res.status(200).json({ success: true, count: posts.length, posts });
  } catch (error) {
    console.error('List pending posts error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};

/**
 * GET /api/posts/:id
 * Public if approved; owner, Sub-admin, or Admin only for unpublished posts.
 */
export const getPostById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID' });
    }

    const post = await populatePostQuery(Post.findById(req.params.id));
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (post.status === 'approved') {
      return res.status(200).json({ success: true, post });
    }

    // Attempt optional auth check for unpublished preview
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(403).json({
        success: false,
        message: 'This post is not publicly available.',
      });
    }

    let viewer = null;
    try {
      const decoded = verifyToken(authHeader.slice(7).trim());
      if (decoded?.id) {
        viewer = await User.findById(decoded.id).select('_id role isActive').lean();
      }
    } catch {
      viewer = null;
    }

    if (!viewer || !viewer.isActive) {
      return res.status(403).json({
        success: false,
        message: 'This post is not publicly available.',
      });
    }

    const isOwner = String(post.author?._id || post.author) === String(viewer._id);
    const isModerator = viewer.role === 'admin' || viewer.role === 'subadmin';
    if (!isOwner && !isModerator) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this post.',
      });
    }

    return res.status(200).json({ success: true, post });
  } catch (error) {
    console.error('Get post error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};

/**
 * POST /api/posts
 * Contributor/Sub-admin/Admin: create a draft or submit a post for approval (status: pending).
 * Contributors cannot bypass approval by passing status: 'approved'.
 */
export const createPost = async (req, res) => {
  try {
    const {
      title,
      excerpt = '',
      content,
      categories = [],
      featuredImageUrl = '',
      status = 'draft',
    } = req.body ?? {};

    const isModerator = req.user.role === 'admin' || req.user.role === 'subadmin';
    if (!isModerator && status !== 'draft' && status !== 'pending') {
      return res.status(403).json({
        success: false,
        message: 'Contributors can only save drafts or submit posts for approval.',
      });
    }

    const allowedStatuses = isModerator ? ['draft', 'pending', 'approved'] : ['draft', 'pending'];
    const resolvedStatus = allowedStatuses.includes(status) ? status : 'draft';

    const now = new Date();
    const postData = {
      title,
      excerpt,
      content,
      categories,
      featuredImageUrl: String(featuredImageUrl || '').trim(),
      author: req.user._id,
      status: resolvedStatus,
    };

    if (resolvedStatus === 'approved' && isModerator) {
      postData.approvedBy = req.user._id;
      postData.approvedAt = now;
      postData.reviewedBy = req.user._id;
      postData.reviewedAt = now;
      postData.publishedAt = now;
    }

    const created = await Post.create(postData);
    const post = await populatePostQuery(Post.findById(created._id));

    return res.status(201).json({
      success: true,
      message:
        resolvedStatus === 'pending'
          ? 'Your post has been submitted and is awaiting approval.'
          : 'Post saved as draft.',
      post,
    });
  } catch (error) {
    if (error?.name === 'ValidationError') {
      const firstError = Object.values(error.errors || {})[0]?.message;
      return res.status(400).json({ success: false, message: firstError || 'Invalid post data' });
    }
    console.error('Create post error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};

/**
 * PATCH /api/posts/:id
 * Author or Admin/Sub-admin: edit post content.
 * Contributors cannot approve/reject posts directly.
 */
export const updatePost = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID' });
    }
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const isOwner = String(post.author) === String(req.user._id);
    const isModerator = req.user.role === 'admin' || req.user.role === 'subadmin';
    if (!isOwner && !isModerator) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own posts.',
      });
    }

    const { title, excerpt, content, categories, featuredImageUrl, status } = req.body ?? {};

    if (!isModerator && status !== undefined && !['draft', 'pending'].includes(status)) {
      return res.status(403).json({
        success: false,
        message: 'Only Admins or Sub-admins can approve, reject, or request changes on posts.',
      });
    }

    let contentChanged = false;
    if (title !== undefined && title !== post.title) {
      post.title = title;
      contentChanged = true;
    }
    if (excerpt !== undefined && excerpt !== post.excerpt) {
      post.excerpt = excerpt;
      contentChanged = true;
    }
    if (content !== undefined && content !== post.content) {
      post.content = content;
      contentChanged = true;
    }
    if (featuredImageUrl !== undefined && String(featuredImageUrl).trim() !== post.featuredImageUrl) {
      post.featuredImageUrl = String(featuredImageUrl || '').trim();
      contentChanged = true;
    }
    if (Array.isArray(categories)) {
      post.categories = categories;
      contentChanged = true;
    }

    if (post.status === 'approved' && contentChanged && !isModerator) {
      post.markEditedForReapproval();
    } else if (
      status === 'pending' &&
      isOwner &&
      ['draft', 'rejected', 'changes_requested'].includes(post.status)
    ) {
      post.status = 'pending';
      post.rejectionReason = '';
      post.reviewedBy = null;
      post.reviewedAt = null;
    } else if (
      status === 'draft' &&
      isOwner &&
      ['draft', 'rejected', 'changes_requested'].includes(post.status)
    ) {
      post.status = 'draft';
    }

    await post.save();
    const populated = await populatePostQuery(Post.findById(post._id));
    return res.status(200).json({
      success: true,
      message:
        populated.status === 'pending'
          ? 'Post submitted and awaiting approval.'
          : 'Post updated successfully.',
      post: populated,
    });
  } catch (error) {
    if (error?.name === 'ValidationError') {
      const firstError = Object.values(error.errors || {})[0]?.message;
      return res.status(400).json({ success: false, message: firstError || 'Invalid post data' });
    }
    console.error('Update post error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};

/**
 * PATCH /api/posts/:id/submit
 * Owner (or Admin): explicitly submit or resubmit a draft/rejected/changes_requested post.
 */
export const submitPostForApproval = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID' });
    }
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const isOwner = String(post.author) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You can only submit your own posts for approval.',
      });
    }

    if (!['draft', 'rejected', 'changes_requested'].includes(post.status)) {
      return res.status(400).json({
        success: false,
        message: `Post with status "${post.status}" cannot be submitted for approval.`,
      });
    }

    post.status = 'pending';
    post.rejectionReason = '';
    post.reviewedBy = null;
    post.reviewedAt = null;
    await post.save();

    const populated = await populatePostQuery(Post.findById(post._id));
    return res.status(200).json({
      success: true,
      message: 'Your post has been submitted and is awaiting approval.',
      post: populated,
    });
  } catch (error) {
    if (error?.name === 'ValidationError') {
      const firstError = Object.values(error.errors || {})[0]?.message;
      return res.status(400).json({ success: false, message: firstError || 'Invalid post data' });
    }
    console.error('Submit post error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};

/**
 * PATCH /api/posts/:id/moderate
 * Sub-admin or Admin only: approve, reject (reason required), or request changes (feedback required).
 */
export const moderatePost = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID' });
    }

    const { status, action, rejectionReason = '', feedback = '' } = req.body ?? {};
    let resolvedStatus = status;
    if (!resolvedStatus && action) {
      if (action === 'approve') resolvedStatus = 'approved';
      else if (action === 'reject') resolvedStatus = 'rejected';
      else if (action === 'request_changes') resolvedStatus = 'changes_requested';
    }

    if (!['approved', 'rejected', 'changes_requested'].includes(resolvedStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Moderation action must be approve, reject, or request_changes',
      });
    }

    const reasonText = String(rejectionReason || feedback || '').trim();
    if ((resolvedStatus === 'rejected' || resolvedStatus === 'changes_requested') && !reasonText) {
      return res.status(400).json({
        success: false,
        message:
          resolvedStatus === 'rejected'
            ? 'A rejection reason is required.'
            : 'Feedback is required when requesting changes.',
      });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const now = new Date();
    post.status = resolvedStatus;
    post.reviewedBy = req.user._id;
    post.reviewedAt = now;

    if (resolvedStatus === 'approved') {
      post.approvedBy = req.user._id;
      post.approvedAt = now;
      post.publishedAt = post.publishedAt || now;
      post.rejectionReason = '';
    } else {
      post.approvedBy = null;
      post.approvedAt = null;
      post.rejectionReason = reasonText;
    }

    await post.save();
    const populated = await populatePostQuery(Post.findById(post._id));
    const messageMap = {
      approved: 'Post approved and published.',
      rejected: 'Post rejected with feedback.',
      changes_requested: 'Changes requested and returned to contributor.',
    };

    return res.status(200).json({
      success: true,
      message: messageMap[resolvedStatus],
      post: populated,
    });
  } catch (error) {
    if (error?.name === 'ValidationError') {
      const firstError = Object.values(error.errors || {})[0]?.message;
      return res.status(400).json({ success: false, message: firstError || 'Invalid post data' });
    }
    console.error('Moderate post error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};

/**
 * DELETE /api/posts/:id
 * Author (own post) or Admin: delete post.
 */
export const deletePost = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID' });
    }
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const isOwner = String(post.author) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this post.',
      });
    }

    await Post.findByIdAndDelete(post._id);
    return res.status(200).json({ success: true, message: 'Post deleted successfully' });
  } catch (error) {
    console.error('Delete post error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};
