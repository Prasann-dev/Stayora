import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { PgListing } from '../models/PgListing.js';
import { Review } from '../models/Review.js';
import { SavedPlace } from '../models/SavedPlace.js';
import { VisitInquiry } from '../models/VisitInquiry.js';
import {
  buildRatingBreakdown,
  createPgListingFromPayload,
  PUBLIC_VERIFICATION_STATUSES,
  recalculatePgRating,
} from '../utils/pgHelpers.js';

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getReviewSort(sort = 'newest') {
  if (sort === 'highest') return { rating: -1, createdAt: -1 };
  if (sort === 'lowest') return { rating: 1, createdAt: -1 };
  return { createdAt: -1 };
}

export async function listPgs(req, res) {
  const { q = '', area = '', sourceType = '', genderType = '', maxRent = '', sort = 'recent' } = req.query;

  const publishedFilter = { verificationStatus: { $in: PUBLIC_VERIFICATION_STATUSES } };
  const filter = { ...publishedFilter };

  const search = q.trim();
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: regex }, { locality: regex }, { address: regex }];
  }

  if (area && area !== 'All Bengaluru') {
    const areaRegex = new RegExp(escapeRegex(area.trim()), 'i');
    filter.$and = [
      ...(filter.$and || []),
      { $or: [{ locality: areaRegex }, { address: areaRegex }, { name: areaRegex }] },
    ];
  }

  if (sourceType && sourceType !== 'all') {
    filter.sourceType = sourceType;
  }

  if (genderType && genderType !== 'all') {
    filter.genderType = genderType;
  }

  const maxRentNum = Number(maxRent);
  if (maxRent && Number.isFinite(maxRentNum) && maxRentNum > 0) {
    filter.monthlyRent = { $ne: null, $lte: maxRentNum };
  }

  let sortSpec = { sourceType: -1, ratingAverage: -1, createdAt: -1 };
  if (sort === 'rent_asc') sortSpec = { monthlyRent: 1, createdAt: -1 };
  else if (sort === 'rent_desc') sortSpec = { monthlyRent: -1, createdAt: -1 };
  else if (sort === 'rating_desc') sortSpec = { ratingAverage: -1, reviewCount: -1, createdAt: -1 };

  try {
    const [listings, countsAgg] = await Promise.all([
      PgListing.find(filter).sort(sortSpec).limit(150).lean(),
      PgListing.aggregate([
        { $match: publishedFilter },
        { $group: { _id: '$genderType', count: { $sum: 1 } } },
      ]),
    ]);

    const categoryCounts = { Boys: 0, Girls: 0, 'Co-living': 0 };
    for (const row of countsAgg) {
      if (row._id in categoryCounts) {
        categoryCounts[row._id] = row.count;
      }
    }

    return res.json({ count: listings.length, categoryCounts, data: listings });
  } catch (err) {
    console.error('Failed to list PGs:', err);
    return res.status(500).json({ error: 'Unable to load PG listings from MongoDB.' });
  }
}

export async function getPgById(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid PG listing ID.' });
  }

  try {
    const pg = await PgListing.findOne({
      _id: id,
      verificationStatus: { $in: PUBLIC_VERIFICATION_STATUSES },
    }).lean();

    if (!pg) {
      return res.status(404).json({ error: 'PG listing not found or pending admin approval.' });
    }

    const reviews = await Review.find({ pgId: id }).sort({ createdAt: -1 }).lean();
    const ratingBreakdown = buildRatingBreakdown(reviews);
    return res.json({ data: { ...pg, reviews, ratingBreakdown } });
  } catch (err) {
    console.error('Failed to get PG details:', err);
    return res.status(500).json({ error: 'Unable to load PG details.' });
  }
}

export async function createOwnerPg(req, res) {
  try {
    const listing = await createPgListingFromPayload(req.body, {
      sourceType: 'owner_submission',
      sourceName: 'Owner Submission',
      verificationStatus: 'pending_review',
    });

    return res.status(201).json({ data: listing });
  } catch (err) {
    const status =
      err.statusCode ||
      (err.message?.includes('photo') || err.message?.includes('JPEG') ? 400 : 500);
    return res.status(status).json({ error: err.message || 'Unable to submit owner listing.' });
  }
}

export async function listPgReviews(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid PG listing ID.' });
  }

  try {
    const reviews = await Review.find({ pgId: id })
      .sort(getReviewSort(req.query.sort))
      .lean();
    const ratingBreakdown = buildRatingBreakdown(reviews);
    return res.json({ data: reviews, ratingBreakdown });
  } catch (err) {
    console.error('Failed to fetch reviews:', err);
    return res.status(500).json({ error: 'Unable to load reviews.' });
  }
}

