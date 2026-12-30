import express from 'express';
import {
  changePassword,
  getMe,
  loginUser,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public self-registration is disabled; only administrators can create accounts via /api/users.
router.post('/register', (_req, res) => {
  return res.status(403).json({
    success: false,
    message: 'Public registration is disabled. Please contact an administrator.',
  });
});

router.post('/login', loginUser);
router.get('/me', protect, getMe);
router.post('/change-password', protect, changePassword);

export default router;
