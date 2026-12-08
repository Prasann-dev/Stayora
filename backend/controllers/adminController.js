import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { PgListing } from '../models/PgListing.js';
import { Review } from '../models/Review.js';
import { SavedPlace } from '../models/SavedPlace.js';
import { VisitInquiry } from '../models/VisitInquiry.js';
import { signJwt } from '../utils/jwt.js';
import {
  createPgListingFromPayload,
  parseOptionalNumber,
  recalculatePgRating,
} from '../utils/pgHelpers.js';

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

function safeEqual(a, b) {
  return crypto.timingSafeEqual(sha256(a), sha256(b));
}

export function adminLogin(req, res) {
  const adminEmail = process.env.ADMIN_EMAIL?.trim();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword || adminPassword === 'replace_with_admin_password') {
    return res.status(503).json({
      error: 'Admin credentials are not configured on the server.',
    });
  }

  const email = req.body?.email?.trim() || '';
  const password = req.body?.password || '';

  if (!safeEqual(email.toLowerCase(), adminEmail.toLowerCase()) || !safeEqual(password, adminPassword)) {
    return res.status(401).json({ error: 'Invalid admin email or password.' });
  }

  try {
    const token = signJwt({ role: 'admin', email: adminEmail });
    return res.json({ token, admin: { email: adminEmail } });
  } catch (err) {
    return res.status(503).json({ error: err.message });
  }
}

export async function getAdminOverview(_req, res) {
  try {
    const [pgs, reviews, inquiries] = await Promise.all([
      PgListing.find({}).sort({ createdAt: -1 }).lean(),
      Review.find({}).sort({ createdAt: -1 }).populate('pgId', 'name locality').lean(),
      VisitInquiry.find({}).sort({ createdAt: -1 }).populate('pgId', 'name locality').lean(),
    ]);

    const pendingCount = pgs.filter((p) => p.verificationStatus === 'pending_review').length;
    const publishedCount = pgs.filter((p) => p.verificationStatus !== 'pending_review').length;

    return res.json({
      data: {
        stats: {
          totalPgs: pgs.length,
          pendingSubmissions: pendingCount,
          publishedPgs: publishedCount,
          totalReviews: reviews.length,
          totalInquiries: inquiries.length,
        },
        pgs,
        reviews,
        inquiries,
      },
    });
  } catch (err) {
    console.error('Admin overview failed:', err);
    return res.status(500).json({ error: 'Unable to load admin overview.' });
  }
}

export async function adminCreatePg(req, res) {
  try {
    const listing = await createPgListingFromPayload(req.body, {
      sourceType: 'owner_submission',
      sourceName: 'Admin Verified',
      verificationStatus: 'verified',
    });

    return res.status(201).json({ data: listing });
  } catch (err) {
    const status =
      err.statusCode ||
      (err.message?.includes('photo') || err.message?.includes('JPEG') ? 400 : 500);
    return res.status(status).json({ error: err.message || 'Unable to create PG listing.' });
  }
}

export async function adminUpdatePg(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid PG listing ID.' });
  }

  const body = req.body || {};
  const updates = {};

  if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
  if (typeof body.locality === 'string' && body.locality.trim()) updates.locality = body.locality.trim();
  if (typeof body.address === 'string' && body.address.trim()) updates.address = body.address.trim();
  if (typeof body.contactPhone === 'string' && body.contactPhone.trim()) updates.contactPhone = body.contactPhone.trim();
  if (typeof body.contactEmail === 'string' && body.contactEmail.trim()) updates.contactEmail = body.contactEmail.trim();
  if (typeof body.ownerName === 'string' && body.ownerName.trim()) updates.ownerName = body.ownerName.trim();

  if (['Boys', 'Girls', 'Co-living', 'Not specified'].includes(body.genderType)) {
    updates.genderType = body.genderType;
  }
  if (['verified', 'pending_review', 'osm_community'].includes(body.verificationStatus)) {
    updates.verificationStatus = body.verificationStatus;
  }
  if (Array.isArray(body.sharingTypes)) {
    updates.sharingTypes = body.sharingTypes.map((s) => String(s).trim()).filter(Boolean);
  }
  if (Array.isArray(body.amenities)) {
    updates.amenities = body.amenities.map((a) => String(a).trim()).filter(Boolean);
  }

  if ('monthlyRent' in body) {
    const rent = parseOptionalNumber(body.monthlyRent);
    if (Number.isNaN(rent)) return res.status(400).json({ error: 'Invalid monthly rent.' });
    updates.monthlyRent = rent;
  }
  if ('securityDeposit' in body) {
    const dep = parseOptionalNumber(body.securityDeposit);
    if (Number.isNaN(dep)) return res.status(400).json({ error: 'Invalid security deposit.' });
    updates.securityDeposit = dep;
  }

  try {
    const updated = await PgListing.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ error: 'PG listing not found.' });
    }
    return res.json({ data: updated });
  } catch (err) {
    console.error('Admin update PG failed:', err);
    return res.status(500).json({ error: 'Unable to update PG listing.' });
  }
}

export async function adminDeletePg(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid PG listing ID.' });
  }

  try {
    const deleted = await PgListing.findByIdAndDelete(id).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'PG listing not found.' });
    }

    await Promise.all([
      Review.deleteMany({ pgId: id }),
      SavedPlace.deleteMany({ pgId: id }),
      VisitInquiry.deleteMany({ pgId: id }),
    ]);

    return res.json({ deleted: true, id });
  } catch (err) {
    console.error('Admin delete PG failed:', err);
    return res.status(500).json({ error: 'Unable to delete PG listing.' });
  }
}

export async function adminDeleteReview(req, res) {
  const { reviewId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    return res.status(400).json({ error: 'Invalid review ID.' });
  }

  try {
    const deleted = await Review.findByIdAndDelete(reviewId).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'Review not found.' });
    }

    const stats = await recalculatePgRating(deleted.pgId);
    return res.json({ deleted: true, reviewId, ...stats });
  } catch (err) {
    console.error('Admin delete review failed:', err);
    return res.status(500).json({ error: 'Unable to delete review.' });
  }
}

export async function adminUpdateInquiry(req, res) {
  const { inquiryId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(inquiryId)) {
    return res.status(400).json({ error: 'Invalid inquiry ID.' });
  }

  const status = req.body?.status;
  if (!['pending', 'contacted', 'closed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid inquiry status.' });
  }

  try {
    const updated = await VisitInquiry.findByIdAndUpdate(
      inquiryId,
      { $set: { status } },
      { new: true }
    ).lean();
    if (!updated) {
      return res.status(404).json({ error: 'Inquiry not found.' });
    }
    return res.json({ data: updated });
  } catch (err) {
    console.error('Admin update inquiry failed:', err);
    return res.status(500).json({ error: 'Unable to update inquiry.' });
  }
}

export async function adminDeleteInquiry(req, res) {
  const { inquiryId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(inquiryId)) {
    return res.status(400).json({ error: 'Invalid inquiry ID.' });
  }

  try {
    const deleted = await VisitInquiry.findByIdAndDelete(inquiryId).lean();
    if (!deleted) {
      return res.status(404).json({ error: 'Inquiry not found.' });
    }
    return res.json({ deleted: true, inquiryId });
  } catch (err) {
    console.error('Admin delete inquiry failed:', err);
    return res.status(500).json({ error: 'Unable to delete inquiry.' });
  }
}
