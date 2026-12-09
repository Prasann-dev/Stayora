import { User } from '../models/User.js';
import { verifyJwt } from '../utils/jwt.js';

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

async function resolveUserFromToken(token) {
  const payload = verifyJwt(token);
  if (!payload?.sub) {
    throw new Error('Invalid token payload.');
  }

  const user = await User.findById(payload.sub)
    .select('name email phone role status')
    .lean();

  if (!user) {
    throw new Error('Account no longer exists.');
  }
  if (user.status === 'suspended') {
    const err = new Error('This account has been suspended by an administrator.');
    err.statusCode = 403;
    throw err;
  }

  return {
    _id: user._id,
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
  };
}

export async function optionalAuth(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) return next();

  try {
    req.user = await resolveUserFromToken(token);
  } catch {
    req.user = null;
  }
  return next();
}

export async function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  try {
    req.user = await resolveUserFromToken(token);
    return next();
  } catch (err) {
    return res.status(err.statusCode || 401).json({
      error: err.message || 'Invalid or expired session.',
    });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }
    return next();
  };
}

export const requireAdmin = [requireAuth, requireRole('admin')];
export const requireOwner = [requireAuth, requireRole('owner')];
export const requireStudent = [requireAuth, requireRole('student')];
