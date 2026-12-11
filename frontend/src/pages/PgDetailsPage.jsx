import { useEffect, useState } from 'react';
import PgMap from '../components/PgMap.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import {
  createStudentBooking,
  fetchPgById,
  fetchPgReviews,
  resolveImageUrl,
  submitPgReview,
  submitVisitInquiry,
} from '../services/pgService.js';
import './PgDetailsPage.css';

const VERIFICATION_TEXT = {
  verified: 'Verified',
  osm_community: 'OpenStreetMap community record',
  pending_review: 'Owner submitted (pending review)',
};

function getTomorrowIso() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

function formatGenderBadge(genderType) {
  if (genderType === 'Boys') return 'For Boys PG';
  if (genderType === 'Girls') return 'For Girls PG';
  if (genderType === 'Co-living') return 'Co-Living PG';
  return 'PG Residence';
}

function buildWhatsappUrl(phone, pgName) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const text = encodeURIComponent(
    `Hello, I saw ${pgName} on Stayora and would like to know about room availability.`
  );
  return `https://wa.me/${normalized}?text=${text}`;
}

function StarRow({ rating, size = 16 }) {
  return (
    <span className="star-row" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill={star <= Math.round(rating) ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.75"
          aria-hidden="true"
          className={star <= Math.round(rating) ? 'star-filled' : 'star-empty'}
        >
          <path d="M12 2.5L14.9 8.4L21.4 9.3L16.7 13.9L17.8 20.4L12 17.3L6.2 20.4L7.3 13.9L2.6 9.3L9.1 8.4L12 2.5Z" />
        </svg>
      ))}
    </span>
  );
}

