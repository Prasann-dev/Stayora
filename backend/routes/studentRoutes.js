import { Router } from 'express';
import {
  cancelStudentBooking,
  createStudentBooking,
  createStudentComplaint,
  getStudentDashboard,
} from '../controllers/studentController.js';
import { requireStudent } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireStudent);
router.get('/dashboard', getStudentDashboard);
router.post('/bookings', createStudentBooking);
router.patch('/bookings/:bookingId/cancel', cancelStudentBooking);
router.post('/complaints', createStudentComplaint);

export default router;
