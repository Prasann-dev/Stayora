import { Router } from 'express';
import {
  addShortlist,
  createOwnerPg,
  createPgReview,
  getPgById,
  getPgNeighborhood,
  listPgReviews,
  listPgs,
  listShortlist,
  removeShortlist,
} from '../controllers/pgController.js';
import { optionalAuth, requireOwner } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/pgs', listPgs);
router.post('/pgs', requireOwner, createOwnerPg);
router.get('/pgs/:id', optionalAuth, getPgById);
router.get('/pgs/:id/neighborhood', optionalAuth, getPgNeighborhood);
router.get('/pgs/:id/reviews', listPgReviews);
router.post('/pgs/:id/reviews', optionalAuth, createPgReview);

router.get('/shortlist', optionalAuth, listShortlist);
router.post('/shortlist', optionalAuth, addShortlist);
router.delete('/shortlist/:pgId', optionalAuth, removeShortlist);

export default router;
