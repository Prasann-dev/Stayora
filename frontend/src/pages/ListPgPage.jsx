import { useEffect, useMemo, useRef, useState } from 'react';
import PgMap from '../components/PgMap.jsx';
import RoleGuardNotice from '../components/RoleGuardNotice.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import { submitOwnerPgListing } from '../services/pgService.js';
import {
  BENGALURU_AREAS,
  BENGALURU_LOCALITIES,
  getAreaCoords,
} from '../utils/bengaluruAreas.js';
import { parseCoordinatesText } from '../utils/formatters.js';
import './ListPgPage.css';

const SHARING_OPTIONS = ['Single', 'Double', 'Triple'];
const AMENITY_OPTIONS = [
  'Wi-Fi',
  'Meals included',
  'Housekeeping',
  'Washing machine',
  'Power backup',
  'CCTV / Security',
];

const DRAFT_KEY = 'stayora_list_pg_draft';

const STEPS = [
  { id: 1, label: 'Property Details' },
  { id: 2, label: 'Rent & Room Options' },
  { id: 3, label: 'Amenities & Facilities' },
  { id: 4, label: 'Media & Documents' },
  { id: 5, label: 'Review & Publish' },
];

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function readDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function ListPgPage() {
  const { user, token, authLoading } = useAuth();
  const { navigate } = useStayora();
  const initialDraft = useMemo(readDraft, []);

  const [activeStep, setActiveStep] = useState(1);
  const [name, setName] = useState(() => initialDraft?.name || '');
  const [city] = useState('Bengaluru');
  const [locality, setLocality] = useState(() => initialDraft?.locality || 'Indiranagar');
  const [address, setAddress] = useState(() => initialDraft?.address || '');
  const [latInput, setLatInput] = useState(() => initialDraft?.latInput || '');
  const [lngInput, setLngInput] = useState(() => initialDraft?.lngInput || '');
  const [monthlyRent, setMonthlyRent] = useState(() => initialDraft?.monthlyRent || '');
  const [securityDeposit, setSecurityDeposit] = useState(() => initialDraft?.securityDeposit || '');
  const [sharingTypes, setSharingTypes] = useState(() =>
    Array.isArray(initialDraft?.sharingTypes) ? initialDraft.sharingTypes : []
  );
  const [genderType, setGenderType] = useState(() => initialDraft?.genderType || 'Co-living');
  const [amenities, setAmenities] = useState(() =>
    Array.isArray(initialDraft?.amenities) ? initialDraft.amenities : []
  );
  const [ownerName, setOwnerName] = useState(() => initialDraft?.ownerName || '');
  const [contactPhone, setContactPhone] = useState(() => initialDraft?.contactPhone || '');
  const [contactEmail, setContactEmail] = useState(() => initialDraft?.contactEmail || '');
  const [docTitle, setDocTitle] = useState(() => initialDraft?.docTitle || '');
  const [docUrl, setDocUrl] = useState(() => initialDraft?.docUrl || '');
  const [photos, setPhotos] = useState([]);
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [photoLicense, setPhotoLicense] = useState('owner-granted');
  const [photoAttribution, setPhotoAttribution] = useState('');
  const [permissionGranted, setPermissionGranted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [findingCoords, setFindingCoords] = useState(false);
  const [coordHint, setCoordHint] = useState('');
  const [error, setError] = useState('');
  const [createdPg, setCreatedPg] = useState(null);

  const sectionRefs = useRef({});

  useEffect(() => {
    if (user?.role === 'owner') {
      setOwnerName((prev) => prev || user.name || '');
      setContactPhone((prev) => prev || user.phone || '');
      setContactEmail((prev) => prev || user.email || '');
    }
  }, [user]);

  useEffect(() => {
    if (createdPg) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          name,
          locality,
          address,
          latInput,
          lngInput,
          monthlyRent,
          securityDeposit,
          sharingTypes,
          genderType,
          amenities,
          ownerName,
          contactPhone,
          contactEmail,
          docTitle,
          docUrl,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    createdPg,
    name,
    locality,
    address,
    latInput,
    lngInput,
    monthlyRent,
    securityDeposit,
    sharingTypes,
    genderType,
    amenities,
    ownerName,
    contactPhone,
    contactEmail,
    docTitle,
    docUrl,
  ]);

  function toggleValue(list, setter, value) {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }

  function jumpToStep(stepId) {
    setActiveStep(stepId);
    const el = sectionRefs.current[stepId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleCoordinateInput(field, rawValue) {
    setCoordHint('');
    const parsed = parseCoordinatesText(rawValue);
    if (parsed) {
      setLatInput(String(parsed.lat));
      setLngInput(String(parsed.lng));
      setCoordHint('Extracted latitude & longitude from pasted coordinates or Google Maps link.');
      return;
    }
    if (field === 'lat') setLatInput(rawValue);
    else setLngInput(rawValue);
  }

  async function handleFindCoordinates() {
    setError('');
    setCoordHint('');
    const searchParts = [address.trim(), locality.trim(), 'Bengaluru, Karnataka, India'].filter(Boolean);
    if (searchParts.length < 2 && !locality.trim()) {
      setCoordHint('Enter a neighborhood or street address first.');
      return;
    }

    setFindingCoords(true);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const query = searchParts.join(', ');
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`,
        { signal: controller.signal }
      );
      clearTimeout(timer);

      if (res.ok) {
        const matches = await res.json();
        if (Array.isArray(matches) && matches.length > 0) {
          const lat = Number(matches[0].lat);
          const lng = Number(matches[0].lon);
          if (
            Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            lat >= 12.6 &&
            lat <= 13.3 &&
            lng >= 77.2 &&
            lng <= 77.95
          ) {
            setLatInput(lat.toFixed(6));
            setLngInput(lng.toFixed(6));
            setCoordHint(`Coordinates found for ${address.trim() ? address.trim() : locality.trim()}.`);
            return;
          }
        }
      }
    } catch {
      // Fall back to verified locality center coordinates when offline or unmatched
    } finally {
      setFindingCoords(false);
    }

    const fallback = getAreaCoords(locality);
    setLatInput(String(fallback.lat));
    setLngInput(String(fallback.lng));
    setCoordHint(
      `Applied center coordinates for ${locality.trim() || 'Bengaluru'}. Use GPS or paste a Google Maps link to fine-tune.`
    );
  }

  function handleUseGps() {
    setError('');
    setCoordHint('');
    if (!navigator.geolocation) {
      setCoordHint('Browser GPS is unavailable. Click Find coordinates or paste a Google Maps link.');
      return;
    }
    setFindingCoords(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatInput(pos.coords.latitude.toFixed(6));
        setLngInput(pos.coords.longitude.toFixed(6));
        setCoordHint('Captured your current GPS coordinates.');
        setFindingCoords(false);
      },
      () => {
        setCoordHint('Location permission denied. Click Find coordinates for address lookup instead.');
        setFindingCoords(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function handleFileSelect(e) {
    setError('');
    const files = Array.from(e.target.files || []);
    if (photos.length + files.length > 5) {
      setError('You can attach up to 5 photos per listing.');
      return;
    }

    try {
      const encoded = await Promise.all(
        files.map(async (file) => ({
          dataUrl: await readFileAsDataUrl(file),
          filename: file.name,
          license: 'owner-granted',
          attribution: ownerName.trim() || 'Property owner',
          permissionConfirmed: true,
        }))
      );
      setPhotos((prev) => [...prev, ...encoded]);
      e.target.value = '';
    } catch (readErr) {
      setError(readErr.message);
    }
  }

  function addLicensedPhotoUrl() {
    setError('');
    const url = photoUrlInput.trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      setError('Enter a valid http:// or https:// image URL.');
      return;
    }
    if (photos.length >= 5) {
      setError('You can attach up to 5 photos per listing.');
      return;
    }

    setPhotos((prev) => [
      ...prev,
      {
        url,
        license: photoLicense,
        attribution: photoAttribution.trim() || ownerName.trim() || 'Property owner',
        permissionConfirmed: true,
      },
    ]);
    setPhotoUrlInput('');
    setPhotoAttribution('');
  }

  function removePhoto(index) {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e) {
    if (e) e.preventDefault();
    setError('');

    if (!name.trim() || !address.trim() || !ownerName.trim() || contactPhone.trim().length < 8) {
      setError(
        'Please complete PG name, street address, owner name, and a valid contact phone number.'
      );
      return;
    }
    if (!permissionGranted) {
      setError(
        'Please confirm that you own or have explicit permission to submit this PG listing.'
      );
      return;
    }

    const latNum = latInput.trim() === '' ? null : Number(latInput);
    const lngNum = lngInput.trim() === '' ? null : Number(lngInput);
    if (
      (latNum !== null && !Number.isFinite(latNum)) ||
      (lngNum !== null && !Number.isFinite(lngNum))
    ) {
      setError('Latitude and longitude must be valid numbers.');
      return;
    }
    if ((latNum !== null) !== (lngNum !== null)) {
      setError('Provide both latitude and longitude, or leave both blank.');
      return;
    }
    if (latNum !== null && (latNum < 6 || latNum > 38 || lngNum < 68 || lngNum > 98)) {
      setError('Coordinates must fall within India.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitOwnerPgListing(
        {
          name: name.trim(),
          city: city.trim(),
          locality: locality.trim(),
          address: address.trim(),
          location: { lat: latNum, lng: lngNum },
          monthlyRent: monthlyRent === '' ? null : Number(monthlyRent),
          securityDeposit: securityDeposit === '' ? null : Number(securityDeposit),
          sharingTypes,
          genderType,
          amenities,
          ownerName: ownerName.trim(),
          contactPhone: contactPhone.trim(),
          contactEmail: contactEmail.trim() || null,
          documents: docUrl.trim()
            ? [
                {
                  title: docTitle.trim() || 'Verification Document',
                  url: docUrl.trim(),
                  verified: false,
                },
              ]
            : [],
          photos: photos.map((p) => ({
            url: p.url,
            dataUrl: p.dataUrl,
            license: p.license,
            attribution: p.attribution,
            permissionConfirmed: true,
          })),
          permissionGranted: true,
        },
        token
      );
      localStorage.removeItem(DRAFT_KEY);
      setCreatedPg(created);
    } catch (err) {
      setError(err.message || 'Unable to submit listing.');
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) {
    return (
      <div className="container list-pg-page">
        <p>Checking owner credentials...</p>
      </div>
    );
  }

  if (!user || user.role !== 'owner') {
    return (
      <RoleGuardNotice
        requiredRole="owner"
        title="PG Owner account required"
        description="Sign in or register as a PG Owner to submit new PG properties for Stayora admin verification."
      />
    );
  }

  if (createdPg) {
    return (
      <div className="container list-pg-page">
        <div className="submission-success" role="status">
          <h1>Submitted for admin review</h1>
          <p>
            <strong>{createdPg.name}</strong> ({createdPg.locality}) has been sent to the Stayora admin team. Once approved, it will appear on the public Bengaluru directory.
          </p>
          <div className="success-actions">
            <button
              type="button"
              className="primary-submit-btn"
              onClick={() => navigate('/')}
            >
              Back to directory
            </button>
            <button
              type="button"
              className="secondary-action-btn"
              onClick={() => {
                setCreatedPg(null);
                setActiveStep(1);
                setName('');
                setAddress('');
                setLatInput('');
                setLngInput('');
                setCoordHint('');
                setPhotos([]);
                setPermissionGranted(false);
              }}
            >
              Submit another PG
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hasCoords =
    latInput.trim() !== '' &&
    lngInput.trim() !== '' &&
    Number.isFinite(Number(latInput)) &&
    Number.isFinite(Number(lngInput));

  const stepDone = {
    1: Boolean(name.trim() && locality.trim() && address.trim()),
    2: Boolean(monthlyRent !== '' || sharingTypes.length > 0),
    3: Boolean(amenities.length > 0 && ownerName.trim() && contactPhone.trim().length >= 8),
    4: Boolean(photos.length > 0 || docUrl.trim()),
    5: Boolean(permissionGranted),
  };

  const completedChecks = [
    Boolean(name.trim()),
    Boolean(locality.trim()),
    Boolean(address.trim()),
    monthlyRent !== '',
    sharingTypes.length > 0,
    amenities.length > 0,
    Boolean(ownerName.trim() && contactPhone.trim().length >= 8),
    photos.length > 0 || Boolean(docUrl.trim()),
    permissionGranted,
  ];
  const completeness = Math.round(
    (completedChecks.filter(Boolean).length / completedChecks.length) * 100
  );

  const areaMatch = BENGALURU_LOCALITIES.find(
    (a) => a.name.toLowerCase() === locality.trim().toLowerCase()
  );
  const previewThumb =
    photos[0]?.dataUrl ||
    photos[0]?.url ||
    areaMatch?.image ||
    BENGALURU_LOCALITIES[0].image;

  return (
    <div className="container create-pg-shell">
      <aside className="create-pg-sidebar" aria-label="Create PG Listing steps">
        <div className="sidebar-brand-title">Create PG Listing</div>

        <ol className="stepper-list">
          {STEPS.map((step) => {
            const done = stepDone[step.id];
            const isCurrent = activeStep === step.id;
            const statusText = done
              ? 'Completed'
              : isCurrent
              ? 'In Progress'
              : 'Upcoming';

            return (
              <li
                key={step.id}
                className={`stepper-item ${isCurrent ? 'is-current' : ''} ${
                  done ? 'is-done' : ''
                }`}
              >
                <button
                  type="button"
                  className="stepper-btn"
                  onClick={() => jumpToStep(step.id)}
                >
                  <span className="stepper-indicator" aria-hidden="true">
                    {done ? '✓' : step.id}
                  </span>
                  <span className="stepper-text">
                    <strong>{step.label}</strong>
                    <span
                      className={`stepper-status ${
                        isCurrent ? 'badge-progress' : done ? 'badge-done' : 'badge-upcoming'
                      }`}
                    >
                      {statusText}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="sidebar-preview-box">
          <div className="sidebar-preview-heading">Listing Preview &amp; Tips</div>
          <div className="sidebar-preview-card">
            <img src={previewThumb} alt="" className="sidebar-preview-img" />
            <div className="sidebar-preview-meta">
              <strong>
                {name.trim() || 'Shanti Nilaya Ladies PG'} • {city}
              </strong>
              <span>
                {locality || 'Indiranagar'}, {genderType === 'Not specified' ? 'PG' : `${genderType} PG`}
              </span>
              <span className={`coords-pill ${hasCoords ? 'is-live' : ''}`}>
                {hasCoords ? 'Live coordinates' : 'Add map pin'}
              </span>
            </div>
          </div>

          <div className="completeness-row">
            <span className="completeness-ring" aria-hidden="true">
              {completeness}%
            </span>
            <span>Listing Completeness: {completeness}%</span>
          </div>
        </div>
      </aside>

      <div className="create-pg-main">
        <form className="create-pg-form" onSubmit={handleSubmit} noValidate>
          <section
            ref={(el) => {
              sectionRefs.current[1] = el;
            }}
            className="wizard-section-card"
            onFocus={() => setActiveStep(1)}
          >
            <div className="wizard-card-head">
              <div>
                <div className="wizard-title-row">
                  <h2>Property Details</h2>
                  <span className="section-pill">Section 1 of 5</span>
                </div>
                <p>Tell us about your Bengaluru property location</p>
              </div>
            </div>

            <div className="form-grid-three">
              <label className="wizard-field" htmlFor="pg-name">
                <span>PG / Residence name *</span>
                <div className="input-icon-wrap">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M4 21V7L12 3L20 7V21H14V14H10V21H4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                  </svg>
                  <input
                    id="pg-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Example: Shanti Nilaya Ladies PG"
                    required
                  />
                </div>
              </label>

              <label className="wizard-field" htmlFor="pg-city">
                <span>City *</span>
                <div className="input-icon-wrap is-readonly">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 21C12 21 19 14.7 19 9.5C19 5.6 15.9 2.5 12 2.5C8.1 2.5 5 5.6 5 9.5C5 14.7 12 21 12 21Z" stroke="currentColor" strokeWidth="1.6" />
                    <circle cx="12" cy="9.5" r="2.2" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                  <input id="pg-city" type="text" value="Bengaluru" readOnly />
                  <span className="inline-tag">Verified</span>
                </div>
              </label>

              <label className="wizard-field" htmlFor="pg-locality">
                <span>Neighborhood / locality *</span>
                <div className="input-icon-wrap">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 21C12 21 19 14.7 19 9.5C19 5.6 15.9 2.5 12 2.5C8.1 2.5 5 5.6 5 9.5C5 14.7 12 21 12 21Z" stroke="currentColor" strokeWidth="1.6" />
                    <circle cx="12" cy="9.5" r="2.2" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                  <input
                    id="pg-locality"
                    type="text"
                    list="bengaluru-area-suggestions"
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    required
                  />
                </div>
                <datalist id="bengaluru-area-suggestions">
                  {BENGALURU_AREAS.filter((a) => a !== 'All Bengaluru').map((area) => (
                    <option key={area} value={area} />
                  ))}
                </datalist>
              </label>
            </div>

            <label className="wizard-field" htmlFor="pg-address">
              <span>Street address *</span>
              <input
                id="pg-address"
                className="wizard-plain-input"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House/plot number, cross/main road, landmark"
                required
              />
            </label>

            <div className="coords-panel">
              <div className="coords-left">
                <div className="coords-head">
                  <span>Bengaluru coordinates for Google Maps (optional)</span>
                  <div className="coords-actions">
                    <button
                      type="button"
                      className="find-coords-btn"
                      onClick={handleFindCoordinates}
                      disabled={findingCoords}
                    >
                      {findingCoords ? 'Finding...' : 'Find coordinates'}
                    </button>
                    <button
                      type="button"
                      className="coords-secondary-btn"
                      onClick={handleUseGps}
                      disabled={findingCoords}
                    >
                      Use GPS
                    </button>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        hasCoords
                          ? `${Number(latInput)},${Number(lngInput)}`
                          : [name.trim(), address.trim(), locality.trim(), 'Bengaluru']
                              .filter(Boolean)
                              .join(', ')
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="coords-secondary-link"
                    >
                      Open Maps ↗
                    </a>
                  </div>
                </div>

                {coordHint && (
                  <p className="coords-feedback" role="status">
                    {coordHint}
                  </p>
                )}

                <div className="form-grid-two">
                  <label className="wizard-field" htmlFor="pg-lat">
                    <span>Latitude</span>
                    <input
                      id="pg-lat"
                      className="wizard-plain-input"
                      type="text"
                      inputMode="decimal"
                      value={latInput}
                      onChange={(e) => handleCoordinateInput('lat', e.target.value)}
                      placeholder="12.9716 or paste Maps link"
                    />
                  </label>

                  <label className="wizard-field" htmlFor="pg-lng">
                    <span>Longitude</span>
                    <input
                      id="pg-lng"
                      className="wizard-plain-input"
                      type="text"
                      inputMode="decimal"
                      value={lngInput}
                      onChange={(e) => handleCoordinateInput('lng', e.target.value)}
                      placeholder="77.5946"
                    />
                  </label>
                </div>
              </div>

              <div className="coords-map-preview">
                {hasCoords ? (
                  <PgMap
                    lat={Number(latInput)}
                    lng={Number(lngInput)}
                    height="118px"
                    title="Google Maps coordinate preview"
                  />
                ) : (
                  <div className="coords-placeholder-card">
                    <span className="coords-pin-label">
                      {locality || 'Bengaluru'} · Bengaluru
                    </span>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section
            ref={(el) => {
              sectionRefs.current[2] = el;
            }}
            className="wizard-section-card"
            onFocus={() => setActiveStep(2)}
          >
            <div className="wizard-card-head">
              <div>
                <div className="wizard-title-row">
                  <h2>Rent &amp; Room Options</h2>
                  <span className="section-pill">Section 2 of 5</span>
                </div>
                <p>Define monthly costs and available accommodation</p>
              </div>
            </div>

            <div className="form-grid-two">
              <label className="wizard-field" htmlFor="pg-rent">
                <span>Starting monthly rent (₹, optional)</span>
                <div className="input-icon-wrap">
                  <span className="currency-prefix">₹</span>
                  <input
                    id="pg-rent"
                    type="number"
                    min="0"
                    value={monthlyRent}
                    onChange={(e) => setMonthlyRent(e.target.value)}
                    placeholder="Leave blank if variable"
                  />
                </div>
              </label>

              <label className="wizard-field" htmlFor="pg-deposit">
                <span>Security deposit (₹, optional)</span>
                <div className="input-icon-wrap">
                  <span className="currency-prefix">₹</span>
                  <input
                    id="pg-deposit"
                    type="number"
                    min="0"
                    value={securityDeposit}
                    onChange={(e) => setSecurityDeposit(e.target.value)}
                    placeholder="Leave blank if variable"
                  />
                </div>
              </label>
            </div>

            <div className="form-grid-two">
              <label className="wizard-field" htmlFor="pg-gender">
                <span>Residency category</span>
                <select
                  id="pg-gender"
                  className="wizard-plain-input"
                  value={genderType}
                  onChange={(e) => setGenderType(e.target.value)}
                >
                  <option value="Boys">Boys PG</option>
                  <option value="Girls">Girls PG</option>
                  <option value="Co-living">Co-living PG</option>
                  <option value="Not specified">Not specified</option>
                </select>
              </label>

              <div className="wizard-field">
                <span>Available room sharing</span>
                <div className="wizard-pills">
                  {SHARING_OPTIONS.map((opt) => {
                    const checked = sharingTypes.includes(opt);
                    return (
                      <label
                        key={opt}
                        className={`wizard-check-pill ${checked ? 'is-checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleValue(sharingTypes, setSharingTypes, opt)}
                        />
                        <span className="pill-box" aria-hidden="true">
                          {checked ? '✓' : ''}
                        </span>
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <section
            ref={(el) => {
              sectionRefs.current[3] = el;
            }}
            className="wizard-section-card"
            onFocus={() => setActiveStep(3)}
          >
            <div className="wizard-card-head">
              <div>
                <div className="wizard-title-row">
                  <h2>Amenities &amp; Facilities</h2>
                  <span className="section-pill">Section 3 of 5</span>
                </div>
                <p>Select included amenities and manager contact information</p>
              </div>
            </div>

            <div className="wizard-field">
              <span>Included amenities</span>
              <div className="wizard-pills">
                {AMENITY_OPTIONS.map((opt) => {
                  const checked = amenities.includes(opt);
                  return (
                    <label
                      key={opt}
                      className={`wizard-check-pill ${checked ? 'is-checked' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleValue(amenities, setAmenities, opt)}
                      />
                      <span className="pill-box" aria-hidden="true">
                        {checked ? '✓' : ''}
                      </span>
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="form-grid-three">
              <label className="wizard-field" htmlFor="owner-name">
                <span>Owner / Manager name *</span>
                <input
                  id="owner-name"
                  className="wizard-plain-input"
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  required
                />
              </label>

              <label className="wizard-field" htmlFor="owner-phone">
                <span>Contact phone *</span>
                <input
                  id="owner-phone"
                  className="wizard-plain-input"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  required
                />
              </label>

              <label className="wizard-field" htmlFor="owner-email">
                <span>Contact email (optional)</span>
                <input
                  id="owner-email"
                  className="wizard-plain-input"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </label>
            </div>
          </section>

          <section
            ref={(el) => {
              sectionRefs.current[4] = el;
            }}
            className="wizard-section-card"
            onFocus={() => setActiveStep(4)}
          >
            <div className="wizard-card-head">
              <div>
                <div className="wizard-title-row">
                  <h2>Media &amp; Documents</h2>
                  <span className="section-pill">Section 4 of 5</span>
                </div>
                <p>Attach genuine property photographs and verification documents</p>
              </div>
            </div>

            <div className="form-grid-two">
              <label className="wizard-field" htmlFor="pg-doc-title">
                <span>Verification document title (optional)</span>
                <input
                  id="pg-doc-title"
                  className="wizard-plain-input"
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Trade license or BBMP receipt"
                />
              </label>
              <label className="wizard-field" htmlFor="pg-doc-url">
                <span>Verification document URL (optional)</span>
                <input
                  id="pg-doc-url"
                  className="wizard-plain-input"
                  type="url"
                  value={docUrl}
                  onChange={(e) => setDocUrl(e.target.value)}
                  placeholder="https://example.com/document.pdf"
                />
              </label>
            </div>

            <label className="upload-box" htmlFor="pg-photo-files">
              <span>Select real property photos (JPEG, PNG, WebP up to 3 MB each, max 5)</span>
              <input
                id="pg-photo-files"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFileSelect}
              />
            </label>

            <div className="url-photo-row">
              <input
                type="url"
                value={photoUrlInput}
                onChange={(e) => setPhotoUrlInput(e.target.value)}
                placeholder="Or paste licensed photo URL (https://...)"
                aria-label="Licensed photo URL"
              />
              <select
                value={photoLicense}
                onChange={(e) => setPhotoLicense(e.target.value)}
                aria-label="Photo license"
              >
                <option value="owner-granted">Owner-granted</option>
                <option value="CC-BY-4.0">CC-BY-4.0</option>
                <option value="CC0">CC0 (Public domain)</option>
                <option value="written-permission">Written permission</option>
              </select>
              <input
                type="text"
                value={photoAttribution}
                onChange={(e) => setPhotoAttribution(e.target.value)}
                placeholder="Photographer / credit"
                aria-label="Photo attribution"
              />
              <button type="button" className="secondary-action-btn" onClick={addLicensedPhotoUrl}>
                Add URL
              </button>
            </div>

            {photos.length > 0 && (
              <ul className="photo-preview-list">
                {photos.map((photo, idx) => (
                  <li key={idx} className="photo-preview-item">
                    <img src={photo.dataUrl || photo.url} alt={`Upload preview ${idx + 1}`} />
                    <div className="photo-preview-meta">
                      <span>{photo.filename || photo.url}</span>
                      <span>
                        {photo.license}, {photo.attribution}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="remove-photo-btn"
                      onClick={() => removePhoto(idx)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            ref={(el) => {
              sectionRefs.current[5] = el;
            }}
            className="wizard-section-card"
            onFocus={() => setActiveStep(5)}
          >
            <div className="wizard-card-head">
              <div>
                <div className="wizard-title-row">
                  <h2>Review &amp; Publish</h2>
                  <span className="section-pill">Section 5 of 5</span>
                </div>
                <p>Submissions go to Stayora admins for verification before appearing publicly</p>
              </div>
            </div>

            <div className="review-summary-grid">
              <div>
                <span>PG Name</span>
                <strong>{name.trim() || 'Not entered'}</strong>
              </div>
              <div>
                <span>Location</span>
                <strong>{locality}, Bengaluru</strong>
              </div>
              <div>
                <span>Monthly Rent</span>
                <strong>{monthlyRent ? `₹${Number(monthlyRent).toLocaleString('en-IN')}` : 'Variable / Not set'}</strong>
              </div>
              <div>
                <span>Room Sharing</span>
                <strong>
                  {sharingTypes.length ? sharingTypes.join(', ') : 'None selected'}
                </strong>
              </div>
              <div>
                <span>Photos &amp; Document</span>
                <strong>
                  {photos.length} photo(s){docUrl.trim() ? ' · Doc attached' : ''}
                </strong>
              </div>
            </div>

            <label className="permission-check" htmlFor="listing-permission">
              <input
                id="listing-permission"
                type="checkbox"
                checked={permissionGranted}
                onChange={(e) => setPermissionGranted(e.target.checked)}
              />
              <span>
                I confirm that I am the property owner/manager or have explicit permission to publish these details and photographs on Stayora.
              </span>
            </label>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </section>

          <div className="wizard-bottom-bar">
            <span className="draft-saved-note">
              <span aria-hidden="true">✓</span> Draft saved automatically
            </span>

            <div className="wizard-bottom-actions">
              <button
                type="submit"
                className="wizard-cta-btn"
                disabled={submitting}
              >
                {submitting
                  ? 'Saving listing…'
                  : activeStep < 5
                  ? 'Publish & Submit'
                  : 'Submit PG Listing'}
              </button>
              <button
                type="button"
                className="wizard-back-btn"
                onClick={() => {
                  if (activeStep > 1) {
                    jumpToStep(activeStep - 1);
                  } else {
                    navigate('/');
                  }
                }}
              >
                Back
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
