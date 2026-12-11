import mongoose from 'mongoose';

const photoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    license: {
      type: String,
      enum: [
        'owner-granted',
        'CC-BY-4.0',
        'CC-BY-SA-4.0',
        'CC-BY-SA-3.0',
        'CC-BY-2.0',
        'CC0',
        'written-permission',
        'demo-sample',
      ],
      required: true,
    },
    attribution: { type: String, required: true, trim: true },
    permissionConfirmed: {
      type: Boolean,
      required: true,
      validate: {
        validator: (v) => v === true,
        message: 'Explicit photo reuse permission is required.',
      },
    },
  },
  { _id: false }
);

const pgListingSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    locality: { type: String, default: 'Not provided', trim: true },
    address: { type: String, default: 'Not provided', trim: true },
    city: { type: String, default: 'Bengaluru', trim: true },
    location: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    monthlyRent: { type: Number, default: null, min: 0 },
    securityDeposit: { type: Number, default: null, min: 0 },
    totalBeds: { type: Number, default: 0, min: 0 },
    availableBeds: { type: Number, default: 0, min: 0 },
    sharingTypes: { type: [String], default: [] },
    genderType: {
      type: String,
      enum: ['Boys', 'Girls', 'Co-living', 'Not specified'],
      default: 'Not specified',
      index: true,
    },
    amenities: { type: [String], default: [] },
    contactPhone: { type: String, default: 'Not provided', trim: true },
    contactEmail: { type: String, default: 'Not provided', trim: true },
    website: { type: String, default: null, trim: true },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    ownerName: { type: String, default: 'Not provided', trim: true },
    photos: { type: [photoSchema], default: [] },
    documents: {
      type: [
        {
          title: { type: String, required: true, trim: true },
          url: { type: String, required: true, trim: true },
          verified: { type: Boolean, default: false },
        },
      ],
      default: [],
    },

    // Provenance, open-data/owner licensing, and verification tracking
    sourceType: {
      type: String,
      enum: ['openstreetmap', 'owner_submission', 'licensed_source', 'demo_seed'],
      required: true,
    },
    sourceName: { type: String, required: true, trim: true },
    sourceUrl: { type: String, default: null, trim: true },
    externalId: { type: String, unique: true, sparse: true, trim: true },
    license: {
      type: String,
      enum: ['ODbL-1.0', 'owner-granted', 'written-permission', 'demo-sample'],
      required: true,
    },
    permissionGranted: {
      type: Boolean,
      required: true,
      validate: {
        validator: (v) => v === true,
        message: 'Listing data cannot be stored without explicit permission or open license.',
      },
    },
    verificationStatus: {
      type: String,
      enum: ['osm_community', 'pending_review', 'verified', 'rejected'],
      default: 'pending_review',
    },
    rejectionReason: { type: String, default: '', trim: true },

    // Computed strictly from real Review documents in MongoDB
    ratingAverage: { type: Number, default: null },
    reviewCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

pgListingSchema.index({ name: 'text', locality: 'text', address: 'text' });
pgListingSchema.index({ verificationStatus: 1, city: 1, locality: 1 });
pgListingSchema.index({ verificationStatus: 1, sourceType: -1, ratingAverage: -1, createdAt: -1 });

export const PgListing = mongoose.model('PgListing', pgListingSchema);
