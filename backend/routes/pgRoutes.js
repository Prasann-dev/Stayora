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

const router = Router();

router.get('/pgs', listPgs);
router.post('/pgs', createOwnerPg);
router.get('/pgs/:id', getPgById);
router.get('/pgs/:id/reviews', listPgReviews);
router.post('/pgs/:id/reviews', createPgReview);

router.get('/shortlist', listShortlist);
router.post('/shortlist', addShortlist);
router.delete('/shortlist/:pgId', removeShortlist);

router.post('/inquiries', createVisitInquiry);

export default router;
