import { useState } from 'react';
import { useStayora } from '../context/StayoraContext.jsx';
import { resolveImageUrl } from '../services/pgService.js';
import './PgCard.css';

const VERIFICATION_LABELS = {
  verified: 'Verified',
  osm_community: 'OSM Community',
  pending_review: 'Pending Review',
};

export default function PgCard({ pg, isFocused = false, onFocusMap = null }) {
  const { navigate, toggleSave, isSaved, toggleCompare, isCompared } = useStayora();
  const [photoIndex, setPhotoIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState({});

  const pgId = pg._id;
  const saved = isSaved(pgId);
  const compared = isCompared(pgId);
  const photos = pg.photos || [];
  const activePhoto = photos[photoIndex];
  const photoUrl = resolveImageUrl(activePhoto?.url);
  const showPhoto = Boolean(photoUrl) && !failedUrls[photoUrl];

  const verificationLabel =
    VERIFICATION_LABELS[pg.verificationStatus] || 'Pending Review';

  const hasCoords =
    typeof pg.location?.lat === 'number' && typeof pg.location?.lng === 'number';

  const sharingSummary = pg.sharingTypes?.length
    ? pg.sharingTypes.join(', ')
    : 'Not provided';

  const amenitiesSummary = pg.amenities?.length
    ? pg.amenities.length > 3
      ? `${pg.amenities.slice(0, 3).join(', ')} +${pg.amenities.length - 3}`
      : pg.amenities.join(', ')
    : 'Not provided';

  function stepPhoto(delta) {
    if (photos.length <= 1) return;
    setPhotoIndex((prev) => (prev + delta + photos.length) % photos.length);
  }

  return (
    <article className={`pg-card ${isFocused ? 'is-focused' : ''}`}>
      <div className="pg-card-media">
        {showPhoto ? (
          <img
            src={photoUrl}
            alt={`${pg.name} in ${pg.locality || 'Bengaluru'}`}
            loading="lazy"
            decoding="async"
            onError={() =>
              setFailedUrls((prev) => ({ ...prev, [photoUrl]: true }))
            }
          />
        ) : (
          <div
            className="pg-card-placeholder"
            role="img"
            aria-label={`No photo provided for ${pg.name}`}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 10.5L12 4L20 10.5V20H14.5V14H9.5V20H4V10.5Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            <span>Photo: Not provided</span>
          </div>
        )}

        <span className={`verification-badge status-${pg.verificationStatus}`}>
          {verificationLabel}
        </span>

        <button
          type="button"
          className={`save-button ${saved ? 'is-saved' : ''}`}
          onClick={() => toggleSave(pgId)}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${pg.name} from shortlist` : `Save ${pg.name} to shortlist`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M6.5 4.5H17.5C18.05 4.5 18.5 4.95 18.5 5.5V20L12 16L5.5 20V5.5C5.5 4.95 5.95 4.5 6.5 4.5Z"
              fill={saved ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {photos.length > 1 && showPhoto && (
          <>
            <button
              type="button"
              className="carousel-btn carousel-prev"
              onClick={() => stepPhoto(-1)}
              aria-label="Previous photo"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M15 18L9 12L15 6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <button
              type="button"
              className="carousel-btn carousel-next"
              onClick={() => stepPhoto(1)}
              aria-label="Next photo"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M9 18L15 12L9 6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </>
        )}

        {showPhoto && photos.length > 0 && (
          <span className="photo-count-badge">
            {photoIndex + 1} / {photos.length} photos
          </span>
        )}
      </div>

      <div className="pg-card-body">
        <div className="pg-card-top">
          <div className="pg-price-block">
            {typeof pg.monthlyRent === 'number' ? (
              <div className="pg-price">
                <span className="pg-price-amount">
                  ₹{pg.monthlyRent.toLocaleString('en-IN')}
                </span>
                <span className="pg-price-unit">onwards / month</span>
              </div>
            ) : (
              <span className="pg-price-missing">Rent: Not provided</span>
            )}
          </div>

          <div className="pg-top-badges">
            {pg.genderType && pg.genderType !== 'Not specified' && (
              <span className="gender-pill">{pg.genderType}</span>
            )}
            <span className="locality-pill">
              {pg.locality || 'Not provided'}
              {pg.city && pg.locality !== pg.city ? `, ${pg.city}` : ''}
              {typeof pg.distanceKm === 'number' ? ` (${pg.distanceKm} km)` : ''}
            </span>
            <span className="rating-badge">
              {pg.reviewCount > 0 && pg.ratingAverage !== null
                ? `${pg.ratingAverage.toFixed(1)} / 5 (${pg.reviewCount})`
                : 'No reviews yet'}
            </span>
          </div>
        </div>

        <h3 className="pg-title">
          <button
            type="button"
            className="pg-title-button"
            onClick={() => navigate(`/pg/${pgId}`)}
          >
            {pg.name}
          </button>
        </h3>

        <p className="pg-address">{pg.address || 'Not provided'}</p>

        <dl className="pg-specs-grid">
          <div className="pg-spec-cell">
            <dt>Sharing</dt>
            <dd>{sharingSummary}</dd>
          </div>
          <div className="pg-spec-cell">
            <dt>Amenities</dt>
            <dd>{amenitiesSummary}</dd>
          </div>
          <div className="pg-spec-cell">
            <dt>Source</dt>
            <dd>{pg.sourceName || 'Not provided'}</dd>
          </div>
        </dl>

        <div className="pg-card-footer">
          <div className="pg-card-actions">
            <button
              type="button"
              className="pg-detail-cta"
              onClick={() => navigate(`/pg/${pgId}`)}
            >
              View details
            </button>

            <button
              type="button"
              className={`pg-compare-btn ${compared ? 'is-selected' : ''}`}
              onClick={() => toggleCompare(pgId)}
              aria-pressed={compared}
              aria-label={
                compared
                  ? `Remove ${pg.name} from comparison`
                  : `Add ${pg.name} to comparison`
              }
            >
              {compared ? 'Compared ✓' : 'Compare'}
            </button>

            {onFocusMap && hasCoords && (
              <button
                type="button"
                className="pg-map-btn"
                onClick={() => onFocusMap(pgId)}
              >
                Show on map
              </button>
            )}
          </div>

          {pg.contactPhone && pg.contactPhone !== 'Not provided' ? (
            <a
              href={`tel:${pg.contactPhone.replace(/\s+/g, '')}`}
              className="pg-phone-link"
            >
              {pg.contactPhone}
            </a>
          ) : (
            <span className="pg-phone-missing">Phone: Not provided</span>
          )}
        </div>
      </div>
    </article>
  );
}