export async function createPgReview(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid PG listing ID.' });
  }

  const reviewerName = req.body?.reviewerName?.trim();
  const comment = req.body?.comment?.trim();
  const rating = Number(req.body?.rating);

  if (!reviewerName || !comment || comment.length < 5) {
    return res.status(400).json({
      error: 'Please enter your name and a review comment (at least 5 characters).',
    });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be a whole number between 1 and 5.' });
  }

  try {
    const pgExists = await PgListing.exists({
      _id: id,
      verificationStatus: { $in: PUBLIC_VERIFICATION_STATUSES },
    });
    if (!pgExists) {
      return res.status(404).json({ error: 'PG listing not found.' });
    }

    const review = await Review.create({
      pgId: id,
      reviewerName,
      rating,
      comment,
    });

    const [{ ratingAverage, reviewCount }, allReviews] = await Promise.all([
      recalculatePgRating(id),
      Review.find({ pgId: id }).sort({ createdAt: -1 }).lean(),
    ]);

    return res.status(201).json({
      data: {
        review,
        ratingAverage,
        reviewCount,
        ratingBreakdown: buildRatingBreakdown(allReviews),
      },
    });
  } catch (err) {
    console.error('Failed to submit review:', err);
    return res.status(500).json({ error: 'Unable to save review right now.' });
  }
}

export async function listShortlist(_req, res) {
  try {
    const items = await SavedPlace.find({}, { pgId: 1, _id: 0 })
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ data: items.map((item) => String(item.pgId)) });
  } catch (err) {
    console.error('Failed to list shortlist:', err);
    return res.status(500).json({ error: 'Unable to load saved listings.' });
  }
}

export async function addShortlist(req, res) {
  const pgId = req.body?.pgId?.trim();
  if (!pgId || !mongoose.Types.ObjectId.isValid(pgId)) {
    return res.status(400).json({ error: 'A valid PG listing ID is required.' });
  }

  try {
    await SavedPlace.updateOne(
      { pgId },
      { $setOnInsert: { pgId } },
      { upsert: true }
    );
    return res.status(201).json({ data: { pgId } });
  } catch (err) {
    console.error('Failed to save listing:', err);
    return res.status(500).json({ error: 'Unable to save listing to shortlist.' });
  }
}

export async function removeShortlist(req, res) {
  const pgId = req.params.pgId?.trim();
  if (!pgId || !mongoose.Types.ObjectId.isValid(pgId)) {
    return res.status(400).json({ error: 'A valid PG listing ID is required.' });
  }

  try {
    await SavedPlace.deleteOne({ pgId });
    return res.json({ removed: true, pgId });
  } catch (err) {
    console.error('Failed to remove saved listing:', err);
    return res.status(500).json({ error: 'Unable to remove listing from shortlist.' });
  }
}

export async function createVisitInquiry(req, res) {
  const { pgId, name, phone, preferredDate, notes = '' } = req.body || {};
  const resolvedPgId = (pgId || '').trim();

  if (!resolvedPgId || !mongoose.Types.ObjectId.isValid(resolvedPgId)) {
    return res.status(400).json({ error: 'A valid PG listing ID is required.' });
  }
  if (!name?.trim() || !phone?.trim() || phone.trim().length < 8 || !preferredDate) {
    return res.status(400).json({
      error: 'Please provide your full name, a valid phone number, and a preferred visit date.',
    });
  }

  try {
    const pg = await PgListing.findById(resolvedPgId).select('name').lean();
    if (!pg) {
      return res.status(404).json({ error: 'PG listing not found.' });
    }

    const inquiry = await VisitInquiry.create({
      referenceId: `STY-${crypto.randomInt(100000, 999999)}`,
      pgId: resolvedPgId,
      name: name.trim(),
      phone: phone.trim(),
      preferredDate,
      notes: notes.trim(),
    });

    return res.status(201).json({
      data: {
        referenceId: inquiry.referenceId,
        pgId: String(inquiry.pgId),
        pgName: pg.name,
        name: inquiry.name,
        phone: inquiry.phone,
        preferredDate: inquiry.preferredDate,
        notes: inquiry.notes,
        createdAt: inquiry.createdAt,
      },
    });
  } catch (err) {
    console.error('Failed to create visit inquiry:', err);
    return res.status(500).json({ error: 'Unable to schedule visit right now.' });
  }
}
