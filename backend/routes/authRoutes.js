import { Router } from 'express';
import {
  getCurrentUser,
  loginUser,
  registerUser,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', registerUser);
router.post('/login', (req, res) => {
  const expectedRole = ['student', 'owner', 'admin'].includes(req.body?.role)
    ? req.body.role
    : null;
  return loginUser(req, res, expectedRole);
});
router.get('/me', requireAuth, getCurrentUser);

export default router;
