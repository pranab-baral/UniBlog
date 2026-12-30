import mongoose from 'mongoose';
import User, { USER_ROLES } from '../models/User.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-z0-9._-]{3,40}$/;

const toSafeUser = (user) => ({
  _id: user._id,
  fullName: user.fullName,
  username: user.username || '',
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  mustChangePassword: Boolean(user.mustChangePassword),
  bio: user.bio || '',
  gender: user.gender || '',
  batch: user.batch || '',
  enrolledProgram: user.enrolledProgram || '',
  contactNumber: user.contactNumber || '',
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const countActiveAdmins = (excludeUserId = null) => {
  const filter = { role: 'admin', isActive: true };
  if (excludeUserId) {
    filter._id = { $ne: excludeUserId };
  }
  return User.countDocuments(filter);
};

/**
 * GET /api/users
 * Admin only: list users with optional search (username/email/fullName) and role filter.
 */
export const listUsers = async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const roleFilter = typeof req.query.role === 'string' ? req.query.role.trim().toLowerCase() : '';

    const filter = {};
    if (roleFilter && roleFilter !== 'all') {
      if (!USER_ROLES.includes(roleFilter)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid role filter',
        });
      }
      filter.role = roleFilter;
    }

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ username: regex }, { email: regex }, { fullName: regex }];
    }

    const users = await User.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: users.length,
      users: users.map(toSafeUser),
    });
  } catch (error) {
    console.error('List users error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unexpected server error',
    });
  }
};

/**
 * GET /api/users/:id
 * Admin only: get a single user by ObjectId.
 */
export const getUserById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    return res.status(200).json({
      success: true,
      user: toSafeUser(user),
    });
  } catch (error) {
    console.error('Get user error:', error.message);
    return res.status(500).json({ success: false, message: 'Unexpected server error' });
  }
};

/**
 * POST /api/users
 * Admin only: create a new user account with role and password.
 */
export const createUserByAdmin = async (req, res) => {
  try {
    const {
      fullName,
      username,
      email,
      password,
      role = 'contributor',
      isActive = true,
      bio = '',
      gender = '',
      batch = '',
      enrolledProgram = '',
      contactNumber = '',
    } = req.body ?? {};

    const trimmedName = typeof fullName === 'string' ? fullName.trim() : '';
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedUsername =
      typeof username === 'string' && username.trim() ? username.trim().toLowerCase() : '';

    if (trimmedName.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Full name must be at least 2 characters',
      });
    }
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address',
      });
    }
    if (normalizedUsername && !USERNAME_REGEX.test(normalizedUsername)) {
      return res.status(400).json({
        success: false,
        message:
          'Username must be 3-40 characters and contain only letters, numbers, dots, underscores, or hyphens',
      });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters',
      });
    }
    if (!USER_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role selected',
      });
    }

    const existingEmail = await User.findOne({ email: normalizedEmail }).select('_id').lean();
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered',
      });
    }

    const resolvedUsername =
      normalizedUsername || (await User.generateUniqueUsername(normalizedEmail));

    const existingUsername = await User.findOne({ username: resolvedUsername })
      .select('_id')
      .lean();
    if (existingUsername) {
      return res.status(409).json({
        success: false,
        message: 'Username is already taken',
      });
    }

    const user = await User.create({
      fullName: trimmedName,
      username: resolvedUsername,
      email: normalizedEmail,
      password,
      role,
      isActive: Boolean(isActive),
      bio: String(bio || '').trim(),
      gender: String(gender || '').trim(),
      batch: String(batch || '').trim(),
      enrolledProgram: String(enrolledProgram || '').trim(),
      contactNumber: String(contactNumber || '').trim(),
      mustChangePassword: false,
    });

    return res.status(201).json({
      success: true,
      message: 'User created successfully',
      user: toSafeUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      return res.status(409).json({
        success: false,
        message:
          field === 'username' ? 'Username is already taken' : 'Email is already registered',
      });
    }
    if (error?.name === 'ValidationError') {
      const firstError = Object.values(error.errors || {})[0]?.message;
      return res.status(400).json({
        success: false,
        message: firstError || 'Invalid user data',
      });
    }
    console.error('Create user error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unexpected server error',
    });
  }
};

