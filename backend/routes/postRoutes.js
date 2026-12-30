import express from 'express';
import {
  createPost,
  deletePost,
  getPostById,
  listApprovedPosts,
  listMyPosts,
  listPendingPosts,
  moderatePost,
  submitPostForApproval,
  updatePost,
} from '../controllers/postController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', listApprovedPosts);
router.get('/mine', protect, authorizeRoles('contributor', 'subadmin', 'admin'), listMyPosts);
router.get('/pending', protect, authorizeRoles('subadmin', 'admin'), listPendingPosts);
router.get('/:id', getPostById);
router.post('/', protect, authorizeRoles('contributor', 'subadmin', 'admin'), createPost);
router.patch('/:id', protect, authorizeRoles('contributor', 'subadmin', 'admin'), updatePost);
router.patch(
  '/:id/submit',
  protect,
  authorizeRoles('contributor', 'subadmin', 'admin'),
  submitPostForApproval
);
router.patch('/:id/moderate', protect, authorizeRoles('subadmin', 'admin'), moderatePost);
router.delete('/:id', protect, authorizeRoles('contributor', 'subadmin', 'admin'), deletePost);

export default router;
