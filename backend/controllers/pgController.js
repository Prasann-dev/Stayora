import mongoose from 'mongoose';
import { PgListing } from '../models/PgListing.js';
import { Review } from '../models/Review.js';
import { SavedPlace } from '../models/SavedPlace.js';
import { fetchNeighborhoodInsights } from '../services/neighborhoodService.js';
import {
  buildRatingBreakdown,
  createPgListingFromPayload,
  haversineDistanceKm,
  PUBLIC_VERIFICATION_STATUSES,
  recalculatePgRating,
} from '../utils/pgHelpers.js';

export { haversineDistanceKm };

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const SHARING_PARAM_MAP = {
  single: 'Single',
  double: 'Double',
  two: 'Double',
  triple: 'Triple',
};

function getReviewSort(sort = 'newest') {
  if (sort === 'highest') return { rating: -1, createdAt: -1 };
  if (sort === 'lowest') return { rating: 1, createdAt: -1 };
  return { createdAt: -1 };
}

export async function listPgs(req, res) {
  const {
    q = '',
    city = '',
    area = '',
    sourceType = '',
    genderType = '',
    sharingType = '',
    maxRent = '',
    lat = '',
    lng = '',
    sort = 'recent',
    summary = '',
    includeCounts = '',
  } = req.query;

  const publishedFilter = { verificationStatus: { $in: PUBLIC_VERIFICATION_STATUSES } };
  const filter = { ...publishedFilter };

  const cleanCity = city.trim();
  let cityMatchFilter = null;
  if (cleanCity && cleanCity.toLowerCase() !== 'all cities') {
    const normalizedCityPattern =
      /^bangalore$|^bengaluru$/i.test(cleanCity)
        ? 'bengaluru|bangalore'
        : escapeRegex(cleanCity);
    const cityRegex = new RegExp(normalizedCityPattern, 'i');
    cityMatchFilter = { $or: [{ city: cityRegex }, { address: cityRegex }] };
    filter.$and = [...(filter.$and || []), cityMatchFilter];
  }

  const search = q.trim();
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$and = [
      ...(filter.$and || []),
      { $or: [{ name: regex }, { locality: regex }, { address: regex }, { city: regex }] },
    ];
  }

  if (area && area !== 'All Bengaluru' && area !== 'All Areas') {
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

  const normalizedSharing = SHARING_PARAM_MAP[sharingType.trim().toLowerCase()];
  if (normalizedSharing) {
    filter.sharingTypes = normalizedSharing;
  }

  const maxRentNum = Number(maxRent);
  if (maxRent && Number.isFinite(maxRentNum) && maxRentNum > 0) {
    filter.monthlyRent = { $ne: null, $lte: maxRentNum };
  }

  const userLat = lat !== '' ? Number(lat) : NaN;
  const userLng = lng !== '' ? Number(lng) : NaN;
  const hasLiveCoords =
    Number.isFinite(userLat) &&
    Number.isFinite(userLng) &&
    userLat >= -90 &&
    userLat <= 90 &&
    userLng >= -180 &&
    userLng <= 180;

  let sortSpec = { sourceType: -1, ratingAverage: -1, createdAt: -1 };
  if (sort === 'rent_asc') sortSpec = { monthlyRent: 1, createdAt: -1 };
  else if (sort === 'rent_desc') sortSpec = { monthlyRent: -1, createdAt: -1 };
  else if (sort === 'rating_desc') sortSpec = { ratingAverage: -1, reviewCount: -1, createdAt: -1 };

  try {
    const countsOnly = summary === 'counts';
    const needAreaCounts = countsOnly || includeCounts === '1';
    const categoryScopeFilter = cityMatchFilter
      ? { ...publishedFilter, ...cityMatchFilter }
      : publishedFilter;
    const areaScopeFilter = {
      ...publishedFilter,
      $or: [{ city: /^bengaluru$/i }, { city: /^bangalore$/i }],
    };

    const [rawListings, countsAgg, areaCountsAgg] = await Promise.all([
      countsOnly
        ? Promise.resolve([])
        : PgListing.find(filter)
            .select(
              'name locality address city location monthlyRent securityDeposit sharingTypes genderType amenities contactPhone ownerName photos sourceType sourceName verificationStatus ratingAverage reviewCount createdAt'
            )
            .sort(sortSpec)
            .limit(150)
            .lean(),
      countsOnly || includeCounts === '1'
        ? PgListing.aggregate([
            { $match: categoryScopeFilter },
            { $group: { _id: '$genderType', count: { $sum: 1 } } },
          ])
        : Promise.resolve([]),
      needAreaCounts
        ? PgListing.aggregate([
            { $match: areaScopeFilter },
            { $group: { _id: '$locality', count: { $sum: 1 } } },
          ])
        : Promise.resolve([]),
    ]);

    let listings = rawListings;
    if (hasLiveCoords) {
      listings = rawListings
        .map((pg) => {
          const pgLat = pg.location?.lat;
          const pgLng = pg.location?.lng;
          const distanceKm =
            typeof pgLat === 'number' && typeof pgLng === 'number'
              ? Math.round(haversineDistanceKm(userLat, userLng, pgLat, pgLng) * 10) / 10
              : null;
          return { ...pg, distanceKm };
        })
        .sort((a, b) => {
          if (a.distanceKm === null && b.distanceKm === null) return 0;
          if (a.distanceKm === null) return 1;
          if (b.distanceKm === null) return -1;
          return a.distanceKm - b.distanceKm;
        });
    }

    const categoryCounts = { Boys: 0, Girls: 0, 'Co-living': 0 };
    for (const row of countsAgg) {
      if (row._id in categoryCounts) {
        categoryCounts[row._id] = row.count;
      }
    }

    const areaCounts = {};
    for (const row of areaCountsAgg) {
      if (row._id) {
        areaCounts[row._id] = row.count;
      }
    }

    if (countsOnly) {
      res.set('Cache-Control', 'public, max-age=60');
    }

    return res.json({ count: listings.length, categoryCounts, areaCounts, data: listings });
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
    const filter =
      req.user?.role === 'admin'
        ? { _id: id }
        : { _id: id, verificationStatus: { $in: PUBLIC_VERIFICATION_STATUSES } };

    const [pg, reviews] = await Promise.all([
      PgListing.findOne(filter).lean(),
      Review.find({ pgId: id }).sort({ createdAt: -1 }).lean(),
    ]);

    if (!pg) {
      return res.status(404).json({ error: 'PG listing not found or pending admin approval.' });
    }

    const ratingBreakdown = buildRatingBreakdown(reviews);
    return res.json({ data: { ...pg, reviews, ratingBreakdown } });
  } catch (err) {
    console.error('Failed to get PG details:', err);
    return res.status(500).json({ error: 'Unable to load PG details.' });
  }
}

