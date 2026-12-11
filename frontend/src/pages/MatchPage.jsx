import { useEffect, useMemo, useState } from 'react';
import { useStayora } from '../context/StayoraContext.jsx';
import { fetchPgListings, resolveImageUrl } from '../services/pgService.js';
import { BENGALURU_LOCALITIES, getAreaCoords } from '../utils/bengaluruAreas.js';
import { formatInr } from '../utils/formatters.js';
import { recommendPgs } from '../utils/stayoraMatcher.js';
import './MatchPage.css';

const AMENITY_CHOICES = [
  'Wi-Fi',
  'Housekeeping',
  'Washing machine',
  'Power backup',
  'CCTV / Security',
  'Air conditioning',
];

const DEFAULT_PREFS = {
  budget: '12000',
  area: 'All Areas',
  sharingType: '',
  foodPref: 'any',
  maxDistanceKm: '10',
  requiredAmenities: ['Wi-Fi'],
};

export default function MatchPage() {
  const { navigate, toggleSave, isSaved, toggleCompare, isCompared } = useStayora();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [userCoords, setUserCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetchPgListings({ city: 'Bengaluru' }, controller.signal)
      .then((res) => {
        setListings(res.items || []);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err.message || 'Unable to load Bengaluru PG listings.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  function toggleAmenity(amenity) {
    setPrefs((prev) => ({
      ...prev,
      requiredAmenities: prev.requiredAmenities.includes(amenity)
        ? prev.requiredAmenities.filter((a) => a !== amenity)
        : [...prev.requiredAmenities, amenity],
    }));
  }

  function handleLiveLocation() {
    setLocationError('');
    if (userCoords) {
      setUserCoords(null);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('Live location is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setUserCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setLocating(false);
        setLocationError('Unable to detect live location. Using area coordinates instead.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  const recommendations = useMemo(() => {
    const referenceCoords = userCoords || getAreaCoords(prefs.area);
    const referenceLabel = userCoords
      ? 'your location'
      : prefs.area && prefs.area !== 'All Areas'
      ? prefs.area
      : 'MG Road';

    return recommendPgs(
      listings,
      {
        budget: Number(prefs.budget),
        area: prefs.area,
        sharingType: prefs.sharingType,
        foodPref: prefs.foodPref,
        maxDistanceKm: Number(prefs.maxDistanceKm),
        requiredAmenities: prefs.requiredAmenities,
        referenceCoords,
        referenceLabel,
      },
      12
    );
  }, [listings, prefs, userCoords]);

  return (
    <div className="container match-page">
      <header className="match-header">
        <div>
          <span className="match-kicker">Smart Bengaluru Finder</span>
          <h1>Stayora Match</h1>
          <p className="match-subtitle">
            Enter your preferences below to rank verified Bengaluru PGs from MongoDB by percentage match with clear reasons why each fits.
          </p>
        </div>
        <button
          type="button"
          className="match-reset-btn"
          onClick={() => {
            setPrefs(DEFAULT_PREFS);
            setUserCoords(null);
            setLocationError('');
          }}
        >
          Reset preferences
        </button>
      </header>

      <section className="match-form-card" aria-label="Match preferences">
        <div className="match-inputs-grid">
          <label className="match-field" htmlFor="match-budget">
            <span>Max monthly budget (₹)</span>
            <input
              id="match-budget"
              type="number"
              min="0"
              step="500"
              value={prefs.budget}
              onChange={(e) => setPrefs((p) => ({ ...p, budget: e.target.value }))}
            />
          </label>

          <label className="match-field" htmlFor="match-area">
            <span>Preferred Bengaluru area</span>
            <select
              id="match-area"
              value={prefs.area}
              onChange={(e) => setPrefs((p) => ({ ...p, area: e.target.value }))}
            >
              <option value="All Areas">Any Bengaluru area</option>
              {BENGALURU_LOCALITIES.map((a) => (
                <option key={a.name} value={a.name}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>

          <label className="match-field" htmlFor="match-sharing">
            <span>Sharing type</span>
            <select
              id="match-sharing"
              value={prefs.sharingType}
              onChange={(e) => setPrefs((p) => ({ ...p, sharingType: e.target.value }))}
            >
              <option value="">Any sharing</option>
              <option value="Single">Single</option>
              <option value="Double">Two sharing (Double)</option>
              <option value="Triple">Triple sharing</option>
            </select>
          </label>

          <label className="match-field" htmlFor="match-food">
            <span>Food preference</span>
            <select
              id="match-food"
              value={prefs.foodPref}
              onChange={(e) => setPrefs((p) => ({ ...p, foodPref: e.target.value }))}
            >
              <option value="any">Any (meals optional)</option>
              <option value="included">Meals included</option>
              <option value="not_required">No meal requirement</option>
            </select>
          </label>

          <label className="match-field" htmlFor="match-distance">
            <span>Max distance</span>
            <select
              id="match-distance"
              value={prefs.maxDistanceKm}
              onChange={(e) => setPrefs((p) => ({ ...p, maxDistanceKm: e.target.value }))}
            >
              <option value="3">Within 3 km</option>
              <option value="5">Within 5 km</option>
              <option value="10">Within 10 km</option>
              <option value="15">Within 15 km</option>
              <option value="0">Any distance</option>
            </select>
          </label>

          <div className="match-field">
            <span>Distance reference</span>
            <button
              type="button"
              className={`match-loc-btn ${userCoords ? 'is-active' : ''}`}
              onClick={handleLiveLocation}
              disabled={locating}
            >
              {locating
                ? 'Detecting location…'
                : userCoords
                ? 'Live location active (Clear)'
                : 'Use my live location'}
            </button>
          </div>
        </div>

        {locationError && (
          <p className="match-loc-error" role="alert">
            {locationError}
          </p>
        )}

        <div className="match-amenities-block">
          <span className="match-amenities-label">Required amenities</span>
          <div className="match-amenity-pills" role="group" aria-label="Required amenities">
            {AMENITY_CHOICES.map((amenity) => {
              const active = prefs.requiredAmenities.includes(amenity);
              return (
                <button
                  key={amenity}
                  type="button"
                  aria-pressed={active}
                  className={`match-amenity-pill ${active ? 'is-active' : ''}`}
                  onClick={() => toggleAmenity(amenity)}
                >
                  {amenity}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {loading ? (
        <p className="match-status">Scoring verified Bengaluru PGs…</p>
      ) : error ? (
        <div className="match-empty" role="alert">
          <h2>Unable to load Stayora Match</h2>
          <p>{error}</p>
        </div>
      ) : recommendations.length === 0 ? (
        <div className="match-empty">
          <h2>No PG listings found</h2>
          <p>No verified Bengaluru PG records are available right now.</p>
        </div>
      ) : (
        <section className="match-results-section" aria-label="Recommended PGs">
          <div className="match-results-head">
            <h2>Top {recommendations.length} recommendations</h2>
            <span>Sorted by highest match score from {listings.length} Bengaluru listings</span>
          </div>

          <div className="match-results-list">
            {recommendations.map((item) => {
              const { pg, matchScore, matchReasons, tradeOffs, distanceKm, refLabel } = item;
              const photoUrl = resolveImageUrl(pg.photos?.[0]?.url);
              const scoreTier =
                matchScore >= 80 ? 'is-high' : matchScore >= 60 ? 'is-mid' : 'is-low';
              const saved = isSaved(pg._id);
              const compared = isCompared(pg._id);

              return (
                <article key={pg._id} className="match-card">
                  <div className="match-card-media">
                    {photoUrl ? (
                      <img src={photoUrl} alt={`${pg.name} in ${pg.locality}`} loading="lazy" />
                    ) : (
                      <div className="match-photo-empty">No photo</div>
                    )}
                    <span className={`match-score-badge ${scoreTier}`} data-testid="match-score">
                      {matchScore}% Match
                    </span>
                  </div>

                  <div className="match-card-body">
                    <div className="match-card-top">
                      <div>
                        <div className="match-badges">
                          {pg.genderType && pg.genderType !== 'Not specified' && (
                            <span className="match-chip-dark">{pg.genderType}</span>
                          )}
                          <span className="match-chip-soft">{pg.locality}, Bengaluru</span>
                          {distanceKm !== null && (
                            <span className="match-chip-muted">
                              {distanceKm} km from {refLabel}
                            </span>
                          )}
                        </div>
                        <h3 className="match-pg-title">
                          <button type="button" onClick={() => navigate(`/pg/${pg._id}`)}>
                            {pg.name}
                          </button>
                        </h3>
                      </div>

                      <div className="match-price-col">
                        <strong className="match-price">{formatInr(pg.monthlyRent)}</strong>
                        <span className="match-price-unit">/ month</span>
                        <span className="match-rating">
                          {pg.reviewCount > 0 && pg.ratingAverage !== null
                            ? `★ ${pg.ratingAverage.toFixed(1)} (${pg.reviewCount})`
                            : 'No reviews yet'}
                        </span>
                      </div>
                    </div>

                    <div className="match-reasons-box">
                      <h4>Why this matches you</h4>
                      <ul className="match-reasons-list">
                        {matchReasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                      {tradeOffs.length > 0 && (
                        <p className="match-tradeoffs">
                          Note: {tradeOffs.join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="match-card-actions">
                      <button
                        type="button"
                        className="match-btn-primary"
                        onClick={() => navigate(`/pg/${pg._id}`)}
                      >
                        View details
                      </button>
                      <button
                        type="button"
                        className={`match-btn-secondary ${compared ? 'is-selected' : ''}`}
                        onClick={() => toggleCompare(pg._id)}
                        aria-pressed={compared}
                      >
                        {compared ? 'Compared ✓' : 'Compare'}
                      </button>
                      <button
                        type="button"
                        className="match-btn-secondary"
                        onClick={() => navigate(`/calculator?pgId=${encodeURIComponent(pg._id)}`)}
                      >
                        Calculate cost
                      </button>
                      <button
                        type="button"
                        className={`match-btn-secondary ${saved ? 'is-selected' : ''}`}
                        onClick={() => toggleSave(pg._id)}
                        aria-pressed={saved}
                      >
                        {saved ? 'Saved' : 'Save'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
