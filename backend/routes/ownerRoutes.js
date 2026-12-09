import { Router } from 'express';
import {
  createMyPg,
  deleteMyPg,
  getOwnerOverview,
  respondToBooking,
  respondToInquiry,
  updateMyPg,
} from '../controllers/ownerController.js';
import { requireOwner } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireOwner);
router.get('/overview', getOwnerOverview);
router.post('/pgs', createMyPg);
router.patch('/pgs/:id', updateMyPg);
router.delete('/pgs/:id', deleteMyPg);
router.patch('/bookings/:bookingId', respondToBooking);
router.patch('/inquiries/:inquiryId', respondToInquiry);

export default router;
