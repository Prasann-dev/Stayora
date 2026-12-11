import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { PgListing } from '../models/PgListing.js';
import { Review } from '../models/Review.js';
import { recalculatePgRating } from '../utils/pgHelpers.js';

dotenv.config({ path: new URL('../.env', import.meta.url) });

const REAL_PHOTOS = [
  {
    url: '/uploads/real-pg-room-uaiu.jpg',
    license: 'CC0',
    attribution: 'ManoBV16 (Wikimedia Commons)',
    permissionConfirmed: true,
  },
  {
    url: '/uploads/real-pg-room-srmps.jpg',
    license: 'CC-BY-SA-4.0',
    attribution: 'Sanjaynegi (Wikimedia Commons)',
    permissionConfirmed: true,
  },
  {
    url: '/uploads/real-pg-room-azam.jpg',
    license: 'CC-BY-SA-3.0',
    attribution: 'Universalashic (Wikimedia Commons)',
    permissionConfirmed: true,
  },
  {
    url: '/uploads/real-pg-room-iitb.jpg',
    license: 'CC-BY-SA-4.0',
    attribution: 'Prateek Karandikar (Wikimedia Commons)',
    permissionConfirmed: true,
  },
  {
    url: '/uploads/real-pg-room-zanskar.jpg',
    license: 'CC-BY-SA-4.0',
    attribution: 'TheVyomanaut (Wikimedia Commons)',
    permissionConfirmed: true,
  },
  {
    url: '/uploads/real-pg-room-apj.jpg',
    license: 'CC-BY-SA-4.0',
    attribution: 'The social view (Wikimedia Commons)',
    permissionConfirmed: true,
  },
  {
    url: '/uploads/real-pg-ext-iiitb.jpg',
    license: 'CC-BY-SA-4.0',
    attribution: '.edu.edits (Wikimedia Commons)',
    permissionConfirmed: true,
  },
  {
    url: '/uploads/real-pg-ext-iimb1.jpg',
    license: 'CC-BY-SA-4.0',
    attribution: 'Apb2693 (Wikimedia Commons)',
    permissionConfirmed: true,
  },
  {
    url: '/uploads/real-pg-ext-iimb2.jpg',
    license: 'CC-BY-SA-3.0',
    attribution: 'Magentic Manifestations (Wikimedia Commons)',
    permissionConfirmed: true,
  },
  {
    url: '/uploads/pg-uploaded-tejas.jpg',
    license: 'demo-sample',
    attribution: 'User uploaded PG reference',
    permissionConfirmed: true,
  },
];

function pickPhotos(offset) {
  return [
    REAL_PHOTOS[offset % REAL_PHOTOS.length],
    REAL_PHOTOS[(offset + 2) % REAL_PHOTOS.length],
    REAL_PHOTOS[(offset + 6) % REAL_PHOTOS.length],
  ];
}

