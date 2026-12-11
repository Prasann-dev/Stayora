export function formatInr(amount) {
  return typeof amount === 'number' ? `₹${amount.toLocaleString('en-IN')}` : 'Not provided';
}

export function getFoodStatus(amenities = []) {
  const hasMeals = (amenities || []).some((item) => {
    const lower = String(item).toLowerCase();
    return lower.includes('meal') || lower.includes('food');
  });
  return hasMeals ? 'Included' : 'Not included';
}

export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function toSafeAmount(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

export function calculateMonthlyBudget(inputs = {}) {
  const rent = toSafeAmount(inputs.rent);
  const deposit = toSafeAmount(inputs.deposit);
  const food = toSafeAmount(inputs.food);
  const electricity = toSafeAmount(inputs.electricity);
  const laundry = toSafeAmount(inputs.laundry);
  const transport = toSafeAmount(inputs.transport);
  const other = toSafeAmount(inputs.other);

  const monthlyTotal = rent + food + electricity + laundry + transport + other;
  const annualCost = monthlyTotal * 12;

  return {
    monthlyTotal,
    securityDeposit: deposit,
    annualCost,
  };
}

export function parseCoordinatesText(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;

  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/i,
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|query)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i,
    /^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/,
  ];

  for (const regex of patterns) {
    const match = raw.match(regex);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    }
  }

  return null;
}

export function formatDistance(km) {
  if (typeof km !== 'number' || !Number.isFinite(km) || km < 0) return '—';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}
