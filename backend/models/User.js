import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

export const USER_ROLES = ['contributor', 'subadmin', 'admin'];

const stripPasswordTransform = (_doc, ret) => {
  delete ret.password;
  return ret;
};

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: 'Role must be contributor, subadmin, or admin',
      },
      default: 'contributor',
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [300, 'Bio cannot exceed 300 characters'],
      default: '',
    },
    avatar: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Media',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: stripPasswordTransform },
    toObject: { transform: stripPasswordTransform },
  }
);

userSchema.index({ role: 1, isActive: 1 });

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

/**
 * Compare a plaintext candidate password against the stored bcrypt hash.
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) {
    throw new Error('Password hash is not loaded on this User document');
  }
  return bcrypt.compare(candidatePassword, this.password);
};

/**
 * Safe public registration helper: always enforces the contributor role
 * regardless of any extra properties in input.
 */
userSchema.statics.registerContributor = async function ({
  fullName,
  email,
  password,
  bio = '',
}) {
  return this.create({
    fullName,
    email,
    password,
    bio,
    role: 'contributor',
  });
};

const User = mongoose.model('User', userSchema);

export default User;
