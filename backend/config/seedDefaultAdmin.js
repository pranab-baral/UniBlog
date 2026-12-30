import User from '../models/User.js';

/**
 * Ensure a default Admin account exists in MongoDB without creating duplicates.
 * Credentials are configurable via environment variables.
 */
const seedDefaultAdmin = async () => {
  const username = (process.env.DEFAULT_ADMIN_USERNAME || 'admin').trim().toLowerCase();
  const email = (process.env.DEFAULT_ADMIN_EMAIL || 'admin@uniblog.edu').trim().toLowerCase();
  const password = process.env.DEFAULT_ADMIN_PASSWORD || 'admin';
  const fullName = (process.env.DEFAULT_ADMIN_FULL_NAME || 'System Admin').trim();

  const existingAdmin = await User.findOne({
    $or: [{ username }, { email }],
  })
    .select('_id username role mustChangePassword')
    .lean();

  if (existingAdmin) {
    if (existingAdmin.mustChangePassword) {
      console.warn(
        `[SECURITY] Default admin account "${existingAdmin.username}" is still using the initial password. Please change it before production deployment.`
      );
    }
    return { created: false, admin: existingAdmin };
  }

  const admin = await User.create({
    fullName,
    username,
    email,
    password,
    role: 'admin',
    isActive: true,
    mustChangePassword: true,
  });

  console.log(`Default admin account created (username: "${admin.username}").`);
  console.warn(
    '[SECURITY] Change the default admin password before deploying to production.'
  );

  return { created: true, admin };
};

export default seedDefaultAdmin;
