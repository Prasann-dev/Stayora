import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { Complaint } from '../models/Complaint.js';
import { PgListing } from '../models/PgListing.js';
import { Review } from '../models/Review.js';
import { SavedPlace } from '../models/SavedPlace.js';
import { VisitInquiry } from '../models/VisitInquiry.js';
import { PUBLIC_VERIFICATION_STATUSES } from '../utils/pgHelpers.js';

export async function getStudentDashboard(req, res) {
  const studentId = req.user._id;
  try {
    const [bookings, inquiries, reviews, complaints, shortlistRows] = await Promise.all([
      Booking.find({ studentId })
        .sort({ createdAt: -1 })
        .populate('pgId', 'name locality address monthlyRent contactPhone')
        .lean(),
      VisitInquiry.find({ studentId })
        .sort({ createdAt: -1 })
        .populate('pgId', 'name locality contactPhone')
        .lean(),
      Review.find({ studentId })
        .sort({ createdAt: -1 })
        .populate('pgId', 'name locality')
        .lean(),
      Complaint.find({ studentId })
        .sort({ createdAt: -1 })
        .populate('pgId', 'name locality')
        .lean(),
      SavedPlace.find({ studentId })
        .sort({ createdAt: -1 })
        .populate('pgId', 'name locality monthlyRent genderType verificationStatus')
        .lean(),
    ]);

    return res.json({
      data: {
        bookings,
        inquiries,
        reviews,
        complaints,
        shortlist: shortlistRows.map((row) => row.pgId).filter(Boolean),
      },
    });
  } catch (err) {
    console.error('Student dashboard failed:', err);
    return res.status(500).json({ error: 'Unable to load student dashboard.' });
  }
}

export async function createStudentBooking(req, res) {
  const pgId = req.body?.pgId?.trim();
  const roomType = req.body?.roomType;
  const moveInDate = req.body?.moveInDate?.trim();
  const notes = req.body?.notes?.trim() || '';

  if (!pgId || !mongoose.Types.ObjectId.isValid(pgId)) {
    return res.status(400).json({ error: 'A valid PG listing ID is required.' });
  }
  if (!['Single', 'Double', 'Triple'].includes(roomType)) {
    return res.status(400).json({ error: 'Select Single, Double, or Triple room type.' });
  }
  if (!moveInDate) {
    return res.status(400).json({ error: 'Please select a preferred move-in date.' });
  }

  try {
    const pg = await PgListing.findOne({
      _id: pgId,
      verificationStatus: { $in: PUBLIC_VERIFICATION_STATUSES },
    }).lean();

    if (!pg) {
      return res.status(404).json({ error: 'PG listing is not available for booking.' });
    }

    const existingActive = await Booking.findOne({
      pgId,
      studentId: req.user._id,
      status: { $in: ['pending', 'accepted'] },
    }).lean();

    if (existingActive) {
      return res.status(409).json({
        error: `You already have an active (${existingActive.status}) booking request for this PG.`,
      });
    }

    const booking = await Booking.create({
      referenceId: `BKG-${crypto.randomInt(100000, 999999)}`,
      pgId,
      studentId: req.user._id,
      ownerId: pg.ownerId || null,
      roomType,
      moveInDate,
      monthlyRent: typeof pg.monthlyRent === 'number' ? pg.monthlyRent : null,
      notes,
      status: 'pending',
    });

    return res.status(201).json({ data: booking });
  } catch (err) {
    console.error('Create booking failed:', err);
    return res.status(500).json({ error: 'Unable to submit booking request.' });
  }
}

export async function cancelStudentBooking(req, res) {
  const { bookingId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    return res.status(400).json({ error: 'Invalid booking ID.' });
  }

  try {
    const booking = await Booking.findOne({
      _id: bookingId,
      studentId: req.user._id,
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (booking.status === 'cancelled' || booking.status === 'rejected') {
      return res.status(400).json({ error: `Booking is already ${booking.status}.` });
    }

    const wasAccepted = booking.status === 'accepted';
    booking.status = 'cancelled';
    await booking.save();

    if (wasAccepted) {
      await PgListing.updateOne(
        { _id: booking.pgId },
        { $inc: { availableBeds: 1 } }
      );
    }

    return res.json({ data: booking });
  } catch (err) {
    console.error('Cancel booking failed:', err);
    return res.status(500).json({ error: 'Unable to cancel booking.' });
  }
}

export async function createStudentComplaint(req, res) {
  const pgId = req.body?.pgId?.trim();
  const subject = req.body?.subject?.trim();
  const description = req.body?.description?.trim();

  if (!pgId || !mongoose.Types.ObjectId.isValid(pgId)) {
    return res.status(400).json({ error: 'Please select a valid PG listing.' });
  }
  if (!subject || !description || description.length < 10) {
    return res.status(400).json({
      error: 'Please enter a subject and detailed description (at least 10 characters).',
    });
  }

  try {
    const pgExists = await PgListing.exists({ _id: pgId });
    if (!pgExists) {
      return res.status(404).json({ error: 'PG listing not found.' });
    }

    const complaint = await Complaint.create({
      referenceId: `CMP-${crypto.randomInt(100000, 999999)}`,
      pgId,
      studentId: req.user._id,
      subject,
      description,
      status: 'open',
    });

    return res.status(201).json({ data: complaint });
  } catch (err) {
    console.error('Create complaint failed:', err);
    return res.status(500).json({ error: 'Unable to submit complaint.' });
  }
}
