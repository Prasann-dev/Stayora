import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Complaint } from '../models/Complaint.js';
import { PgListing } from '../models/PgListing.js';
import { Review } from '../models/Review.js';
import { SavedPlace } from '../models/SavedPlace.js';

export async function getStudentDashboard(req, res) {
  const studentId = req.user._id;
  try {
    const [reviews, complaints, shortlistRows] = await Promise.all([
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
