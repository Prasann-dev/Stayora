import { useEffect, useState } from 'react';
import { useStayora } from '../context/StayoraContext.jsx';
import { fetchPgById, resolveImageUrl } from '../services/pgService.js';
import {
  calculateDistanceKm,
  formatInr,
  getFoodStatus,
} from '../utils/formatters.js';
import './ComparePage.css';

// Central Bengaluru (MG Road) reference coordinates when live geolocation is off
const BENGALURU_CENTRE = { lat: 12.9756, lng: 77.6066 };

export default function ComparePage() {
  const { compareIds, removeCompare, clearCompare, pruneCompareIds, navigate } = useStayora();
  const [pgs, setPgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userCoords, setUserCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    if (compareIds.length === 0) {
      setPgs([]);
      setError('');
      setLoading(false);
      return () => controller.abort();
    }

    setLoading(true);
    setError('');

    Promise.allSettled(compareIds.map((id) => fetchPgById(id, controller.signal))).then(
      (results) => {
        if (controller.signal.aborted) return;

        const loaded = [];
        const missingIds = [];
        let firstError = '';
        results.forEach((res, idx) => {
          if (res.status === 'fulfilled' && res.value) {
            loaded.push(res.value);
          } else if (res.status === 'rejected') {
            if (res.reason?.status === 404 || res.reason?.status === 400) {
              missingIds.push(compareIds[idx]);
            } else if (!firstError) {
              firstError = res.reason?.message || 'Unable to load PG comparison data.';
            }
          }
        });

        if (missingIds.length > 0) {
          pruneCompareIds(missingIds);
        }
        setPgs(loaded);
        if (loaded.length === 0 && firstError) {
          setError(firstError);
        }
        setLoading(false);
      }
    );

    return () => controller.abort();
  }, [compareIds]);

  function handleToggleLocation() {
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
      (geoErr) => {
        setLocating(false);
        setLocationError(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? 'Location permission denied. Showing distance from MG Road instead.'
            : 'Unable to detect your live location right now.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  const numericRents = pgs
    .map((p) => p.monthlyRent)
    .filter((v) => typeof v === 'number');
  const lowestRent = numericRents.length >= 2 ? Math.min(...numericRents) : null;

  const ratedScores = pgs
    .filter((p) => p.reviewCount > 0 && typeof p.ratingAverage === 'number')
    .map((p) => p.ratingAverage);
  const highestRating = ratedScores.length >= 2 ? Math.max(...ratedScores) : null;

  const refOrigin = userCoords || BENGALURU_CENTRE;
  const distanceLabel = userCoords ? 'from your location' : 'from MG Road (city centre)';

  return (
    <div className="container compare-page">
      <header className="compare-header">
        <div>
          <button type="button" className="compare-back-btn" onClick={() => navigate('/stays')}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M15 18L9 12L15 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Browse Bengaluru PGs</span>
          </button>
          <h1>Compare Bengaluru PGs</h1>
          <p className="compare-subtitle">
            Compare up to 3 PG listings side by side across rent, deposit, sharing, meals, amenities, distance, and resident ratings.
          </p>
        </div>

        {pgs.length > 0 && (
          <div className="compare-header-actions">
            <button
              type="button"
              className={`compare-loc-btn ${userCoords ? 'is-active' : ''}`}
              onClick={handleToggleLocation}
              disabled={locating}
            >
              {locating
                ? 'Detecting location…'
                : userCoords
                ? 'Live distance active (Reset)'
                : 'Use my location for distance'}
            </button>
            <button type="button" className="compare-secondary-btn" onClick={clearCompare}>
              Clear all
            </button>
          </div>
        )}
      </header>

      {locationError && (
        <p className="compare-location-note" role="alert">
          {locationError}
        </p>
      )}

      {loading ? (
        <p className="compare-status">Loading selected PG listings…</p>
      ) : error ? (
        <div className="compare-empty" role="alert">
          <h2>Could not load PG comparison</h2>
          <p>{error}</p>
          <button type="button" className="compare-primary-btn" onClick={() => navigate('/stays')}>
            Browse Bengaluru PGs
          </button>
        </div>
      ) : pgs.length === 0 ? (
        <div className="compare-empty">
          <h2>No PG listings selected for comparison</h2>
          <p>
            Click the Compare button on up to 3 Bengaluru PG cards to view rent, deposit, food, amenities, distance, and ratings side by side.
          </p>
          <button type="button" className="compare-primary-btn" onClick={() => navigate('/stays')}>
            Browse Bengaluru PGs
          </button>
        </div>
      ) : (
        <>
          {pgs.length === 1 && (
            <div className="compare-hint-banner">
              <span>1 of 3 PGs selected. Add 1 or 2 more PGs to compare side by side.</span>
              <button
                type="button"
                className="compare-secondary-btn"
                onClick={() => navigate('/stays')}
              >
                Add more PGs
              </button>
            </div>
          )}

          <div className="compare-table-wrap">
            <table className="compare-table">
              <thead>
                <tr>
                  <th scope="col" className="compare-attr-col">
                    Property details
                  </th>
                  {pgs.map((pg) => {
                    const photoUrl = resolveImageUrl(pg.photos?.[0]?.url);
                    return (
                      <th key={pg._id} scope="col" className="compare-pg-col">
                        <div className="compare-pg-head">
                          {photoUrl ? (
                            <img
                              src={photoUrl}
                              alt={pg.name}
                              className="compare-pg-thumb"
                            />
                          ) : (
                            <div className="compare-pg-thumb compare-pg-thumb-empty">No photo</div>
                          )}
                          <div className="compare-pg-meta">
                            <span className="compare-pg-badges">
                              {pg.genderType && pg.genderType !== 'Not specified' && (
                                <span className="compare-chip-dark">{pg.genderType}</span>
                              )}
                              <span className="compare-chip-soft">
                                {pg.locality || 'Bengaluru'}
                              </span>
                            </span>
                            <button
                              type="button"
                              className="compare-pg-name"
                              onClick={() => navigate(`/pg/${pg._id}`)}
                            >
                              {pg.name}
                            </button>
                          </div>
                          <button
                            type="button"
                            className="compare-remove-btn"
                            onClick={() => removeCompare(pg._id)}
                            aria-label={`Remove ${pg.name} from comparison`}
                          >
                            Remove
                          </button>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody>
                <tr>
                  <th scope="row" className="compare-attr-col">
                    Monthly Rent
                  </th>
                  {pgs.map((pg) => {
                    const isBest = lowestRent !== null && pg.monthlyRent === lowestRent;
                    return (
                      <td key={pg._id} className={isBest ? 'compare-cell is-highlight' : 'compare-cell'}>
                        <strong className="compare-price">{formatInr(pg.monthlyRent)}</strong>
                        {typeof pg.monthlyRent === 'number' && (
                          <span className="compare-muted"> / month</span>
                        )}
                        {isBest && <span className="compare-best-tag">Lowest rent</span>}
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <th scope="row" className="compare-attr-col">
                    Security Deposit
                  </th>
                  {pgs.map((pg) => (
                    <td key={pg._id} className="compare-cell">
                      <strong>{formatInr(pg.securityDeposit)}</strong>
                    </td>
                  ))}
                </tr>

                <tr>
                  <th scope="row" className="compare-attr-col">
                    Sharing Type
                  </th>
                  {pgs.map((pg) => (
                    <td key={pg._id} className="compare-cell">
                      <div>
                        {pg.sharingTypes?.length ? pg.sharingTypes.join(', ') : 'Not provided'}
                      </div>
                    </td>
                  ))}
                </tr>

                <tr>
                  <th scope="row" className="compare-attr-col">
                    Food
                  </th>
                  {pgs.map((pg) => {
                    const foodStatus = getFoodStatus(pg.amenities);
                    return (
                      <td key={pg._id} className="compare-cell">
                        <span
                          className={
                            foodStatus === 'Included'
                              ? 'compare-food-badge is-included'
                              : 'compare-food-badge'
                          }
                        >
                          {foodStatus}
                        </span>
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <th scope="row" className="compare-attr-col">
                    Amenities
                  </th>
                  {pgs.map((pg) => (
                    <td key={pg._id} className="compare-cell">
                      {pg.amenities?.length ? (
                        <ul className="compare-amenity-list">
                          {pg.amenities.map((amenity) => (
                            <li key={amenity} className="compare-amenity-pill">
                              {amenity}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="compare-muted">Not provided</span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <th scope="row" className="compare-attr-col">
                    Distance
                  </th>
                  {pgs.map((pg) => {
                    const km = calculateDistanceKm(
                      refOrigin.lat,
                      refOrigin.lng,
                      pg.location?.lat,
                      pg.location?.lng
                    );
                    return (
                      <td key={pg._id} className="compare-cell">
                        {km !== null ? (
                          <>
                            <strong>{km} km</strong>{' '}
                            <span className="compare-muted">{distanceLabel}</span>
                          </>
                        ) : (
                          <span className="compare-muted">Not provided</span>
                        )}
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <th scope="row" className="compare-attr-col">
                    Ratings
                  </th>
                  {pgs.map((pg) => {
                    const hasRating =
                      pg.reviewCount > 0 && typeof pg.ratingAverage === 'number';
                    const isTop =
                      highestRating !== null &&
                      hasRating &&
                      pg.ratingAverage === highestRating;
                    return (
                      <td
                        key={pg._id}
                        className={isTop ? 'compare-cell is-highlight' : 'compare-cell'}
                      >
                        {hasRating ? (
                          <>
                            <strong>★ {pg.ratingAverage.toFixed(1)} / 5</strong>{' '}
                            <span className="compare-muted">({pg.reviewCount} reviews)</span>
                            {isTop && <span className="compare-best-tag">Top rated</span>}
                          </>
                        ) : (
                          <span className="compare-muted">No reviews yet</span>
                        )}
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <th scope="row" className="compare-attr-col">
                    Actions
                  </th>
                  {pgs.map((pg) => (
                    <td key={pg._id} className="compare-cell">
                      <div className="compare-cell-actions">
                        <button
                          type="button"
                          className="compare-primary-btn"
                          onClick={() => navigate(`/pg/${pg._id}`)}
                        >
                          View details
                        </button>
                        {pg.contactPhone && pg.contactPhone !== 'Not provided' && (
                          <a
                            href={`tel:${pg.contactPhone.replace(/\s+/g, '')}`}
                            className="compare-phone-link"
                          >
                            {pg.contactPhone}
                          </a>
                        )}
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
