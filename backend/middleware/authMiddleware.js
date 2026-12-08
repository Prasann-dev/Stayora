import { verifyJwt } from '../utils/jwt.js';

export function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }

  try {
    const payload = verifyJwt(match[1].trim());
    if (payload.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    req.admin = payload;
    return next();
  } catch (err) {
    return res.status(401).json({ error: err.message || 'Invalid or expired admin session.' });
  }
}
