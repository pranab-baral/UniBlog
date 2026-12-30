import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

export const USER_ROLES = ['visitor', 'contributor', 'subadmin', 'admin'];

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
    username: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [40, 'Username cannot exceed 40 characters'],
      match: [
        /^[a-z0-9._-]+$/,
        'Username may only contain letters, numbers, dots, underscores, and hyphens',
      ],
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
      // Standard registration and user creation enforce >= 8 chars at the controller level.
      // Schema permits >= 4 so the configurable initial default admin password can be hashed on seed.
      minlength: [4, 'Password must be at least 4 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: 'Role must be visitor, contributor, subadmin, or admin',
      },
      default: 'contributor',
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [300, 'Bio cannot exceed 300 characters'],
      default: '',
    },
    gender: {
      type: String,
      trim: true,
      default: '',
    },
    batch: {
      type: String,
      trim: true,
      default: '',
    },
    enrolledProgram: {
      type: String,
      trim: true,
      default: '',
    },
    contactNumber: {
      type: String,
      trim: true,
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
    mustChangePassword: {
      type: Boolean,
      default: false,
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
 * Build a safe, unique username derived from an email address or name.
 */
userSchema.statics.generateUniqueUsername = async function (source) {
  const base = String(source || 'user')
    .split('@')[0]
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '')
    .slice(0, 30);
  const normalizedBase = base.length >= 3 ? base : `${base}user`.slice(0, 30);

  const existing = await this.findOne({ username: normalizedBase }).select('_id').lean();
  if (!existing) return normalizedBase;

  let suffix = 2;
  while (await this.exists({ username: `${normalizedBase}${suffix}` })) {
    suffix += 1;
  }
  return `${normalizedBase}${suffix}`;
};

/**
 * Safe public registration helper: always enforces the contributor role
 * regardless of any extra properties in input.
 */
userSchema.statics.registerContributor = async function ({
  fullName,
  username,
  email,
  password,
  bio = '',
}) {
  const resolvedUsername =
    username && String(username).trim()
      ? String(username).trim().toLowerCase()
      : await this.generateUniqueUsername(email || fullName);

  return this.create({
    fullName,
    username: resolvedUsername,
    email,
    password,
    bio,
    role: 'contributor',
    isActive: true,
    mustChangePassword: false,
  });
};

const User = mongoose.model('User', userSchema);

export default User;
