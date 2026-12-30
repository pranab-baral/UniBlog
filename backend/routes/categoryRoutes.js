import express from 'express';
import { createCategory, listCategories } from '../controllers/categoryController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', listCategories);
router.post('/', protect, authorizeRoles('admin', 'subadmin'), createCategory);

export default router;
