import { calculateDistanceKm, formatInr, getFoodStatus } from './formatters.js';

const DEFAULT_CENTRE = { lat: 12.9756, lng: 77.6066 };

export function scorePgMatch(pg, prefs = {}) {
  const maxBudget = Number(prefs.budget) > 0 ? Number(prefs.budget) : 0;
  const preferredArea = (prefs.area || 'All Areas').trim();
  const sharingType = (prefs.sharingType || '').trim();
  const foodPref = prefs.foodPref || 'any';
  const maxDistanceKm = Number(prefs.maxDistanceKm) > 0 ? Number(prefs.maxDistanceKm) : 0;
  const requiredAmenities = Array.isArray(prefs.requiredAmenities)
    ? prefs.requiredAmenities.filter(Boolean)
    : [];
  const refCoords =
    prefs.referenceCoords &&
    typeof prefs.referenceCoords.lat === 'number' &&
    typeof prefs.referenceCoords.lng === 'number'
      ? prefs.referenceCoords
      : DEFAULT_CENTRE;
  const refLabel = prefs.referenceLabel || 'MG Road';

  let score = 0;
  const matchReasons = [];
  const tradeOffs = [];

  // 1. Budget (25 pts)
  const hasRent = typeof pg.monthlyRent === 'number' && pg.monthlyRent > 0;
  if (maxBudget > 0 && hasRent) {
    if (pg.monthlyRent <= maxBudget) {
      score += 25;
      matchReasons.push(`Within ${formatInr(maxBudget)} budget (${formatInr(pg.monthlyRent)}/mo)`);
    } else if (pg.monthlyRent <= maxBudget * 1.15) {
      score += 14;
      tradeOffs.push(`Slightly above budget at ${formatInr(pg.monthlyRent)}/mo`);
    } else if (pg.monthlyRent <= maxBudget * 1.3) {
      score += 6;
      tradeOffs.push(`Over budget at ${formatInr(pg.monthlyRent)}/mo`);
    } else {
      tradeOffs.push(`Above budget (${formatInr(pg.monthlyRent)}/mo)`);
    }
  } else if (hasRent) {
    score += 20;
    matchReasons.push(`Rent starts at ${formatInr(pg.monthlyRent)}/mo`);
  }

  // 2. Bengaluru area (20 pts)
  const distanceKm = calculateDistanceKm(
    refCoords.lat,
    refCoords.lng,
    pg.location?.lat,
    pg.location?.lng
  );
  const pgLocality = (pg.locality || '').trim();
  const isAllAreas = !preferredArea || preferredArea === 'All Areas' || preferredArea === 'All Bengaluru';
  if (isAllAreas) {
    score += 20;
    if (pgLocality) matchReasons.push(`Located in ${pgLocality}, Bengaluru`);
  } else if (pgLocality.toLowerCase() === preferredArea.toLowerCase()) {
    score += 20;
    matchReasons.push(`Located right in ${pgLocality}`);
  } else if (distanceKm !== null && distanceKm <= 4.5) {
    score += 11;
    matchReasons.push(`Nearby in ${pgLocality} (${distanceKm} km from ${preferredArea})`);
  } else {
    tradeOffs.push(`Located in ${pgLocality || 'another Bengaluru area'}`);
  }

  // 3. Sharing type (15 pts)
  const pgSharing = Array.isArray(pg.sharingTypes) ? pg.sharingTypes : [];
  if (!sharingType) {
    score += pgSharing.length > 0 ? 15 : 10;
    if (pgSharing.length > 0) {
      matchReasons.push(`Supports ${pgSharing.join(', ')} sharing`);
    }
  } else if (pgSharing.some((s) => s.toLowerCase() === sharingType.toLowerCase())) {
    score += 15;
    matchReasons.push(`Offers ${sharingType} sharing`);
  } else {
    tradeOffs.push(
      pgSharing.length ? `Only offers ${pgSharing.join(', ')} sharing` : 'Sharing type not specified'
    );
  }

  // 4. Food preference (15 pts)
  const mealsIncluded = getFoodStatus(pg.amenities) === 'Included';
  if (foodPref === 'included') {
    if (mealsIncluded) {
      score += 15;
      matchReasons.push('Meals included in rent');
    } else {
      tradeOffs.push('Meals not listed as included');
    }
  } else if (foodPref === 'not_required') {
    score += 15;
    matchReasons.push(mealsIncluded ? 'Meals included (optional)' : 'Fits self-catering preference');
  } else {
    score += mealsIncluded ? 15 : 11;
    if (mealsIncluded) matchReasons.push('Meals included');
  }

  // 5. Distance (15 pts)
  if (distanceKm !== null) {
    if (maxDistanceKm > 0) {
      if (distanceKm <= maxDistanceKm) {
        score += 15;
        matchReasons.push(`${distanceKm} km from ${refLabel} (within ${maxDistanceKm} km)`);
      } else if (distanceKm <= maxDistanceKm * 1.5) {
        score += 7;
        tradeOffs.push(`${distanceKm} km from ${refLabel} (slightly beyond ${maxDistanceKm} km)`);
      } else {
        tradeOffs.push(`${distanceKm} km from ${refLabel}`);
      }
    } else if (distanceKm <= 6) {
      score += 15;
      matchReasons.push(`${distanceKm} km from ${refLabel}`);
    } else if (distanceKm <= 12) {
      score += 10;
    } else {
      score += 6;
    }
  }

  // 6. Required amenities (10 pts)
  const pgAmenities = (pg.amenities || []).map((a) => String(a));
  const pgAmenitiesLower = pgAmenities.map((a) => a.toLowerCase());
  if (requiredAmenities.length > 0) {
    const matched = [];
    const missing = [];
    for (const req of requiredAmenities) {
      const needle = req.toLowerCase();
      if (pgAmenitiesLower.some((a) => a.includes(needle) || needle.includes(a))) {
        matched.push(req);
      } else {
        missing.push(req);
      }
    }
    score += Math.round((matched.length / requiredAmenities.length) * 10);
    if (matched.length === requiredAmenities.length) {
      matchReasons.push(`Has all ${matched.length} required amenities (${matched.join(', ')})`);
    } else if (matched.length > 0) {
      matchReasons.push(`Has ${matched.join(', ')}`);
      tradeOffs.push(`Missing: ${missing.join(', ')}`);
    } else {
      tradeOffs.push(`Missing: ${missing.join(', ')}`);
    }
  } else {
    score += Math.min(10, pgAmenities.length * 2);
  }

  return {
    pg,
    matchScore: Math.min(100, Math.max(0, Math.round(score))),
    matchReasons,
    tradeOffs,
    distanceKm,
    refLabel,
  };
}

export function recommendPgs(listings = [], prefs = {}, limit = 12) {
  const ranked = listings
    .map((pg) => scorePgMatch(pg, prefs))
    .sort((a, b) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      const ratingA = a.pg.reviewCount > 0 && typeof a.pg.ratingAverage === 'number' ? a.pg.ratingAverage : 0;
      const ratingB = b.pg.reviewCount > 0 && typeof b.pg.ratingAverage === 'number' ? b.pg.ratingAverage : 0;
      if (ratingB !== ratingA) return ratingB - ratingA;
      return (a.pg.monthlyRent ?? Infinity) - (b.pg.monthlyRent ?? Infinity);
    });

  return limit > 0 ? ranked.slice(0, limit) : ranked;
}