export async function getPgNeighborhood(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid PG listing ID.' });
  }

  try {
    const filter =
      req.user?.role === 'admin'
        ? { _id: id }
        : { _id: id, verificationStatus: { $in: PUBLIC_VERIFICATION_STATUSES } };

    const pg = await PgListing.findOne(filter).select('name location locality').lean();
    if (!pg) {
      return res.status(404).json({ error: 'PG listing not found or pending admin approval.' });
    }

    const lat = pg.location?.lat;
    const lng = pg.location?.lng;
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return res.json({
        data: {
          available: false,
          reason: 'Coordinates not provided for this PG.',
          categories: {
            bus_stops: [],
            metro_stations: [],
            hospitals: [],
            grocery_stores: [],
            restaurants: [],
            colleges: [],
          },
          totalCount: 0,
        },
      });
    }

    const forceRefresh = req.query.refresh === '1';
    const insights = await fetchNeighborhoodInsights(lat, lng, { forceRefresh });
    if (!forceRefresh && insights.totalCount > 0 && insights.status !== 'temporarily_unavailable') {
      res.set('Cache-Control', 'public, max-age=300');
    }
    return res.json({
      data: {
        available: true,
        pgName: pg.name,
        origin: { lat, lng },
        ...insights,
      },
    });
  } catch (err) {
    console.error('Failed to fetch neighborhood insights:', err);
    return res.json({
      data: {
        available: true,
        status: 'temporarily_unavailable',
        categories: {
          bus_stops: [],
          metro_stations: [],
          hospitals: [],
          grocery_stores: [],
          restaurants: [],
          colleges: [],
        },
        totalCount: 0,
      },
    });
  }
}

export async function createOwnerPg(req, res) {
  try {
    const listing = await createPgListingFromPayload(req.body, {
      ownerId: req.user._id,
      defaultOwnerName: req.user.name,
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

  const reviewerName = (req.body?.reviewerName || req.user?.name || '').trim();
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
      studentId: req.user?.role === 'student' ? req.user._id : null,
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

export async function listShortlist(req, res) {
  const studentId = req.user?.role === 'student' ? req.user._id : null;
  try {
    const items = await SavedPlace.find({ studentId }, { pgId: 1, _id: 0 })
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

  const studentId = req.user?.role === 'student' ? req.user._id : null;
  try {
    await SavedPlace.updateOne(
      { studentId, pgId },
      { $setOnInsert: { studentId, pgId } },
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

  const studentId = req.user?.role === 'student' ? req.user._id : null;
  try {
    await SavedPlace.deleteOne({ studentId, pgId });
    return res.json({ removed: true, pgId });
  } catch (err) {
    console.error('Failed to remove saved listing:', err);
    return res.status(500).json({ error: 'Unable to remove listing from shortlist.' });
  }
}
