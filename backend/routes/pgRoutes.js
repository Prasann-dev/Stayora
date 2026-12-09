import { Router } from 'express';
import {
  addShortlist,
  createOwnerPg,
  createPgReview,
  createVisitInquiry,
  getPgById,
  listPgReviews,
  listPgs,
  listShortlist,
  removeShortlist,
} from '../controllers/pgController.js';
import { optionalAuth, requireOwner } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/pgs', listPgs);
router.post('/pgs', requireOwner, createOwnerPg);
router.get('/pgs/:id', getPgById);
router.get('/pgs/:id/reviews', listPgReviews);
router.post('/pgs/:id/reviews', optionalAuth, createPgReview);

router.get('/shortlist', optionalAuth, listShortlist);
router.post('/shortlist', optionalAuth, addShortlist);
router.delete('/shortlist/:pgId', optionalAuth, removeShortlist);

router.post('/inquiries', optionalAuth, createVisitInquiry);

export default router;
