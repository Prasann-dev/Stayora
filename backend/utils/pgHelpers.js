import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { PgListing } from '../models/PgListing.js';
import { Review } from '../models/Review.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

export const PUBLIC_VERIFICATION_STATUSES = ['verified', 'osm_community'];

const MAX_PHOTOS_PER_LISTING = 5;
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
const DATA_URL_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const ALLOWED_PHOTO_LICENSES = new Set([
  'owner-granted',
  'CC-BY-4.0',
  'CC0',
  'written-permission',
  'demo-sample',
]);

export function parseOptionalNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : NaN;
}

export async function persistSubmittedPhotos(rawPhotos = [], fallbackAttribution = 'Property owner') {
  if (!Array.isArray(rawPhotos)) return [];
  const savedPhotos = [];

  if (rawPhotos.length > MAX_PHOTOS_PER_LISTING) {
    throw new Error(`You can upload at most ${MAX_PHOTOS_PER_LISTING} photos per listing.`);
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });

  for (const item of rawPhotos) {
    if (!item || item.permissionConfirmed !== true) {
      throw new Error('Every submitted photo requires explicit owner or license permission.');
    }

    const license = ALLOWED_PHOTO_LICENSES.has(item.license) ? item.license : 'owner-granted';
    const attribution = item.attribution?.trim() || fallbackAttribution;

    if (typeof item.dataUrl === 'string' && item.dataUrl.trim()) {
      const match = item.dataUrl.trim().match(DATA_URL_REGEX);
      if (!match) {
        throw new Error('Photos must be JPEG, PNG, or WebP images.');
      }

      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.byteLength === 0 || buffer.byteLength > MAX_PHOTO_BYTES) {
        throw new Error('Each uploaded photo must be smaller than 3 MB.');
      }

      const filename = `${crypto.randomUUID()}.${ext}`;
      await fs.writeFile(path.join(UPLOADS_DIR, filename), buffer);

      savedPhotos.push({
        url: `/uploads/${filename}`,
        license,
        attribution,
        permissionConfirmed: true,
      });
    } else if (typeof item.url === 'string' && (/^https?:\/\//i.test(item.url.trim()) || item.url.trim().startsWith('/uploads/'))) {
      savedPhotos.push({
        url: item.url.trim(),
        license,
        attribution,
        permissionConfirmed: true,
      });
    }
  }

  return savedPhotos;
}

export async function createPgListingFromPayload(body = {}, options = {}) {
  const name = body.name?.trim();
  const locality = body.locality?.trim();
  const address = body.address?.trim();
  const contactPhone = body.contactPhone?.trim();
  const ownerName = body.ownerName?.trim();

  if (!name || !locality || !address || !contactPhone || contactPhone.length < 8 || !ownerName) {
    const err = new Error(
      'Please provide PG name, Bengaluru locality, address, owner name, and a valid contact phone number.'
    );
    err.statusCode = 400;
    throw err;
  }

  if (body.permissionGranted !== true) {
    const err = new Error('You must confirm ownership or written permission to publish this listing.');
    err.statusCode = 400;
    throw err;
  }

  const monthlyRent = parseOptionalNumber(body.monthlyRent);
  const securityDeposit = parseOptionalNumber(body.securityDeposit);
  if (Number.isNaN(monthlyRent) || Number.isNaN(securityDeposit)) {
    const err = new Error('Monthly rent and deposit must be valid positive numbers.');
    err.statusCode = 400;
    throw err;
  }

  let location = { lat: null, lng: null };
  if (
    body.location &&
    body.location.lat !== null &&
    body.location.lng !== null &&
    body.location.lat !== '' &&
    body.location.lng !== ''
  ) {
    const lat = Number(body.location.lat);
    const lng = Number(body.location.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 12.6 || lat > 13.3 || lng < 77.3 || lng > 78.0) {
      const err = new Error('Coordinates must fall within Bengaluru.');
      err.statusCode = 400;
      throw err;
    }
    location = { lat, lng };
  }

  const photos = await persistSubmittedPhotos(body.photos || [], ownerName);

  return PgListing.create({
    name,
    locality,
    address,
    city: 'Bengaluru',
    location,
    monthlyRent,
    securityDeposit,
    sharingTypes: Array.isArray(body.sharingTypes)
      ? body.sharingTypes.map((s) => String(s).trim()).filter(Boolean)
      : [],
    genderType: ['Boys', 'Girls', 'Co-living', 'Not specified'].includes(body.genderType)
      ? body.genderType
      : 'Not specified',
    amenities: Array.isArray(body.amenities)
      ? body.amenities.map((a) => String(a).trim()).filter(Boolean)
      : [],
    contactPhone,
    contactEmail: body.contactEmail?.trim() || 'Not provided',
    website: body.website?.trim() || null,
    ownerName,
    photos,
    sourceType: options.sourceType || 'owner_submission',
    sourceName: options.sourceName || 'Owner Submission',
    sourceUrl: null,
    license: 'owner-granted',
    permissionGranted: true,
    verificationStatus: options.verificationStatus || 'pending_review',
    ratingAverage: null,
    reviewCount: 0,
  });
}

export function buildRatingBreakdown(reviews = []) {
  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const rev of reviews) {
    const key = Math.round(Number(rev.rating));
    if (key >= 1 && key <= 5) {
      breakdown[key] += 1;
    }
  }
  return breakdown;
}

export async function recalculatePgRating(pgId) {
  const objectId = new mongoose.Types.ObjectId(pgId);
  const stats = await Review.aggregate([
    { $match: { pgId: objectId } },
    { $group: { _id: '$pgId', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  const ratingAverage = stats[0] ? Math.round(stats[0].avgRating * 10) / 10 : null;
  const reviewCount = stats[0] ? stats[0].count : 0;

  await PgListing.updateOne(
    { _id: objectId },
    { $set: { ratingAverage, reviewCount } }
  );

  return { ratingAverage, reviewCount };
}
