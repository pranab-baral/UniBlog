import User from '../models/User.js';
import { generateToken } from '../utils/jwt.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateRegisterInput = ({ fullName, email, password }) => {
  const errors = {};

  const trimmedName = typeof fullName === 'string' ? fullName.trim() : '';
  if (!trimmedName) {
    errors.fullName = 'Full name is required';
  } else if (trimmedName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters';
  } else if (trimmedName.length > 100) {
    errors.fullName = 'Full name cannot exceed 100 characters';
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
    normalizedEmail,
  };
};

/**
 * POST /api/auth/register
 * Register a new contributor account in MongoDB.
 */
export const registerUser = async (req, res) => {
  try {
    const { fullName, email, password } = req.body ?? {};
    const { errors, trimmedName, normalizedEmail } = validateRegisterInput({
      fullName,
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

    const existingUser = await User.findOne({ email: normalizedEmail }).select('_id').lean();
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered',
      });
    }

    const user = await User.registerContributor({
      fullName: trimmedName,
      email: normalizedEmail,
      password,
    });

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered',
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
 * Authenticate a registered user with email and password and issue a JWT.
 */
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    const errors = {};

    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!normalizedEmail) {
      errors.email = 'Email is required';
    } else if (!EMAIL_REGEX.test(normalizedEmail)) {
      errors.email = 'Please provide a valid email address';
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

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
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
      user: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unexpected server error',
    });
  }
};