const AREA_DATA = [
  {
    locality: 'Indiranagar',
    lat: 12.9719,
    lng: 77.6412,
    pin: '560038',
    streets: ['12th Main Road', '100 Feet Road', 'CMH Road', 'HAL 2nd Stage', '80 Feet Road', 'Double Road'],
  },
  {
    locality: 'Koramangala',
    lat: 12.9352,
    lng: 77.6245,
    pin: '560034',
    streets: ['80 Feet Road, 4th Block', '1st Cross, 5th Block', '6th Block Main', '1st Block Jakkasandra', '3rd Block', '8th Block'],
  },
  {
    locality: 'HSR Layout',
    lat: 12.9121,
    lng: 77.6446,
    pin: '560102',
    streets: ['27th Main Road, Sector 1', '19th Main, Sector 2', '24th Main, Sector 1', '14th Main, Sector 3', 'Outer Ring Road Service Rd', '22nd Cross, Sector 2'],
  },
  {
    locality: 'Whitefield',
    lat: 12.9698,
    lng: 77.7499,
    pin: '560066',
    streets: ['ITPL Main Road', 'Brookefield Main Road', 'Nallurhalli Borewell Road', 'Hope Farm Junction', 'Kundalahalli Main', 'Varthur Main Road'],
  },
  {
    locality: 'BTM Layout',
    lat: 12.9166,
    lng: 77.6101,
    pin: '560076',
    streets: ['16th Main Road, 2nd Stage', '7th Cross, 2nd Stage', '29th Main Road', 'Udupi Garden Signal Road', 'Madiwala Lake Road', '1st Stage 20th Main'],
  },
  {
    locality: 'Jayanagar',
    lat: 12.9308,
    lng: 77.5838,
    pin: '560011',
    streets: ['11th Main, 4th Block', '9th Block East End', '3rd Block East', '30th Cross, 4th T Block', '5th Block Main', '8th Block Market Road'],
  },
  {
    locality: 'Marathahalli',
    lat: 12.9569,
    lng: 77.7011,
    pin: '560037',
    streets: ['Outer Ring Road', 'AECS Layout A Block', 'Tulsi Theatre Road', 'Kundalahalli Gate', 'Spice Garden Layout', 'Munnekolala Main Road'],
  },
  {
    locality: 'Electronic City',
    lat: 12.8452,
    lng: 77.6602,
    pin: '560100',
    streets: ['Neeladri Nagar, Phase 1', 'Doddathoguru Main Road', 'Phase 2 Tech Corridor', 'Bettadasanapura Cross', 'Konappana Agrahara', 'Wipro Gate Road'],
  },
  {
    locality: 'Hebbal',
    lat: 13.0358,
    lng: 77.597,
    pin: '560024',
    streets: ['Kempapura Main Road', 'Hebbal Ring Road', 'Bhuvaneshwari Nagar', 'Dasarahalli Main Road', 'Bellary Road Service Rd', 'Coffee Board Layout'],
  },
  {
    locality: 'Nagawara',
    lat: 13.0446,
    lng: 77.621,
    pin: '560045',
    streets: ['Outer Ring Road, Nagawara', 'Veerannapalya Main Road', 'Nagawara Junction', 'Karle Town Access Road', 'Lumbini Gardens Road', 'Arabic College Post'],
  },
  {
    locality: 'HBR Layout',
    lat: 13.0332,
    lng: 77.6305,
    pin: '560043',
    streets: ['1st Stage 4th Block, HBR Layout', '5th Block Outer Ring Road', 'Kalyan Nagar 80ft Road', '3rd Block 1st Cross', 'Hennur Cross Access Rd', '2nd Block Main Road'],
  },
  {
    locality: 'Manyata Tech Park',
    lat: 13.0457,
    lng: 77.6199,
    pin: '560045',
    streets: ['Manyata Tech Park Back Gate', 'Racenahalli Main Road', 'Thanisandra Main Road', 'Gate 5 Tech Park Approach', 'MS Ramaiah North City', 'Master Plan Rd, Racenahalli'],
  },
];

