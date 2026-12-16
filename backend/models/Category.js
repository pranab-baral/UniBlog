import mongoose from 'mongoose';
import { generateUniqueSlug } from '../utils/slug.js';

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Category name must be at least 2 characters'],
      maxlength: [50, 'Category name cannot exceed 50 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Category slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [250, 'Description cannot exceed 250 characters'],
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator reference is required'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

categorySchema.index({ isActive: 1, name: 1 });

categorySchema.pre('validate', async function () {
  if (this.isNew || !this.slug || this.isModified('slug')) {
    const source = this.slug || this.name;
    if (source) {
      this.slug = await generateUniqueSlug(
        this.constructor,
        source,
        this._id,
        'category'
      );
    }
  }
});

const Category = mongoose.model('Category', categorySchema);

export default Category;
