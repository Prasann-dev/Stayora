import { useEffect, useState } from 'react';
import PgMap from '../components/PgMap.jsx';
import RoleGuardNotice from '../components/RoleGuardNotice.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import { submitOwnerPgListing } from '../services/pgService.js';
import { BENGALURU_AREAS, STAYORA_CITIES } from '../utils/bengaluruAreas.js';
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

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export default function ListPgPage() {
  const { user, token, authLoading } = useAuth();
  const { navigate } = useStayora();

  const [name, setName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [locality, setLocality] = useState('Indiranagar');
  const [address, setAddress] = useState('');
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [monthlyRent, setMonthlyRent] = useState('');
  const [securityDeposit, setSecurityDeposit] = useState('');
  const [totalBeds, setTotalBeds] = useState('');
  const [availableBeds, setAvailableBeds] = useState('');
  const [sharingTypes, setSharingTypes] = useState([]);
  const [genderType, setGenderType] = useState('Co-living');
  const [amenities, setAmenities] = useState([]);
  const [ownerName, setOwnerName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [photos, setPhotos] = useState([]);
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [photoLicense, setPhotoLicense] = useState('owner-granted');
  const [photoAttribution, setPhotoAttribution] = useState('');
  const [permissionGranted, setPermissionGranted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdPg, setCreatedPg] = useState(null);

  useEffect(() => {
    if (user?.role === 'owner') {
      setOwnerName((prev) => prev || user.name || '');
      setContactPhone((prev) => prev || user.phone || '');
      setContactEmail((prev) => prev || user.email || '');
    }
  }, [user]);

  function toggleValue(list, setter, value) {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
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
    } catch (err) {
      setError(err.message);
    }
  }

  function addLicensedPhotoUrl() {
    setError('');
    const cleanUrl = photoUrlInput.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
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
        url: cleanUrl,
        license: photoLicense,
        attribution: photoAttribution.trim() || ownerName.trim() || 'Owner / Licensor',
        permissionConfirmed: true,
      },
    ]);
    setPhotoUrlInput('');
    setPhotoAttribution('');
  }

  function removePhoto(idx) {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!name.trim() || !locality.trim() || !address.trim() || !ownerName.trim() || contactPhone.trim().length < 8) {
      setError('Fill in PG name, locality, address, owner name, and a valid phone number.');
      return;
    }
    if (!permissionGranted) {
      setError('Confirm ownership or permission before submitting this listing.');
      return;
    }

    const parsedLat = latInput.trim() === '' ? null : Number(latInput);
    const parsedLng = lngInput.trim() === '' ? null : Number(lngInput);
    const location =
      parsedLat !== null &&
      parsedLng !== null &&
      Number.isFinite(parsedLat) &&
      Number.isFinite(parsedLng)
        ? { lat: parsedLat, lng: parsedLng }
        : null;

    setSubmitting(true);
    try {
      const created = await submitOwnerPgListing(
        {
          name: name.trim(),
          city: city.trim() || 'Bengaluru',
          locality: locality.trim(),
          address: address.trim(),
          location,
          monthlyRent: monthlyRent ? Number(monthlyRent) : null,
          securityDeposit: securityDeposit ? Number(securityDeposit) : null,
          totalBeds: totalBeds ? Number(totalBeds) : 0,
          availableBeds: availableBeds ? Number(availableBeds) : (totalBeds ? Number(totalBeds) : 0),
          sharingTypes,
          genderType,
          amenities,
          ownerName: ownerName.trim(),
          contactPhone: contactPhone.trim(),
          contactEmail: contactEmail.trim() || 'Not provided',
          documents:
            docTitle.trim() && docUrl.trim()
              ? [{ title: docTitle.trim(), url: docUrl.trim(), verified: false }]
              : [],
          photos: photos.map((p) => ({
            ...p,
            attribution: p.attribution || ownerName.trim(),
            permissionConfirmed: true,
          })),
          permissionGranted: true,
        },
        token
      );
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
              onClick={() => navigate('/owner')}
            >
              Open Owner Dashboard
            </button>
            <button
              type="button"
              className="secondary-action-btn"
              onClick={() => navigate('/')}
            >
              Back to directory
            </button>
            <button
              type="button"
              className="secondary-action-btn"
              onClick={() => {
                setCreatedPg(null);
                setName('');
                setAddress('');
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

  return (
    <div className="container list-pg-page">
      <header className="list-pg-header">
        <h1>List your PG on Stayora</h1>
        <p>
          Submit genuine property details and photographs for any Indian city. Leave optional fields blank rather than guessing.
        </p>
      </header>

      <form className="list-pg-form" onSubmit={handleSubmit} noValidate>
        <section className="form-section">
          <h2>Property details</h2>
          <div className="form-grid-three">
            <label className="field-group" htmlFor="pg-name">
              <span>PG / Residence name *</span>
              <input
                id="pg-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Example: Shanti Nilaya Ladies PG"
                required
              />
            </label>

            <label className="field-group" htmlFor="pg-city">
              <span>City *</span>
              <select
                id="pg-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                {STAYORA_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field-group" htmlFor="pg-locality">
              <span>Neighborhood / locality *</span>
              <input
                id="pg-locality"
                type="text"
                list="bengaluru-area-suggestions"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                required
              />
              <datalist id="bengaluru-area-suggestions">
                {BENGALURU_AREAS.filter((a) => a !== 'All Bengaluru').map((area) => (
                  <option key={area} value={area} />
                ))}
              </datalist>
            </label>
          </div>

          <label className="field-group" htmlFor="pg-address">
            <span>Street address *</span>
            <input
              id="pg-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House/plot number, cross/main road, landmark"
              required
            />
          </label>

          <div className="map-picker-block">
            <div className="map-picker-head">
              <span>Bengaluru coordinates for Google Maps (optional)</span>
              <a
                href="https://www.google.com/maps/@12.9716,77.5946,12z"
                target="_blank"
                rel="noopener noreferrer"
                className="clear-pin-btn"
              >
                Find coordinates on Google Maps
              </a>
            </div>

            <div className="form-grid-two">
              <label className="field-group" htmlFor="pg-lat">
                <span>Latitude (optional)</span>
                <input
                  id="pg-lat"
                  type="number"
                  step="any"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  placeholder="12.9716"
                />
              </label>

              <label className="field-group" htmlFor="pg-lng">
                <span>Longitude (optional)</span>
                <input
                  id="pg-lng"
                  type="number"
                  step="any"
                  value={lngInput}
                  onChange={(e) => setLngInput(e.target.value)}
                  placeholder="77.5946"
                />
              </label>
            </div>

            {latInput.trim() !== '' &&
              lngInput.trim() !== '' &&
              Number.isFinite(Number(latInput)) &&
              Number.isFinite(Number(lngInput)) && (
                <PgMap
                  lat={Number(latInput)}
                  lng={Number(lngInput)}
                  height="240px"
                  title="Google Maps coordinate preview"
                />
              )}
          </div>
        </section>

        <section className="form-section">
          <h2>Rent &amp; room options</h2>
          <div className="form-grid-two">
            <label className="field-group" htmlFor="pg-rent">
              <span>Starting monthly rent (₹, optional)</span>
              <input
                id="pg-rent"
                type="number"
                min="0"
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(e.target.value)}
                placeholder="Leave blank if variable"
              />
            </label>

            <label className="field-group" htmlFor="pg-deposit">
              <span>Security deposit (₹, optional)</span>
              <input
                id="pg-deposit"
                type="number"
                min="0"
                value={securityDeposit}
                onChange={(e) => setSecurityDeposit(e.target.value)}
                placeholder="Leave blank if variable"
              />
            </label>
          </div>

          <div className="form-grid-two">
            <label className="field-group" htmlFor="pg-total-beds">
              <span>Total beds</span>
              <input
                id="pg-total-beds"
                type="number"
                min="0"
                value={totalBeds}
                onChange={(e) => setTotalBeds(e.target.value)}
                placeholder="e.g. 24"
              />
            </label>
            <label className="field-group" htmlFor="pg-avail-beds">
              <span>Available beds</span>
              <input
                id="pg-avail-beds"
                type="number"
                min="0"
                value={availableBeds}
                onChange={(e) => setAvailableBeds(e.target.value)}
                placeholder="e.g. 6"
              />
            </label>
          </div>

          <div className="form-grid-two">
            <label className="field-group" htmlFor="pg-doc-title">
              <span>Verification document title (optional)</span>
              <input
                id="pg-doc-title"
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Trade license or BBMP receipt"
              />
            </label>
            <label className="field-group" htmlFor="pg-doc-url">
              <span>Verification document URL (optional)</span>
              <input
                id="pg-doc-url"
                type="url"
                value={docUrl}
                onChange={(e) => setDocUrl(e.target.value)}
                placeholder="https://example.com/document.pdf"
              />
            </label>
          </div>

          <div className="form-grid-two">
            <label className="field-group" htmlFor="pg-gender">
              <span>Residency category</span>
              <select
                id="pg-gender"
                value={genderType}
                onChange={(e) => setGenderType(e.target.value)}
              >
                <option value="Boys">Boys PG</option>
                <option value="Girls">Girls PG</option>
                <option value="Co-living">Co-living PG</option>
                <option value="Not specified">Not specified</option>
              </select>
            </label>

            <div className="checkbox-group">
              <span className="group-heading">Available room sharing</span>
              <div className="pill-options">
                {SHARING_OPTIONS.map((opt) => (
                  <label key={opt} className="check-pill">
                    <input
                      type="checkbox"
                      checked={sharingTypes.includes(opt)}
                      onChange={() => toggleValue(sharingTypes, setSharingTypes, opt)}
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="checkbox-group">
            <span className="group-heading">Included amenities</span>
            <div className="pill-options">
              {AMENITY_OPTIONS.map((opt) => (
                <label key={opt} className="check-pill">
                  <input
                    type="checkbox"
                    checked={amenities.includes(opt)}
                    onChange={() => toggleValue(amenities, setAmenities, opt)}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>
        </section>

        <section className="form-section">
          <h2>Owner contact</h2>
          <div className="form-grid-three">
            <label className="field-group" htmlFor="owner-name">
              <span>Owner / Manager name *</span>
              <input
                id="owner-name"
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                required
              />
            </label>

            <label className="field-group" htmlFor="owner-phone">
              <span>Contact phone *</span>
              <input
                id="owner-phone"
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98765 43210"
                required
              />
            </label>

            <label className="field-group" htmlFor="owner-email">
              <span>Contact email (optional)</span>
              <input
                id="owner-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
            </label>
          </div>
        </section>

        <section className="form-section">
          <h2>Owner-provided or licensed photographs</h2>
          <p className="section-note">
            Upload real property photos (JPEG, PNG, WebP up to 3 MB each, max 5) or attach a properly licensed image URL.
          </p>

          <label className="upload-box" htmlFor="pg-photo-files">
            <span>Select photo files from your device</span>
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

        <button type="submit" className="primary-submit-btn" disabled={submitting}>
          {submitting ? 'Saving listing…' : 'Publish PG listing'}
        </button>
      </form>
    </div>
  );
}