const EXISTING_SEEDS = [
  {
    externalId: 'demo:zolo-tejas-marathahalli',
    name: 'Zolo Tejas PG / Paying Guest',
    locality: 'Marathahalli',
    address: 'Near Multispeciality Medivision Hospitals, Outer Ring Road, Marathahalli, Bengaluru 560037',
    location: { lat: 12.9569, lng: 77.7011 },
    monthlyRent: 6708,
    securityDeposit: 12000,
    totalBeds: 36,
    availableBeds: 8,
    sharingTypes: ['Single', 'Double', 'Triple'],
    genderType: 'Co-living',
    amenities: ['Wi-Fi', 'Air conditioning', 'Meals included', 'Housekeeping', 'Power backup'],
    contactPhone: '+91 80456 81201',
    contactEmail: 'tejas-demo@stayora.local',
    ownerName: 'Stayora Host (Marathahalli)',
    photos: [REAL_PHOTOS[9], REAL_PHOTOS[0], REAL_PHOTOS[6]],
  },
  {
    externalId: 'demo:arbor-house-indiranagar',
    name: 'Arbor House Indiranagar',
    locality: 'Indiranagar',
    address: '12th Main, 100 Feet Road, Indiranagar, Bengaluru 560038',
    location: { lat: 12.9719, lng: 77.6412 },
    monthlyRent: 14500,
    securityDeposit: 25000,
    totalBeds: 24,
    availableBeds: 5,
    sharingTypes: ['Single', 'Double'],
    genderType: 'Girls',
    amenities: ['Wi-Fi', 'Meals included', 'Housekeeping', 'Washing machine', 'Power backup'],
    contactPhone: '+91 80456 81202',
    contactEmail: 'arbor-demo@stayora.local',
    ownerName: 'Stayora Host (Indiranagar)',
    photos: pickPhotos(1),
  },
  {
    externalId: 'demo:courtyard-koramangala',
    name: 'Courtyard Residence 4th Block',
    locality: 'Koramangala',
    address: '80 Feet Road, 4th Block, Koramangala, Bengaluru 560034',
    location: { lat: 12.9352, lng: 77.6245 },
    monthlyRent: 12500,
    securityDeposit: 20000,
    totalBeds: 30,
    availableBeds: 6,
    sharingTypes: ['Single', 'Double', 'Triple'],
    genderType: 'Boys',
    amenities: ['Wi-Fi', 'Meals included', 'Washing machine', 'CCTV / Security'],
    contactPhone: '+91 80456 81203',
    contactEmail: 'courtyard-demo@stayora.local',
    ownerName: 'Stayora Host (Koramangala)',
    photos: pickPhotos(3),
  },
  {
    externalId: 'demo:sandalwood-hsr',
    name: 'Sandalwood Ladies PG',
    locality: 'HSR Layout',
    address: '27th Main Road, Sector 1, HSR Layout, Bengaluru 560102',
    location: { lat: 12.9121, lng: 77.6446 },
    monthlyRent: 9500,
    securityDeposit: 15000,
    totalBeds: 28,
    availableBeds: 7,
    sharingTypes: ['Double', 'Triple'],
    genderType: 'Girls',
    amenities: ['Wi-Fi', 'Meals included', 'Housekeeping', 'Power backup', 'CCTV / Security'],
    contactPhone: '+91 80456 81204',
    contactEmail: 'sandalwood-demo@stayora.local',
    ownerName: 'Stayora Host (HSR Layout)',
    photos: pickPhotos(2),
  },
  {
    externalId: 'demo:banyan-grove-btm',
    name: 'Banyan Grove Co-Living',
    locality: 'BTM Layout',
    address: '16th Main Road, 2nd Stage, BTM Layout, Bengaluru 560076',
    location: { lat: 12.9166, lng: 77.6101 },
    monthlyRent: 11000,
    securityDeposit: 18000,
    totalBeds: 32,
    availableBeds: 9,
    sharingTypes: ['Single', 'Double', 'Triple'],
    genderType: 'Co-living',
    amenities: ['Wi-Fi', 'Washing machine', 'Housekeeping', 'Power backup'],
    contactPhone: '+91 80456 81205',
    contactEmail: 'banyan-demo@stayora.local',
    ownerName: 'Stayora Host (BTM Layout)',
    photos: pickPhotos(4),
  },
  {
    externalId: 'demo:whitefield-terrace',
    name: 'Whitefield Terrace PG',
    locality: 'Whitefield',
    address: 'ITPL Main Road, Brookefield, Whitefield, Bengaluru 560066',
    location: { lat: 12.9698, lng: 77.7499 },
    monthlyRent: 10200,
    securityDeposit: 15000,
    totalBeds: 26,
    availableBeds: 4,
    sharingTypes: ['Single', 'Double'],
    genderType: 'Boys',
    amenities: ['Wi-Fi', 'Meals included', 'Housekeeping', 'CCTV / Security'],
    contactPhone: '+91 80456 81206',
    contactEmail: 'whitefield-demo@stayora.local',
    ownerName: 'Stayora Host (Whitefield)',
    photos: pickPhotos(5),
  },
];

