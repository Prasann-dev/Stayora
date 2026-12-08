import mongoose from 'mongoose';

const savedPlaceSchema = new mongoose.Schema(
  {
    pgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PgListing',
      required: true,
      unique: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const SavedPlace = mongoose.model('SavedPlace', savedPlaceSchema);
