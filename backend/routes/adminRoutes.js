import { Router } from 'express';
import {
  adminCreatePg,
  adminDeleteInquiry,
  adminDeletePg,
  adminDeleteReview,
  adminDeleteUser,
  adminLogin,
  adminUpdateComplaint,
  adminUpdateInquiry,
  adminUpdatePg,
  adminUpdateUser,
  getAdminOverview,
} from '../controllers/adminController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/login', adminLogin);

router.use(requireAdmin);
router.get('/overview', getAdminOverview);
router.post('/pgs', adminCreatePg);
router.patch('/pgs/:id', adminUpdatePg);
router.delete('/pgs/:id', adminDeletePg);
router.patch('/users/:userId', adminUpdateUser);
router.delete('/users/:userId', adminDeleteUser);
router.patch('/complaints/:complaintId', adminUpdateComplaint);
router.delete('/reviews/:reviewId', adminDeleteReview);
router.patch('/inquiries/:inquiryId', adminUpdateInquiry);
router.delete('/inquiries/:inquiryId', adminDeleteInquiry);

export default router;
