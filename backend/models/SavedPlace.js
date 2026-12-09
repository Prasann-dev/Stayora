import mongoose from 'mongoose';

const savedPlaceSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    pgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PgListing',
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

savedPlaceSchema.index({ studentId: 1, pgId: 1 }, { unique: true });

export const SavedPlace = mongoose.model('SavedPlace', savedPlaceSchema);