/**
 * PATCH /api/users/:id
 * Admin only: update user profile, username, email, role, status, or reset password.
 */
export const updateUserByAdmin = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    const user = await User.findById(req.params.id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const {
      fullName,
      username,
      email,
      password,
      role,
      isActive,
      bio,
      gender,
      batch,
      enrolledProgram,
      contactNumber,
    } = req.body ?? {};

    // Prevent removing the last active admin via role change or deactivation
    const wouldLoseAdmin =
      user.role === 'admin' &&
      user.isActive &&
      ((role !== undefined && role !== 'admin') || isActive === false);
    if (wouldLoseAdmin) {
      const otherAdmins = await countActiveAdmins(user._id);
      if (otherAdmins === 0) {
        return res.status(400).json({
          success: false,
          message: 'At least one active administrator account must remain in the system.',
        });
      }
    }

    if (fullName !== undefined) {
      const trimmedName = String(fullName).trim();
      if (trimmedName.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Full name must be at least 2 characters',
        });
      }
      user.fullName = trimmedName;
    }

    if (username !== undefined) {
      const normalizedUsername = String(username).trim().toLowerCase();
      if (!USERNAME_REGEX.test(normalizedUsername)) {
        return res.status(400).json({
          success: false,
          message:
            'Username must be 3-40 characters and contain only letters, numbers, dots, underscores, or hyphens',
        });
      }
      const dup = await User.findOne({
        username: normalizedUsername,
        _id: { $ne: user._id },
      })
        .select('_id')
        .lean();
      if (dup) {
        return res.status(409).json({
          success: false,
          message: 'Username is already taken',
        });
      }
      user.username = normalizedUsername;
    }

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();
      if (!EMAIL_REGEX.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid email address',
        });
      }
      const dup = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: user._id },
      })
        .select('_id')
        .lean();
      if (dup) {
        return res.status(409).json({
          success: false,
          message: 'Email is already registered',
        });
      }
      user.email = normalizedEmail;
    }

    if (role !== undefined) {
      if (!USER_ROLES.includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid role selected',
        });
      }
      user.role = role;
    }

    if (isActive !== undefined) {
      user.isActive = Boolean(isActive);
    }

    if (password !== undefined && password !== '') {
      if (typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 8 characters',
        });
      }
      user.password = password;
      user.mustChangePassword = false;
    }

    if (bio !== undefined) user.bio = String(bio).trim();
    if (gender !== undefined) user.gender = String(gender).trim();
    if (batch !== undefined) user.batch = String(batch).trim();
    if (enrolledProgram !== undefined) user.enrolledProgram = String(enrolledProgram).trim();
    if (contactNumber !== undefined) user.contactNumber = String(contactNumber).trim();

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'User updated successfully',
      user: toSafeUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      return res.status(409).json({
        success: false,
        message:
          field === 'username' ? 'Username is already taken' : 'Email is already registered',
      });
    }
    console.error('Update user error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unexpected server error',
    });
  }
};

/**
 * PATCH /api/users/:id/status
 * Admin only: activate or deactivate a user account.
 */
export const updateUserStatus = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }
    const { isActive } = req.body ?? {};
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'isActive boolean value is required',
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (!isActive && user.role === 'admin' && user.isActive) {
      const otherAdmins = await countActiveAdmins(user._id);
      if (otherAdmins === 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot deactivate the last remaining active administrator.',
        });
      }
    }

    user.isActive = isActive;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `User account ${isActive ? 'activated' : 'deactivated'} successfully`,
      user: toSafeUser(user),
    });
  } catch (error) {
    console.error('Update user status error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unexpected server error',
    });
  }
};

/**
 * DELETE /api/users/:id
 * Admin only: delete a user account.
 */
export const deleteUserByAdmin = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (String(user._id) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own active admin account.',
      });
    }

    if (user.role === 'admin' && user.isActive) {
      const otherAdmins = await countActiveAdmins(user._id);
      if (otherAdmins === 0) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete the last remaining active administrator.',
        });
      }
    }

    await User.findByIdAndDelete(user._id);

    return res.status(200).json({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (error) {
    console.error('Delete user error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unexpected server error',
    });
  }
};
