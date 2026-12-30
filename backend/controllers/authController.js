import User from '../models/User.js';
import { generateToken } from '../utils/jwt.js';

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

const validateRegisterInput = ({ fullName, username, email, password }) => {
  const errors = {};

  const trimmedName = typeof fullName === 'string' ? fullName.trim() : '';
  if (!trimmedName) {
    errors.fullName = 'Full name is required';
  } else if (trimmedName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters';
  } else if (trimmedName.length > 100) {
    errors.fullName = 'Full name cannot exceed 100 characters';
  }

  const normalizedUsername =
    typeof username === 'string' && username.trim() ? username.trim().toLowerCase() : '';
  if (normalizedUsername && !USERNAME_REGEX.test(normalizedUsername)) {
    errors.username =
      'Username must be 3-40 characters and contain only letters, numbers, dots, underscores, or hyphens';
  }

  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail) {
    errors.email = 'Email is required';
  } else if (!EMAIL_REGEX.test(normalizedEmail)) {
    errors.email = 'Please provide a valid email address';
  }

  if (typeof password !== 'string' || !password) {
    errors.password = 'Password is required';
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters';
  }

  return {
    errors,
    trimmedName,
    normalizedUsername,
    normalizedEmail,
  };
};

/**
 * POST /api/auth/register
 * Public registration — always assigns the contributor role.
 */
export const registerUser = async (req, res) => {
  try {
    const { fullName, username, email, password } = req.body ?? {};
    const { errors, trimmedName, normalizedUsername, normalizedEmail } = validateRegisterInput({
      fullName,
      username,
      email,
      password,
    });

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: Object.values(errors)[0],
        errors,
      });
    }

    const existingEmail = await User.findOne({ email: normalizedEmail }).select('_id').lean();
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered',
      });
    }

    if (normalizedUsername) {
      const existingUsername = await User.findOne({ username: normalizedUsername })
        .select('_id')
        .lean();
      if (existingUsername) {
        return res.status(409).json({
          success: false,
          message: 'Username is already taken',
        });
      }
    }

    const user = await User.registerContributor({
      fullName: trimmedName,
      username: normalizedUsername || undefined,
      email: normalizedEmail,
      password,
    });

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      user: {
        _id: user._id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        role: user.role,
      },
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
      const errors = {};
      for (const [field, detail] of Object.entries(error.errors ?? {})) {
        errors[field] = detail.message;
      }
      return res.status(400).json({
        success: false,
        message: Object.values(errors)[0] || 'Invalid registration data',
        errors,
      });
    }

    console.error('Registration error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unexpected server error',
    });
  }
};

/**
 * POST /api/auth/login
 * Authenticate using username or email and password, then issue a JWT.
 */
export const loginUser = async (req, res) => {
  try {
    const { identifier, username, email, password } = req.body ?? {};
    const rawIdentifier = identifier ?? username ?? email ?? '';
    const normalizedIdentifier =
      typeof rawIdentifier === 'string' ? rawIdentifier.trim().toLowerCase() : '';

    const errors = {};
    if (!normalizedIdentifier) {
      errors.identifier = 'Username or email is required';
    }
    if (typeof password !== 'string' || !password) {
      errors.password = 'Password is required';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: Object.values(errors)[0],
        errors,
      });
    }

    const user = await User.findOne({
      $or: [{ username: normalizedIdentifier }, { email: normalizedIdentifier }],
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username/email or password',
      });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username/email or password',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account is inactive. Please contact an administrator.',
      });
    }

    const token = generateToken({
      id: user._id.toString(),
      role: user.role,
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: toSafeUser(user),
    });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unexpected server error',
    });
  }
};

/**
 * GET /api/auth/me
 * Return the currently authenticated user's profile.
 */
export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: toSafeUser(req.user),
  });
};

/**
 * POST /api/auth/change-password
 * Allow an authenticated user (including default Admin) to update their password.
 */
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || !currentPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password is required',
      });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const valid = await user.comparePassword(currentPassword);
    if (!valid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect',
      });
    }

    user.password = newPassword;
    user.mustChangePassword = false;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully',
      user: toSafeUser(user),
    });
  } catch (error) {
    console.error('Change password error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unexpected server error',
    });
  }
};
