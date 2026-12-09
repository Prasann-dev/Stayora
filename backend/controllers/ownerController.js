import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { PgListing } from '../models/PgListing.js';
import { Review } from '../models/Review.js';
import { VisitInquiry } from '../models/VisitInquiry.js';
import {
  buildEditablePgUpdates,
  createPgListingFromPayload,
  deletePgCascade,
  persistSubmittedPhotos,
  PUBLIC_VERIFICATION_STATUSES,
} from '../utils/pgHelpers.js';

export async function getOwnerOverview(req, res) {
  const ownerId = req.user._id;
  try {
    const pgs = await PgListing.find({ ownerId }).sort({ createdAt: -1 }).lean();
    const pgIds = pgs.map((pg) => pg._id);

    const [bookings, inquiries, reviews] = await Promise.all([
      pgIds.length
        ? Booking.find({ pgId: { $in: pgIds } })
            .sort({ createdAt: -1 })
            .populate('pgId', 'name locality monthlyRent totalBeds availableBeds')
            .populate('studentId', 'name email phone')
            .lean()
        : [],
      pgIds.length
        ? VisitInquiry.find({ pgId: { $in: pgIds } })
            .sort({ createdAt: -1 })
            .populate('pgId', 'name locality')
            .lean()
        : [],
      pgIds.length
        ? Review.find({ pgId: { $in: pgIds } })
            .sort({ createdAt: -1 })
            .populate('pgId', 'name locality')
            .lean()
        : [],
    ]);

    const tenants = bookings.filter((b) => b.status === 'accepted');

    const stats = {
      totalPgs: pgs.length,
      publishedPgs: pgs.filter((p) => PUBLIC_VERIFICATION_STATUSES.includes(p.verificationStatus)).length,
      pendingApproval: pgs.filter((p) => p.verificationStatus === 'pending_review').length,
      rejectedPgs: pgs.filter((p) => p.verificationStatus === 'rejected').length,
      totalBeds: pgs.reduce((sum, p) => sum + (p.totalBeds || 0), 0),
      availableBeds: pgs.reduce((sum, p) => sum + (p.availableBeds || 0), 0),
      pendingBookings: bookings.filter((b) => b.status === 'pending').length,
      activeTenants: tenants.length,
      pendingInquiries: inquiries.filter((inq) => inq.status === 'pending').length,
      totalReviews: reviews.length,
    };

    return res.json({
      data: { stats, pgs, bookings, tenants, inquiries, reviews },
    });
  } catch (err) {
    console.error('Owner overview failed:', err);
    return res.status(500).json({ error: 'Unable to load owner dashboard.' });
  }
}

export async function createMyPg(req, res) {
  try {
    const listing = await createPgListingFromPayload(req.body, {
      ownerId: req.user._id,
      defaultOwnerName: req.user.name,
      sourceType: 'owner_submission',
      sourceName: 'Owner Submission',
      verificationStatus: 'pending_review',
    });

    return res.status(201).json({
      data: listing,
      message: 'PG submitted for admin verification.',
    });
  } catch (err) {
    const status =
      err.statusCode ||
      (err.message?.includes('photo') || err.message?.includes('JPEG') ? 400 : 500);
    return res.status(status).json({ error: err.message || 'Unable to submit PG listing.' });
  }
}

export async function updateMyPg(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid PG listing ID.' });
  }

  try {
    const pg = await PgListing.findById(id);
    if (!pg) {
      return res.status(404).json({ error: 'PG listing not found.' });
    }
    if (!pg.ownerId || String(pg.ownerId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can manage only your own PG listings.' });
    }

    const updates = buildEditablePgUpdates(req.body, { allowAdminFields: false });

    if (Array.isArray(req.body?.photos)) {
      updates.photos = await persistSubmittedPhotos(
        req.body.photos,
        updates.ownerName || pg.ownerName
      );
    }

    const nextTotal = updates.totalBeds ?? pg.totalBeds ?? 0;
    const nextAvail = updates.availableBeds ?? pg.availableBeds ?? 0;
    if (nextTotal > 0 && nextAvail > nextTotal) {
      updates.availableBeds = nextTotal;
    }

    if (pg.verificationStatus === 'rejected') {
      updates.verificationStatus = 'pending_review';
      updates.rejectionReason = '';
    }

    const updated = await PgListing.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    return res.json({ data: updated });
  } catch (err) {
    const status =
      err.statusCode ||
      (err.message?.includes('photo') || err.message?.includes('JPEG') ? 400 : 500);
    return res.status(status).json({ error: err.message || 'Unable to update PG listing.' });
  }
}

