import { Router } from 'express';
import {
  createStudentComplaint,
  getStudentDashboard,
} from '../controllers/studentController.js';
import { requireStudent } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireStudent);
router.get('/dashboard', getStudentDashboard);
router.post('/complaints', createStudentComplaint);

export default router;