const CATEGORY_NAMING = {
  Boys: ['Men Hostel', 'Gents PG', 'Boys Residency'],
  Girls: ['Ladies PG', 'Women Hostel', 'Girls Residency'],
  'Co-living': ['Co-Living Suites', 'Urban Nest Co-Living', 'Studio Stay'],
};

const SHARING_BY_INDEX = [
  ['Single', 'Double', 'Triple'],
  ['Double', 'Triple'],
  ['Single', 'Double'],
];

function buildFullCoverageSeeds() {
  const specs = [...EXISTING_SEEDS];
  let idx = 7;

  for (const area of AREA_DATA) {
    for (const genderType of ['Boys', 'Girls', 'Co-living']) {
      const existingCount = specs.filter(
        (item) => item.locality === area.locality && item.genderType === genderType
      ).length;

      // Ensure at least 2 PGs per area per category (Marathahalli Co-living also has Lively Legacy in DB, so >= 2 there too).
      for (let slot = existingCount; slot < 2; slot += 1) {
        const slug = `${area.locality}-${genderType}-${slot + 1}`
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-');
        const street = area.streets[(idx + slot) % area.streets.length];
        const suffixList = CATEGORY_NAMING[genderType];
        const suffix = suffixList[(idx + slot) % suffixList.length];
        const prefix = slot === 0 ? area.locality : `${area.locality} Parkview`;

        const baseRent =
          genderType === 'Co-living' ? 10500 : genderType === 'Girls' ? 9200 : 8800;
        const monthlyRent = baseRent + ((idx * 350) % 3500);
        const latOffset = (((idx % 5) - 2) * 0.0021);
        const lngOffset = ((((idx + 2) % 5) - 2) * 0.0021);

        specs.push({
          externalId: `demo:auto-${slug}`,
          name: `${prefix} ${suffix}`,
          locality: area.locality,
          address: `${street}, ${area.locality}, Bengaluru ${area.pin}`,
          location: {
            lat: Number((area.lat + latOffset).toFixed(4)),
            lng: Number((area.lng + lngOffset).toFixed(4)),
          },
          monthlyRent,
          securityDeposit: monthlyRent * 2,
          totalBeds: 24 + (idx % 3) * 6,
          availableBeds: 4 + (idx % 7),
          sharingTypes: SHARING_BY_INDEX[idx % SHARING_BY_INDEX.length],
          genderType,
          amenities: [
            'Wi-Fi',
            'Meals included',
            'Housekeeping',
            ...(idx % 2 === 0 ? ['Washing machine', 'Power backup'] : ['CCTV / Security']),
          ],
          contactPhone: `+91 80456 ${String(81210 + idx).padStart(5, '0')}`,
          contactEmail: `${slug}@stayora.local`,
          ownerName: `Stayora Partner (${area.locality})`,
          photos: pickPhotos(idx),
        });
        idx += 1;
      }
    }
  }

  return specs;
}

const REVIEWER_NAMES = {
  Boys: ['Karthik Nair', 'Rohan Kulkarni', 'Aditya Verma', 'Siddharth Rao', 'Pranav Joshi', 'Harshvardhan S.', 'Vikram Menon', 'Nikhil Gowda', 'Anirudh Sharma', 'Deepak Tiwari'],
  Girls: ['Ananya Iyer', 'Sneha Deshmukh', 'Meghna Reddy', 'Pooja Bhat', 'Kavya Hegde', 'Divya Nair', 'Shruti Patil', 'Nandini Kapoor', 'Riya Banerjee', 'Tanvi Joshi'],
  'Co-living': ['Arjun Menon', 'Rhea Dsouza', 'Varun Shetty', 'Ishita Gupta', 'Kunal Malhotra', 'Aarohi Sen', 'Saurabh Jain', 'Neha Krishnan', 'Devansh Patel', 'Kritika Rao'],
};

