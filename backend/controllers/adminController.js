import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { Complaint } from '../models/Complaint.js';
import { PgListing } from '../models/PgListing.js';
import { Review } from '../models/Review.js';
import { SavedPlace } from '../models/SavedPlace.js';
import { User } from '../models/User.js';
import { VisitInquiry } from '../models/VisitInquiry.js';
import { loginUser } from './authController.js';
import {
  buildEditablePgUpdates,
  createPgListingFromPayload,
  deletePgCascade,
  persistSubmittedPhotos,
  PUBLIC_VERIFICATION_STATUSES,
  recalculatePgRating,
} from '../utils/pgHelpers.js';

export function adminLogin(req, res) {
  return loginUser(req, res, 'admin');
}

export async function getAdminOverview(_req, res) {
  try {
    const [pgs, users, bookings, reviews, inquiries, complaints] = await Promise.all([
      PgListing.find({}).sort({ createdAt: -1 }).populate('ownerId', 'name email phone').lean(),
      User.find({ role: { $ne: 'admin' } })
        .select('-passwordHash')
        .sort({ createdAt: -1 })
        .lean(),
      Booking.find({})
        .sort({ createdAt: -1 })
        .populate('pgId', 'name locality')
        .populate('studentId', 'name email phone')
        .populate('ownerId', 'name email')
        .lean(),
      Review.find({}).sort({ createdAt: -1 }).populate('pgId', 'name locality').lean(),
      VisitInquiry.find({}).sort({ createdAt: -1 }).populate('pgId', 'name locality').lean(),
      Complaint.find({})
        .sort({ createdAt: -1 })
        .populate('pgId', 'name locality')
        .populate('studentId', 'name email')
        .lean(),
    ]);

    const students = users.filter((u) => u.role === 'student');
    const owners = users.filter((u) => u.role === 'owner');

    return res.json({
      data: {
        stats: {
          totalPgs: pgs.length,
          pendingSubmissions: pgs.filter((p) => p.verificationStatus === 'pending_review').length,
          publishedPgs: pgs.filter((p) => PUBLIC_VERIFICATION_STATUSES.includes(p.verificationStatus)).length,
          rejectedPgs: pgs.filter((p) => p.verificationStatus === 'rejected').length,
          totalStudents: students.length,
          totalOwners: owners.length,
          totalBookings: bookings.length,
          pendingBookings: bookings.filter((b) => b.status === 'pending').length,
          totalReviews: reviews.length,
          totalInquiries: inquiries.length,
          openComplaints: complaints.filter((c) => c.status !== 'resolved').length,
        },
        pgs,
        users,
        bookings,
        reviews,
        inquiries,
        complaints,
      },
    });
  } catch (err) {
    console.error('Admin overview failed:', err);
    return res.status(500).json({ error: 'Unable to load admin overview.' });
  }
}

export async function adminCreatePg(req, res) {
  try {
    const ownerId =
      req.body?.ownerId && mongoose.Types.ObjectId.isValid(req.body.ownerId)
        ? req.body.ownerId
        : null;

    const listing = await createPgListingFromPayload(req.body, {
      ownerId,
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

  try {
    const updates = buildEditablePgUpdates(req.body || {}, { allowAdminFields: true });
    if (Array.isArray(req.body?.photos)) {
      updates.photos = await persistSubmittedPhotos(
        req.body.photos,
        updates.ownerName || 'Property owner'
      );
    }
    if (updates.verificationStatus === 'verified') {
      updates.rejectionReason = '';
    }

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
    const status =
      err.statusCode ||
      (err.message?.includes('photo') || err.message?.includes('JPEG') ? 400 : 500);
    console.error('Admin update PG failed:', err);
    return res.status(status).json({ error: err.message || 'Unable to update PG listing.' });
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

    await deletePgCascade(id);
    return res.json({ deleted: true, id });
  } catch (err) {
    console.error('Admin delete PG failed:', err);
    return res.status(500).json({ error: 'Unable to delete PG listing.' });
  }
}

export async function adminUpdateUser(req, res) {
  const { userId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }

  const nextStatus = req.body?.status;
  if (!['active', 'suspended'].includes(nextStatus)) {
    return res.status(400).json({ error: 'Status must be active or suspended.' });
  }

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (user.role === 'admin') {
      return res.status(403).json({ error: 'Admin accounts cannot be modified here.' });
    }

    user.status = nextStatus;
    await user.save();

    return res.json({
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
      },
    });
  } catch (err) {
    console.error('Admin update user failed:', err);
    return res.status(500).json({ error: 'Unable to update user.' });
  }
}

export async function adminDeleteUser(req, res) {
  const { userId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(400).json({ error: 'Invalid user ID.' });
  }

  try {
    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (user.role === 'admin') {
      return res.status(403).json({ error: 'Admin accounts cannot be deleted.' });
    }

    await User.findByIdAndDelete(userId);

    if (user.role === 'owner') {
      const ownedPgs = await PgListing.find({ ownerId: userId }).select('_id').lean();
      await Promise.all(
        ownedPgs.map((pg) => Promise.all([PgListing.findByIdAndDelete(pg._id), deletePgCascade(pg._id)]))
      );
    } else {
      await Promise.all([
        Booking.deleteMany({ studentId: userId }),
        SavedPlace.deleteMany({ studentId: userId }),
        Complaint.deleteMany({ studentId: userId }),
      ]);
    }

    return res.json({ deleted: true, userId });
  } catch (err) {
    console.error('Admin delete user failed:', err);
    return res.status(500).json({ error: 'Unable to delete user.' });
  }
}

export async function adminUpdateComplaint(req, res) {
  const { complaintId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(complaintId)) {
    return res.status(400).json({ error: 'Invalid complaint ID.' });
  }

  const updates = {};
  if (['open', 'in_review', 'resolved'].includes(req.body?.status)) {
    updates.status = req.body.status;
  }
  if (typeof req.body?.adminNotes === 'string') {
    updates.adminNotes = req.body.adminNotes.trim();
  }

  try {
    const updated = await Complaint.findByIdAndUpdate(
      complaintId,
      { $set: updates },
      { new: true }
    )
      .populate('pgId', 'name locality')
      .populate('studentId', 'name email')
      .lean();

    if (!updated) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }
    return res.json({ data: updated });
  } catch (err) {
    console.error('Admin update complaint failed:', err);
    return res.status(500).json({ error: 'Unable to update complaint.' });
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
