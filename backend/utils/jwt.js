import jwt from 'jsonwebtoken';

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === 'your_jwt_secret_key_here') {
    throw new Error('JWT_SECRET is not configured in environment variables');
  }
  return secret;
};

/**
 * Sign a JWT for an authenticated user.
 */
export const generateToken = (payload) => {
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
};

/**
 * Verify a JWT and return its decoded payload.
 */
export const verifyToken = (token) => {
  return jwt.verify(token, getJwtSecret());
};
