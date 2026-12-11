import { formatInr, getFoodStatus } from './formatters.js';

export function buildPgRules(pg = {}) {
  const genderType = pg.genderType || 'Not specified';
  const hasMeals = getFoodStatus(pg.amenities) === 'Included';
  const rentText =
    typeof pg.monthlyRent === 'number' ? formatInr(pg.monthlyRent) : 'as agreed with the owner';
  const depositText =
    typeof pg.securityDeposit === 'number'
      ? formatInr(pg.securityDeposit)
      : 'as confirmed with the property owner';

  const visitorGenderNote =
    genderType === 'Boys' || genderType === 'Girls'
      ? `In this ${genderType} residence, visitors are restricted to reception/lounge areas with ID sign-in.`
      : 'Visitors are permitted in common lounge areas with reception sign-in and valid ID.';

  return [
    {
      id: 'visitors',
      title: 'Visitors Policy',
      badge: 'Guests & ID',
      points: [
        `${visitorGenderNote} Standard visiting hours apply (typically 9:00 AM – 8:00 PM).`,
        'Overnight guest stays in resident rooms are not permitted without prior written owner approval.',
      ],
    },
    {
      id: 'timings',
      title: 'Timings & Curfew',
      badge: 'Entry & Quiet Hours',
      points: [
        'Standard gate curfew is 10:30 PM unless biometric or smart-lock 24x7 access is confirmed at check-in.',
        'Inform the warden ahead of late work shifts or travel; quiet hours apply from 10:30 PM – 6:30 AM.',
      ],
    },
    {
      id: 'food',
      title: 'Food & Pantry',
      badge: hasMeals ? 'Meals Included' : 'Self / Optional',
      points: [
        hasMeals
          ? 'Meals are served during scheduled dining windows; notify the kitchen early if skipping meals.'
          : 'Confirm optional tiffin plans or shared pantry timings with the owner; no heavy cooking inside rooms.',
        'Collect online food deliveries at the main gate/lobby and avoid leaving uncovered food in bedrooms.',
      ],
    },
    {
      id: 'cleanliness',
      title: 'Cleanliness & Upkeep',
      badge: 'Hygiene',
      points: [
        'Keep beds, study tables, and shared washrooms clean; dispose of waste in covered segregation bins.',
        'Dry laundry only on designated utility balconies or terraces and report plumbing/electrical faults early.',
      ],
    },
    {
      id: 'payments',
      title: 'Rent & Monthly Payments',
      badge: 'Due by 5th',
      points: [
        `Monthly rent (${rentText}) is payable on or before the 5th of each month via UPI, bank transfer, or receipt.`,
        'Confirm whether electricity, AC meter units, or laundry fees are billed separately before move-in.',
      ],
    },
    {
      id: 'deposit',
      title: 'Security Deposit',
      badge: 'Refundable',
      points: [
        `Refundable security deposit (${depositText}) is collected at check-in against a written receipt or agreement.`,
        'Refunds are processed within 7–15 working days after move-out inspection, net of unpaid dues or damages.',
      ],
    },
    {
      id: 'cancellation',
      title: 'Notice & Cancellations',
      badge: '30-Day Notice',
      points: [
        'A 30-day prior written notice is generally required before vacating to claim a full deposit refund.',
        'Pre-move-in booking token cancellations and partial refunds depend on the terms agreed directly with the owner.',
      ],
    },
    {
      id: 'policies',
      title: 'Safety & General Policies',
      badge: 'ID Mandatory',
      points: [
        'Government photo ID (Aadhaar/Passport) and student or employment proof are mandatory at check-in.',
        'Smoking, alcohol, illegal substances, pets, and unauthorized high-wattage heaters are prohibited on site.',
      ],
    },
  ];
}
