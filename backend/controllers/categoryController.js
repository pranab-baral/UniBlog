import Category from '../models/Category.js';

/**
 * GET /api/categories
 * Public: list active categories.
 */
export const listCategories = async (_req, res) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 });
    return res.status(200).json({
      success: true,
      count: categories.length,
      categories,
    });
  } catch (error) {
    console.error('List categories error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};

/**
 * POST /api/categories
 * Admin or Sub-admin: create a new category.
 */
export const createCategory = async (req, res) => {
  try {
    const { name, description = '' } = req.body ?? {};
    const trimmedName = typeof name === 'string' ? name.trim() : '';
    if (trimmedName.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Category name must be at least 2 characters',
      });
    }

    const category = await Category.create({
      name: trimmedName,
      description: String(description || '').trim(),
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: 'Category created successfully',
      category,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Category already exists',
      });
    }
    if (error?.name === 'ValidationError') {
      const firstError = Object.values(error.errors || {})[0]?.message;
      return res.status(400).json({
        success: false,
        message: firstError || 'Invalid category data',
      });
    }
    console.error('Create category error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};