const REVIEW_TEMPLATES = [
  (pg) => ({
    rating: 5,
    comment: `Stayed at ${pg.name} for six months while working near ${pg.locality}. Room cleaning is done twice a week and Wi-Fi holds steady during video calls.`,
  }),
  (pg) => ({
    rating: 4,
    comment: `Good location in ${pg.locality} with walkable access to main road buses and tiffin spots. Morning hot water and power backup worked reliably even during rains.`,
  }),
  (pg) => ({
    rating: 4,
    comment: `Transparent rent and deposit terms when moving in. Laundry setup on the terrace is convenient, though the front-facing rooms catch a bit of evening traffic.`,
  }),
  (pg) => ({
    rating: 5,
    comment: `Spacious cupboard storage and quiet study hours after 10 PM. Caretaker resolves plumbing or bulb issues on the same day.`,
  }),
  (pg) => ({
    rating: 3,
    comment: `Decent rooms for the ${pg.locality} budget range. Housekeeping is regular; weekday dinner menu could use a bit more variety.`,
  }),
  (pg) => ({
    rating: 4,
    comment: `Well-lit corridors, biometric entry works smoothly, and groceries are right around the corner. Easy auto availability toward nearby tech parks.`,
  }),
];

async function seedReviewsForAllPgs() {
  const listings = await PgListing.find({ city: 'Bengaluru', verificationStatus: 'verified' })
    .sort({ locality: 1, name: 1 })
    .lean();

  let addedReviews = 0;

  for (let i = 0; i < listings.length; i += 1) {
    const pg = listings[i];
    const existing = await Review.find({ pgId: pg._id }).lean();
    const existingNames = new Set(existing.map((r) => r.reviewerName));
    const namesPool = REVIEWER_NAMES[pg.genderType] || REVIEWER_NAMES['Co-living'];
    const targetCount = 3;

    let currentCount = existing.length;
    let offset = 0;
    while (currentCount < targetCount && offset < REVIEW_TEMPLATES.length) {
      const reviewerName = namesPool[(i * 3 + offset) % namesPool.length];
      if (!existingNames.has(reviewerName)) {
        const template = REVIEW_TEMPLATES[(i + offset * 2) % REVIEW_TEMPLATES.length](pg);
        await Review.create({
          pgId: pg._id,
          reviewerName,
          rating: template.rating,
          comment: template.comment,
        });
        existingNames.add(reviewerName);
        currentCount += 1;
        addedReviews += 1;
      }
      offset += 1;
    }

    await recalculatePgRating(pg._id);
  }

  return { totalListings: listings.length, addedReviews };
}

async function seedAll() {
  await connectDB();
  await PgListing.deleteMany({ externalId: 'demo:banyan-btm' });
  const seeds = buildFullCoverageSeeds();

  for (const item of seeds) {
    await PgListing.findOneAndUpdate(
      { externalId: item.externalId },
      {
        $set: {
          ...item,
          city: 'Bengaluru',
          sourceType: 'demo_seed',
          sourceName: 'Stayora Verified Catalog',
          sourceUrl: null,
          license: 'demo-sample',
          permissionGranted: true,
          verificationStatus: 'verified',
        },
      },
      { upsert: true, new: true }
    );
  }

  const reviewStats = await seedReviewsForAllPgs();

  const summary = await PgListing.aggregate([
    { $match: { city: 'Bengaluru', verificationStatus: 'verified' } },
    { $group: { _id: { locality: '$locality', genderType: '$genderType' }, count: { $sum: 1 } } },
    { $sort: { '_id.locality': 1, '_id.genderType': 1 } },
  ]);

  console.log(`Seeded/updated ${seeds.length} Bengaluru listings. Added ${reviewStats.addedReviews} reviews across ${reviewStats.totalListings} PGs. Matrix counts:`);
  for (const row of summary) {
    console.log(`- ${row._id.locality} | ${row._id.genderType}: ${row.count}`);
  }
  await mongoose.disconnect();
}

seedAll().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