export async function deleteMyPg(req, res) {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid PG listing ID.' });
  }

  try {
    const pg = await PgListing.findById(id).lean();
    if (!pg) {
      return res.status(404).json({ error: 'PG listing not found.' });
    }
    if (!pg.ownerId || String(pg.ownerId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can delete only your own PG listings.' });
    }

    await Promise.all([PgListing.findByIdAndDelete(id), deletePgCascade(id)]);
    return res.json({ deleted: true, id });
  } catch (err) {
    console.error('Owner delete PG failed:', err);
    return res.status(500).json({ error: 'Unable to delete PG listing.' });
  }
}

export async function respondToBooking(req, res) {
  const { bookingId } = req.params;
  const nextStatus = req.body?.status;
  const ownerNote = req.body?.ownerNote?.trim() || '';

  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    return res.status(400).json({ error: 'Invalid booking ID.' });
  }
  if (!['accepted', 'rejected'].includes(nextStatus)) {
    return res.status(400).json({ error: 'Status must be accepted or rejected.' });
  }

  try {
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ error: 'Booking request not found.' });
    }

    const pg = await PgListing.findById(booking.pgId);
    if (!pg || !pg.ownerId || String(pg.ownerId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can respond only to bookings for your own PGs.' });
    }

    const prevStatus = booking.status;
    if (prevStatus === 'cancelled') {
      return res.status(409).json({ error: 'Student has already cancelled this booking.' });
    }

    if (prevStatus !== 'accepted' && nextStatus === 'accepted') {
      if (pg.totalBeds > 0 && pg.availableBeds <= 0) {
        return res.status(409).json({
          error: 'No available beds left in this PG. Increase available beds before accepting.',
        });
      }
      if (pg.availableBeds > 0) {
        pg.availableBeds = Math.max(0, pg.availableBeds - 1);
        await pg.save();
      }
    } else if (prevStatus === 'accepted' && nextStatus === 'rejected') {
      const maxBeds = pg.totalBeds > 0 ? pg.totalBeds : pg.availableBeds + 1;
      pg.availableBeds = Math.min(maxBeds, (pg.availableBeds || 0) + 1);
      await pg.save();
    }

    booking.status = nextStatus;
    booking.ownerNote = ownerNote;
    await booking.save();

    return res.json({ data: booking });
  } catch (err) {
    console.error('Owner respond to booking failed:', err);
    return res.status(500).json({ error: 'Unable to update booking status.' });
  }
}

export async function respondToInquiry(req, res) {
  const { inquiryId } = req.params;
  const nextStatus = req.body?.status;
  const ownerReply = req.body?.ownerReply?.trim();

  if (!mongoose.Types.ObjectId.isValid(inquiryId)) {
    return res.status(400).json({ error: 'Invalid inquiry ID.' });
  }

  try {
    const inquiry = await VisitInquiry.findById(inquiryId);
    if (!inquiry) {
      return res.status(404).json({ error: 'Enquiry not found.' });
    }

    const pg = await PgListing.findById(inquiry.pgId).lean();
    if (!pg || !pg.ownerId || String(pg.ownerId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You can respond only to enquiries for your own PGs.' });
    }

    if (['pending', 'contacted', 'closed'].includes(nextStatus)) {
      inquiry.status = nextStatus;
    } else if (ownerReply) {
      inquiry.status = 'contacted';
    }

    if (typeof ownerReply === 'string') {
      inquiry.ownerReply = ownerReply;
    }

    await inquiry.save();
    return res.json({ data: inquiry });
  } catch (err) {
    console.error('Owner respond to inquiry failed:', err);
    return res.status(500).json({ error: 'Unable to update enquiry.' });
  }
}
