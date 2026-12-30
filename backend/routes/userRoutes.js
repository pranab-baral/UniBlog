import express from 'express';
import {
  createUserByAdmin,
  deleteUserByAdmin,
  getUserById,
  listUsers,
  updateUserByAdmin,
  updateUserStatus,
} from '../controllers/userController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// All user management endpoints require an authenticated Admin.
router.use(protect, authorizeRoles('admin'));

router.get('/', listUsers);
router.post('/', createUserByAdmin);
router.get('/:id', getUserById);
router.patch('/:id', updateUserByAdmin);
router.patch('/:id/status', updateUserStatus);
router.delete('/:id', deleteUserByAdmin);

export default router;