export default function PgDetailsPage({ pgId }) {
  const { user, token } = useAuth();
  const { navigate, isSaved, toggleSave } = useStayora();
  const [pg, setPg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeImage, setActiveImage] = useState(0);
  const [failedPhotos, setFailedPhotos] = useState({});
  const [copiedShare, setCopiedShare] = useState(false);

  // Visit inquiry state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState(getTomorrowIso);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  // Student booking state
  const [roomType, setRoomType] = useState('Single');
  const [moveInDate, setMoveInDate] = useState(getTomorrowIso);
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingConfirmation, setBookingConfirmation] = useState(null);

  // Public Google-style reviews state
  const [reviewSort, setReviewSort] = useState('newest');
  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name || '');
      setPhone((prev) => prev || user.phone || '');
      setReviewerName((prev) => prev || user.name || '');
    }
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    setConfirmation(null);
    setActiveImage(0);
    setFailedPhotos({});
    setCopiedShare(false);
    setReviewSort('newest');

    fetchPgById(pgId, controller.signal)
      .then((data) => {
        setPg(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setPg(null);
        setLoadError(err.message || 'Unable to load listing details.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [pgId]);

  async function handleSortReviews(nextSort) {
    setReviewSort(nextSort);
    if (!pg?._id) return;
    try {
      const res = await fetchPgReviews(pg._id, nextSort);
      setPg((prev) => ({
        ...prev,
        reviews: res.data || [],
        ratingBreakdown: res.ratingBreakdown || prev.ratingBreakdown,
      }));
    } catch {
      // Keep current list on transient sort error
    }
  }

  async function handleShare() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: pg?.name || 'Stayora PG', url });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // User dismissed share sheet
    }
  }

  if (loading) {
    return (
      <div className="container detail-loading">
        <p>Loading residence details…</p>
      </div>
    );
  }

  if (loadError || !pg) {
    return (
      <div className="container detail-loading">
        <h1>Listing unavailable</h1>
        <p>{loadError || 'This PG record could not be found in MongoDB.'}</p>
        <button type="button" className="back-button" onClick={() => navigate('/')}>
          Back to Bengaluru listings
        </button>
      </div>
    );
  }

  const photos = pg.photos || [];
  const currentPhoto = photos[activeImage];
  const currentPhotoUrl = resolveImageUrl(currentPhoto?.url);
  const currentPhotoFailed = Boolean(failedPhotos[activeImage]);
  const saved = isSaved(pg._id);
  const hasCoords =
    typeof pg.location?.lat === 'number' && typeof pg.location?.lng === 'number';
  const hasPhone = Boolean(pg.contactPhone && pg.contactPhone !== 'Not provided');
  const whatsappUrl = hasPhone ? buildWhatsappUrl(pg.contactPhone, pg.name) : null;

  const breakdown = pg.ratingBreakdown || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const totalReviews = pg.reviewCount || 0;

  const amenitiesSet = new Set((pg.amenities || []).map((a) => a.toLowerCase()));
  const hasMeals = Array.from(amenitiesSet).some((a) => a.includes('meal') || a.includes('food'));
  const hasLaundry = Array.from(amenitiesSet).some((a) => a.includes('wash') || a.includes('laundry'));
  const hasPower = Array.from(amenitiesSet).some((a) => a.includes('power') || a.includes('backup'));
  const hasWifi = Array.from(amenitiesSet).some((a) => a.includes('wi-fi') || a.includes('wifi'));

  async function handleInquirySubmit(e) {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || phone.trim().length < 8) {
      setFormError('Enter your full name and a valid contact number.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitVisitInquiry(
        {
          pgId: pg._id,
          name,
          phone,
          preferredDate,
          notes,
        },
        token
      );
      setConfirmation(result.inquiry);
    } catch (err) {
      setFormError(err.message || 'Unable to save visit inquiry right now.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBookingSubmit(e) {
    e.preventDefault();
    setBookingError('');
    setBookingSubmitting(true);
    try {
      const booking = await createStudentBooking(token, {
        pgId: pg._id,
        roomType,
        moveInDate,
        notes: bookingNotes,
      });
      setBookingConfirmation(booking);
      setBookingNotes('');
    } catch (err) {
      setBookingError(err.message || 'Unable to submit booking request.');
    } finally {
      setBookingSubmitting(false);
    }
  }

  async function handleReviewSubmit(e) {
    e.preventDefault();
    setReviewError('');
    if (!reviewerName.trim() || comment.trim().length < 5) {
      setReviewError('Enter your name and a review of at least 5 characters.');
      return;
    }

    setReviewSubmitting(true);
    try {
      const result = await submitPgReview(
        pg._id,
        {
          reviewerName: reviewerName.trim(),
          rating: Number(rating),
          comment: comment.trim(),
        },
        token
      );
      setPg((prev) => ({
        ...prev,
        ratingAverage: result.ratingAverage,
        reviewCount: result.reviewCount,
        ratingBreakdown: result.ratingBreakdown || prev.ratingBreakdown,
        reviews: [result.review, ...(prev.reviews || [])],
      }));
      setReviewerName('');
      setRating(5);
      setComment('');
      setReviewSort('newest');
    } catch (err) {
      setReviewError(err.message || 'Unable to post review.');
    } finally {
      setReviewSubmitting(false);
    }
  }

  return (
    <div className="container detail-page">
      <div className="detail-topbar">
        <button type="button" className="back-button" onClick={() => navigate('/')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M15 18L9 12L15 6"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>All Bengaluru listings</span>
        </button>

        <span className="source-status-pill">
          {VERIFICATION_TEXT[pg.verificationStatus] || 'Pending review'}
        </span>
      </div>

      <div className="detail-gallery">
        <div className="gallery-main">
          {currentPhotoUrl && !currentPhotoFailed ? (
            <img
              src={currentPhotoUrl}
              alt={`${pg.name} photo ${activeImage + 1}`}
              onError={() =>
                setFailedPhotos((prev) => ({ ...prev, [activeImage]: true }))
              }
            />
          ) : (
            <div className="gallery-placeholder">
              <p>Photos: Not provided (no owner or licensed photos uploaded yet).</p>
            </div>
          )}
        </div>

        {photos.length > 1 && (
          <div className="gallery-thumbs" role="group" aria-label="Property photos">
            {photos.map((photo, idx) => (
              <button
                key={`${photo.url}-${idx}`}
                type="button"
                className={`thumb-btn ${idx === activeImage ? 'is-active' : ''}`}
                onClick={() => setActiveImage(idx)}
                aria-label={`View photo ${idx + 1}`}
              >
                <img src={resolveImageUrl(photo.url)} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>

      {currentPhoto && !currentPhotoFailed && (
        <p className="photo-attribution">
          Photo license: {currentPhoto.license}, Attribution: {currentPhoto.attribution}
        </p>
      )}

      <div className="detail-columns">
        <div className="detail-content">
          <section className="detail-card detail-summary-card">
            <div className="summary-top-row">
              <span className="residency-chip">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M16 21V19C16 17.3 14.7 16 13 16H7C5.3 16 4 17.3 4 19V21M10 12C12.2 12 14 10.2 14 8C14 5.8 12.2 4 10 4C7.8 4 6 5.8 6 8C6 10.2 7.8 12 10 12Z"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                </svg>
                <span>{formatGenderBadge(pg.genderType)}</span>
              </span>

              <div className="summary-actions">
                <button
                  type="button"
                  className={`action-chip-btn ${saved ? 'is-saved' : ''}`}
                  onClick={() => toggleSave(pg._id)}
                  aria-pressed={saved}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M12 20.5C12 20.5 4 15.2 4 9.2C4 6.6 6 4.5 8.5 4.5C10 4.5 11.3 5.2 12 6.3C12.7 5.2 14 4.5 15.5 4.5C18 4.5 20 6.6 20 9.2C20 15.2 12 20.5 12 20.5Z"
                      fill={saved ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>{saved ? 'Saved' : 'Save'}</span>
                </button>

                <button type="button" className="action-chip-btn" onClick={handleShare}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M18 8C19.6569 8 21 6.65685 21 5C21 3.34315 19.6569 2 18 2C16.3431 2 15 3.34315 15 5C15 5.12548 15.0077 5.24917 15.0227 5.37061L8.08261 9.1965C7.54305 8.46836 6.67754 8 5.7 8C4.04315 8 2.7 9.34315 2.7 11C2.7 12.6569 4.04315 14 5.7 14C6.67754 14 7.54305 13.5316 8.08261 12.8035L15.0227 16.6294C15.0077 16.7508 15 16.8745 15 17C15 18.6569 16.3431 20 18 20C19.6569 20 21 18.6569 21 17C21 15.3431 19.6569 14 18 14C17.0225 14 16.157 14.4684 15.6174 15.1965L8.6773 11.3706C8.69232 11.2492 8.7 11.1255 8.7 11C8.7 10.8745 8.69232 10.7508 8.6773 10.6294L15.6174 6.8035C16.157 7.53164 17.0225 8 18 8Z"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <span>{copiedShare ? 'Copied' : 'Share'}</span>
                </button>
              </div>
            </div>

            <h1 className="detail-title">{pg.name}</h1>

            <p className="detail-address-row">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="address-pin-icon">
                <path
                  d="M12 21C12 21 19 14.7 19 9.5C19 5.6 15.9 2.5 12 2.5C8.1 2.5 5 5.6 5 9.5C5 14.7 12 21 12 21Z"
                  stroke="currentColor"
                  strokeWidth="1.75"
                />
                <circle cx="12" cy="9.5" r="2.5" stroke="currentColor" strokeWidth="1.75" />
              </svg>
              <span>
                {pg.locality !== 'Not provided' ? `${pg.locality}, ` : ''}
                {pg.address || 'Not provided'}
              </span>
            </p>

            <div className="summary-meta-footer">
              <div className="rating-pill">
                {totalReviews > 0 && pg.ratingAverage !== null ? (
                  <>
                    <StarRow rating={pg.ratingAverage} size={15} />
                    <span className="rating-score">{pg.ratingAverage.toFixed(1)}</span>
                    <span className="rating-count">
                      ({totalReviews} {totalReviews === 1 ? 'review' : 'reviews'})
                    </span>
                  </>
                ) : (
                  <span className="rating-count">No public reviews yet</span>
                )}
              </div>

              <span className="source-meta-text">
                Source:{' '}
                {pg.sourceUrl ? (
                  <a href={pg.sourceUrl} target="_blank" rel="noopener noreferrer" className="fact-link">
                    {pg.sourceName} ({pg.license})
                  </a>
                ) : (
                  `${pg.sourceName} (${pg.license})`
                )}
              </span>
            </div>
          </section>

          <section className="detail-card detail-highlights-card" aria-label="Property highlights">
            <div className="highlights-grid">
              <div className="highlight-cell">
                <span className="highlight-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M4 3V11C4 12.7 5.3 14 7 14V21M10 3V14M16 3V21M16 3C18.5 3 20 5 20 8C20 11 18.5 13 16 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                  </svg>
                </span>
                <div>
                  <span className="highlight-label">Food availability</span>
                  <strong className="highlight-value">{hasMeals ? 'Included' : 'Not provided'}</strong>
                </div>
              </div>

              <div className="highlight-cell">
                <span className="highlight-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <rect x="4" y="3" width="16" height="18" rx="2" stroke="currentColor" strokeWidth="1.75" />
                    <circle cx="12" cy="13" r="4" stroke="currentColor" strokeWidth="1.75" />
                  </svg>
                </span>
                <div>
                  <span className="highlight-label">Laundry</span>
                  <strong className="highlight-value">{hasLaundry ? 'Available' : 'Not provided'}</strong>
                </div>
              </div>

              <div className="highlight-cell">
                <span className="highlight-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M13 2L4 14H12L11 22L20 10H12L13 2Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
                  </svg>
                </span>
                <div>
                  <span className="highlight-label">Power backup</span>
                  <strong className="highlight-value">{hasPower ? 'Available' : 'Not provided'}</strong>
                </div>
              </div>

              <div className="highlight-cell">
                <span className="highlight-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M3 12V7C3 5.9 3.9 5 5 5H19C20.1 5 21 5.9 21 7V12M3 12H21M3 12V19M21 12V19M7 10V8M17 10V8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                  </svg>
                </span>
                <div>
                  <span className="highlight-label">Sharing options</span>
                  <strong className="highlight-value">
                    {pg.sharingTypes?.length ? pg.sharingTypes.join(', ') : 'Not provided'}
                  </strong>
                </div>
              </div>

              <div className="highlight-cell">
                <span className="highlight-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M12 3V21M16.5 7.5C16.5 5.8 14.5 4.5 12 4.5C9.5 4.5 7.5 5.8 7.5 7.5C7.5 9.2 9.5 10.5 12 10.5C14.5 10.5 16.5 11.8 16.5 13.5C16.5 15.2 14.5 16.5 12 16.5C9.5 16.5 7.5 15.2 7.5 13.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                  </svg>
                </span>
                <div>
                  <span className="highlight-label">Security deposit</span>
                  <strong className="highlight-value">
                    {typeof pg.securityDeposit === 'number'
                      ? `₹${pg.securityDeposit.toLocaleString('en-IN')}`
                      : 'Not provided'}
                  </strong>
                </div>
              </div>

              <div className="highlight-cell">
                <span className="highlight-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M5 12.5C8.9 8.6 15.1 8.6 19 12.5M8.5 16C10.4 14.1 13.6 14.1 15.5 16M12 19.5H12.01" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                  </svg>
                </span>
                <div>
                  <span className="highlight-label">High-speed Wi-Fi</span>
                  <strong className="highlight-value">{hasWifi ? 'Available' : 'Not provided'}</strong>
                </div>
              </div>
            </div>
          </section>

          <section className="detail-card">
            <h2>All amenities &amp; location</h2>
            {pg.amenities?.length ? (
              <ul className="plain-list two-col">
                {pg.amenities.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="detail-description">Amenities: Not provided</p>
            )}

            <div className="map-section-wrap">
              <h3>Location on Google Maps</h3>
              {hasCoords ? (
                <>
                  <PgMap
                    lat={pg.location.lat}
                    lng={pg.location.lng}
                    title={`Google Maps location for ${pg.name}`}
                    height="280px"
                  />
                  <div className="external-links">
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${pg.location.lat},${pg.location.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="external-link-btn"
                    >
                      Open in Google Maps
                    </a>
                    {pg.website && (
                      <a
                        href={pg.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="external-link-btn"
                      >
                        Property website
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <p className="detail-description">Map coordinates: Not provided</p>
              )}
            </div>
          </section>

          <section className="detail-card">
            <div className="reviews-header-row">
              <h2>Public ratings &amp; reviews</h2>
              {totalReviews > 0 && (
                <label className="review-sort-label" htmlFor="review-sort">
                  <span>Sort</span>
                  <select
                    id="review-sort"
                    value={reviewSort}
                    onChange={(e) => handleSortReviews(e.target.value)}
                    className="review-sort-select"
                  >
                    <option value="newest">Newest</option>
                    <option value="highest">Highest rating</option>
                    <option value="lowest">Lowest rating</option>
                  </select>
                </label>
              )}
            </div>

            <div className="google-rating-summary">
              <div className="rating-overview-score">
                <span className="rating-big-number">
                  {totalReviews > 0 && pg.ratingAverage !== null
                    ? pg.ratingAverage.toFixed(1)
                    : '0.0'}
                </span>
                <StarRow rating={pg.ratingAverage || 0} size={18} />
                <span className="rating-total-count">
                  {totalReviews} {totalReviews === 1 ? 'public review' : 'public reviews'}
                </span>
              </div>

              <div className="rating-bars" aria-label="Rating breakdown">
                {[5, 4, 3, 2, 1].map((starLevel) => {
                  const starCount = breakdown[starLevel] || 0;
                  const pct = totalReviews > 0 ? Math.round((starCount / totalReviews) * 100) : 0;
                  return (
                    <div key={starLevel} className="rating-bar-row">
                      <span className="rating-bar-label">{starLevel}</span>
                      <div className="rating-bar-track" aria-hidden="true">
                        <div
                          className="rating-bar-fill"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="rating-bar-count">{starCount}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <form className="review-form" onSubmit={handleReviewSubmit} noValidate>
              <div className="review-form-top">
                <label className="form-group" htmlFor="reviewer-name">
                  <span>Your name</span>
                  <input
                    id="reviewer-name"
                    type="text"
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="Karthik Rao"
                    required
                  />
                </label>

                <div className="form-group">
                  <span>Your rating</span>
                  <div className="star-picker" role="group" aria-label="Select star rating">
                    {[1, 2, 3, 4, 5].map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        className={`star-pick-btn ${starVal <= rating ? 'is-active' : ''}`}
                        onClick={() => setRating(starVal)}
                        aria-pressed={starVal <= rating}
                        aria-label={`${starVal} ${starVal === 1 ? 'star' : 'stars'}`}
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill={starVal <= rating ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                          <path d="M12 2.5L14.9 8.4L21.4 9.3L16.7 13.9L17.8 20.4L12 17.3L6.2 20.4L7.3 13.9L2.6 9.3L9.1 8.4L12 2.5Z" />
                        </svg>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <label className="form-group" htmlFor="review-comment">
                <span>Share details of your experience</span>
                <textarea
                  id="review-comment"
                  rows="3"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share honest feedback about rooms, cleanliness, food, or management."
                  required
                />
              </label>

              {reviewError && <p className="form-error">{reviewError}</p>}

              <button type="submit" className="secondary-btn" disabled={reviewSubmitting}>
                {reviewSubmitting ? 'Posting review…' : 'Post public review'}
              </button>
            </form>

            {pg.reviews?.length ? (
              <ul className="reviews-list">
                {pg.reviews.map((rev) => {
                  const initial = (rev.reviewerName || 'U').trim().charAt(0).toUpperCase();
                  return (
                    <li key={rev._id} className="review-item">
                      <div className="review-item-head">
                        <div className="reviewer-identity">
                          <span className="reviewer-avatar" aria-hidden="true">
                            {initial}
                          </span>
                          <div>
                            <strong>{rev.reviewerName}</strong>
                            <span className="review-date">
                              {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                        </div>
                        <StarRow rating={rev.rating} size={14} />
                      </div>
                      <p className="review-body">{rev.comment}</p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="detail-description">
                No public reviews yet. Be the first resident or visitor to share a review.
              </p>
            )}
          </section>
        </div>

        <aside className="booking-sidebar">
          <div className="price-highlight-card">
            <span className="price-highlight-label">Starting from</span>
            {typeof pg.monthlyRent === 'number' ? (
              <p className="price-highlight-value">
                ₹{pg.monthlyRent.toLocaleString('en-IN')}
                <span>/month</span>
              </p>
            ) : (
              <p className="price-highlight-missing">Rent: Not provided</p>
            )}
            {pg.totalBeds > 0 && (
              <span className="price-highlight-label">
                {pg.availableBeds ?? 0} of {pg.totalBeds} beds available
              </span>
            )}
            <button
              type="button"
              className="calc-total-btn"
              onClick={() => navigate(`/calculator?pgId=${encodeURIComponent(pg._id)}`)}
            >
              Calculate Total Cost
            </button>
          </div>

          <div className="booking-card">
            {user?.role === 'student' ? (
              bookingConfirmation ? (
                <div className="booking-success" role="status">
                  <h3>Booking request sent</h3>
                  <p>
                    Reference <strong>{bookingConfirmation.referenceId}</strong> ({bookingConfirmation.roomType} room, move-in {bookingConfirmation.moveInDate}) has been sent to the PG owner.
                  </p>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => navigate('/student')}
                  >
                    Track in Student Dashboard
                  </button>
                </div>
              ) : (
                <form className="booking-form" onSubmit={handleBookingSubmit}>
                  <h3>Request bed booking</h3>
                  <label className="form-group" htmlFor="booking-room-type">
                    <span>Room sharing</span>
                    <select
                      id="booking-room-type"
                      value={roomType}
                      onChange={(e) => setRoomType(e.target.value)}
                    >
                      <option value="Single">Single</option>
                      <option value="Double">Double</option>
                      <option value="Triple">Triple</option>
                    </select>
                  </label>
                  <label className="form-group" htmlFor="booking-move-in">
                    <span>Expected move-in date</span>
                    <input
                      id="booking-move-in"
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      value={moveInDate}
                      onChange={(e) => setMoveInDate(e.target.value)}
                      required
                    />
                  </label>
                  <label className="form-group" htmlFor="booking-notes">
                    <span>Notes for owner (optional)</span>
                    <input
                      id="booking-notes"
                      type="text"
                      value={bookingNotes}
                      onChange={(e) => setBookingNotes(e.target.value)}
                      placeholder="Course, workplace, or preference"
                    />
                  </label>
                  {bookingError && <p className="form-error">{bookingError}</p>}
                  <button type="submit" className="primary-btn" disabled={bookingSubmitting}>
                    {bookingSubmitting ? 'Sending request...' : 'Request booking'}
                  </button>
                </form>
              )
            ) : (
              <div className="booking-form">
                <h3>Book a bed at this PG</h3>
                <p className="contact-missing-note">
                  {user
                    ? `Signed in as ${user.role}. Only student accounts can submit bed booking requests.`
                    : 'Sign in with a student account to send a booking request to the PG owner.'}
                </p>
                {!user && (
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => navigate('/auth?role=student')}
                  >
                    Sign in as Student
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="owner-contact-card">
            <div className="owner-contact-head">
              <span className="owner-lock-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M22 16.9V19.9C22 21 21.1 21.9 20 21.9C11.2 21.4 2.6 12.8 2.1 4C2.1 2.9 3 2 4.1 2H7.1C8 2 8.8 2.6 9 3.5L9.7 6.5C9.9 7.2 9.6 8 9 8.5L7.4 9.7C8.8 12.6 11.4 15.2 14.3 16.6L15.5 15C16 14.4 16.8 14.1 17.5 14.3L20.5 15C21.4 15.2 22 16 22 16.9Z"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <div>
                <h3>Contact PG Owner</h3>
                <p>
                  {pg.ownerName && pg.ownerName !== 'Not provided'
                    ? `${pg.ownerName}${hasPhone ? `, ${pg.contactPhone}` : ''}`
                    : hasPhone
                    ? pg.contactPhone
                    : 'Phone number not listed'}
                </p>
              </div>
            </div>

            <div className="owner-cta-stack">
              {hasPhone ? (
                <a
                  href={`tel:${pg.contactPhone.replace(/\s+/g, '')}`}
                  className="call-owner-btn"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M22 16.9V19.9C22 21 21.1 21.9 20 21.9C11.2 21.4 2.6 12.8 2.1 4C2.1 2.9 3 2 4.1 2H7.1C8 2 8.8 2.6 9 3.5L9.7 6.5C9.9 7.2 9.6 8 9 8.5L7.4 9.7C8.8 12.6 11.4 15.2 14.3 16.6L15.5 15C16 14.4 16.8 14.1 17.5 14.3L20.5 15C21.4 15.2 22 16 22 16.9Z"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Call Property Owner</span>
                </a>
              ) : (
                <span className="contact-missing-note">Phone number: Not provided</span>
              )}

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="whatsapp-owner-btn"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M21 11.5C21 16.2 17 20 12 20C10.4 20 8.9 19.6 7.6 18.9L3 20L4.2 15.8C3.4 14.5 3 13 3 11.5C3 6.8 7 3 12 3C17 3 21 6.8 21 11.5Z"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Message on WhatsApp</span>
                </a>
              )}
            </div>
          </div>

          <div className="booking-card">
            {confirmation ? (
              <div className="booking-success" role="status">
                <h3>Visit inquiry saved</h3>
                <p>
                  Reference <strong>{confirmation.referenceId}</strong> for{' '}
                  <strong>{pg.name}</strong> on {confirmation.preferredDate}.
                </p>
                {hasPhone && (
                  <p className="success-note">Listed phone: {pg.contactPhone}</p>
                )}
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setConfirmation(null)}
                >
                  Submit another request
                </button>
              </div>
            ) : (
              <form className="booking-form" onSubmit={handleInquirySubmit} noValidate>
                <h3>Log a visit inquiry</h3>

                <label className="form-group" htmlFor="visit-date">
                  <span>Preferred visit date</span>
                  <input
                    id="visit-date"
                    type="date"
                    min={new Date().toISOString().split('T')[0]}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    required
                  />
                </label>

                <label className="form-group" htmlFor="visitor-name">
                  <span>Your full name</span>
                  <input
                    id="visitor-name"
                    type="text"
                    placeholder="Ananya Sharma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>

                <label className="form-group" htmlFor="visitor-phone">
                  <span>Phone number</span>
                  <input
                    id="visitor-phone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </label>

                <label className="form-group" htmlFor="visit-notes">
                  <span>Notes (optional)</span>
                  <textarea
                    id="visit-notes"
                    rows="2"
                    placeholder="Preferred visit time"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>

                {formError && <p className="form-error">{formError}</p>}

                <button type="submit" className="primary-btn" disabled={submitting}>
                  {submitting ? 'Saving inquiry…' : 'Save visit inquiry'}
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
