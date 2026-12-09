import { User } from '../models/User.js';
import { signJwt } from '../utils/jwt.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

function sanitizeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    status: user.status,
  };
}

function issueTokenForUser(user) {
  return signJwt({
    sub: String(user._id),
    role: user.role,
    email: user.email,
    name: user.name,
  });
}

/**
 * Ensures the environment-configured admin user exists in MongoDB so all three
 * roles authenticate through the single unified User collection and JWT system.
 */
export async function ensureEnvAdminUser() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword || adminPassword === 'replace_with_admin_password') {
    return null;
  }

  const existing = await User.findOne({ email: adminEmail });
  if (!existing) {
    return User.create({
      name: 'Stayora Admin',
      email: adminEmail,
      phone: '',
      passwordHash: hashPassword(adminPassword),
      role: 'admin',
      status: 'active',
    });
  }

  let dirty = false;
  if (existing.role !== 'admin') {
    existing.role = 'admin';
    dirty = true;
  }
  if (existing.status !== 'active') {
    existing.status = 'active';
    dirty = true;
  }
  if (!verifyPassword(adminPassword, existing.passwordHash)) {
    existing.passwordHash = hashPassword(adminPassword);
    dirty = true;
  }
  if (dirty) await existing.save();
  return existing;
}

export async function registerUser(req, res) {
  const name = req.body?.name?.trim();
  const email = req.body?.email?.trim().toLowerCase();
  const phone = req.body?.phone?.trim() || '';
  const password = req.body?.password || '';
  const role = req.body?.role || 'student';

  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please provide a valid name and email address.' });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  if (!['student', 'owner'].includes(role)) {
    return res.status(403).json({ error: 'Only student or owner accounts can self-register.' });
  }

  try {
    const existing = await User.exists({ email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name,
      email,
      phone,
      passwordHash: hashPassword(password),
      role,
      status: 'active',
    });

    const token = issueTokenForUser(user);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Register failed:', err);
    return res.status(500).json({ error: 'Unable to create account right now.' });
  }
}

export async function loginUser(req, res, expectedRole = null) {
  const email = req.body?.email?.trim().toLowerCase();
  const password = req.body?.password || '';

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  try {
    const user = await User.findOne({ email });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (expectedRole && user.role !== expectedRole) {
      return res.status(403).json({ error: `This sign-in requires a ${expectedRole} account.` });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    }

    const token = issueTokenForUser(user);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('Login failed:', err);
    return res.status(500).json({ error: 'Unable to sign in right now.' });
  }
}

export function getCurrentUser(req, res) {
  return res.json({ user: req.user });
}
