import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { PgListing } from '../models/PgListing.js';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');
const FRONTEND_ASSETS_DIR = path.resolve(__dirname, '../../frontend/src/assets');
const UPLOADED_IMAGE_PATH =
  'C:/Users/vnpra/.gemini/antigravity/brain/48a6d575-9e4f-41e7-b9f1-2e93c87874fa/.user_uploaded/media_1796569371114_9fd51f7d.jpg';

function demoPhoto(url, attribution = 'Stayora sample asset') {
  return {
    url,
    license: 'demo-sample',
    attribution,
    permissionConfirmed: true,
  };
}

const DUMMY_PGS = [
  {
    externalId: 'demo:zolo-tejas-marathahalli',
    name: 'Zolo Tejas PG / Paying Guest',
    locality: 'Marathahalli',
    address: 'Near Multispeciality Medivision Hospitals, Outer Ring Road, Marathahalli, Bengaluru 560037',
    location: { lat: 12.9569, lng: 77.7011 },
    monthlyRent: 6708,
    securityDeposit: 12000,
    sharingTypes: ['Single', 'Double', 'Triple'],
    genderType: 'Co-living',
    amenities: ['Wi-Fi', 'Air conditioning', 'Meals included', 'Housekeeping', 'Power backup'],
    contactPhone: '+91 80456 81201',
    contactEmail: 'tejas-demo@stayora.local',
    ownerName: 'Demo Host (Marathahalli)',
    photos: [
      demoPhoto('/uploads/pg-uploaded-tejas.jpg', 'User uploaded reference'),
      demoPhoto('/uploads/room-lounge.jpg'),
      demoPhoto('/uploads/room-twin.jpg'),
    ],
  },
  {
    externalId: 'demo:arbor-house-indiranagar',
    name: 'Arbor House Indiranagar',
    locality: 'Indiranagar',
    address: '12th Main, 100 Feet Road, Indiranagar, Bengaluru 560038',
    location: { lat: 12.9719, lng: 77.6412 },
    monthlyRent: 14500,
    securityDeposit: 25000,
    sharingTypes: ['Single', 'Double'],
    genderType: 'Girls',
    amenities: ['Wi-Fi', 'Meals included', 'Housekeeping', 'Washing machine', 'Power backup'],
    contactPhone: '+91 80456 81202',
    contactEmail: 'arbor-demo@stayora.local',
    ownerName: 'Demo Host (Indiranagar)',
    photos: [
      demoPhoto('/uploads/room-studio.jpg'),
      demoPhoto('/uploads/room-lounge.jpg'),
      demoPhoto('/uploads/room-balcony.jpg'),
    ],
  },
  {
    externalId: 'demo:courtyard-koramangala',
    name: 'Courtyard Residence 4th Block',
    locality: 'Koramangala',
    address: '80 Feet Road, 4th Block, Koramangala, Bengaluru 560034',
    location: { lat: 12.9352, lng: 77.6245 },
    monthlyRent: 12500,
    securityDeposit: 20000,
    sharingTypes: ['Single', 'Double', 'Triple'],
    genderType: 'Boys',
    amenities: ['Wi-Fi', 'Meals included', 'Washing machine', 'CCTV / Security'],
    contactPhone: '+91 80456 81203',
    contactEmail: 'courtyard-demo@stayora.local',
    ownerName: 'Demo Host (Koramangala)',
    photos: [
      demoPhoto('/uploads/room-twin.jpg'),
      demoPhoto('/uploads/room-studio.jpg'),
      demoPhoto('/uploads/room-lounge.jpg'),
    ],
  },
  {
    externalId: 'demo:sandalwood-hsr',
    name: 'Sandalwood Ladies PG',
    locality: 'HSR Layout',
    address: '27th Main Road, Sector 1, HSR Layout, Bengaluru 560102',
    location: { lat: 12.9121, lng: 77.6446 },
    monthlyRent: 9500,
    securityDeposit: 15000,
    sharingTypes: ['Double', 'Triple'],
    genderType: 'Girls',
    amenities: ['Wi-Fi', 'Meals included', 'Housekeeping', 'Power backup', 'CCTV / Security'],
    contactPhone: '+91 80456 81204',
    contactEmail: 'sandalwood-demo@stayora.local',
    ownerName: 'Demo Host (HSR Layout)',
    photos: [
      demoPhoto('/uploads/room-balcony.jpg'),
      demoPhoto('/uploads/room-twin.jpg'),
      demoPhoto('/uploads/room-studio.jpg'),
    ],
  },
  {
    externalId: 'demo:banyan-grove-btm',
    name: 'Banyan Grove Co-Living',
    locality: 'BTM Layout',
    address: '16th Main Road, BTM 2nd Stage, Bengaluru 560076',
    location: { lat: 12.9166, lng: 77.6101 },
    monthlyRent: 8800,
    securityDeposit: 15000,
    sharingTypes: ['Single', 'Double', 'Triple'],
    genderType: 'Co-living',
    amenities: ['Wi-Fi', 'Housekeeping', 'Washing machine', 'Power backup'],
    contactPhone: '+91 80456 81205',
    contactEmail: 'banyan-demo@stayora.local',
    ownerName: 'Demo Host (BTM Layout)',
    photos: [
      demoPhoto('/uploads/room-lounge.jpg'),
      demoPhoto('/uploads/room-balcony.jpg'),
      demoPhoto('/uploads/room-studio.jpg'),
    ],
  },
  {
    externalId: 'demo:whitefield-terrace',
    name: 'Whitefield Terrace PG',
    locality: 'Whitefield',
    address: 'ITPL Main Road, Brookefield, Whitefield, Bengaluru 560066',
    location: { lat: 12.9698, lng: 77.7499 },
    monthlyRent: 10500,
    securityDeposit: 18000,
    sharingTypes: ['Single', 'Double'],
    genderType: 'Boys',
    amenities: ['Wi-Fi', 'Air conditioning', 'Meals included', 'Power backup'],
    contactPhone: '+91 80456 81206',
    contactEmail: 'whitefield-demo@stayora.local',
    ownerName: 'Demo Host (Whitefield)',
    photos: [
      demoPhoto('/uploads/room-studio.jpg'),
      demoPhoto('/uploads/room-twin.jpg'),
      demoPhoto('/uploads/room-balcony.jpg'),
    ],
  },
];

async function stageImages() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.copyFile(UPLOADED_IMAGE_PATH, path.join(UPLOADS_DIR, 'pg-uploaded-tejas.jpg'));

  for (const filename of ['room-studio.jpg', 'room-twin.jpg', 'room-balcony.jpg', 'room-lounge.jpg']) {
    await fs.copyFile(
      path.join(FRONTEND_ASSETS_DIR, filename),
      path.join(UPLOADS_DIR, filename)
    );
  }
}

async function run() {
  try {
    await stageImages();
    await connectDB();

    let upserted = 0;
    for (const item of DUMMY_PGS) {
      await PgListing.updateOne(
        { externalId: item.externalId },
        {
          $set: {
            ...item,
            city: 'Bengaluru',
            sourceType: 'demo_seed',
            sourceName: 'Demo Sample Data',
            sourceUrl: null,
            license: 'demo-sample',
            permissionGranted: true,
            verificationStatus: 'verified',
          },
          $setOnInsert: {
            ratingAverage: null,
            reviewCount: 0,
          },
        },
        { upsert: true }
      );
      upserted += 1;
    }

    console.log(`Seeded ${upserted} dummy PG listings with images into MongoDB.`);
  } catch (err) {
    console.error('Failed to seed dummy PG listings:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

run();
