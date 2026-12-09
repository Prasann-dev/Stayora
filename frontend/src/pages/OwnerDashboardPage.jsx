import { useCallback, useEffect, useState } from 'react';
import RoleGuardNotice from '../components/RoleGuardNotice.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import {
  fetchOwnerOverview,
  ownerCreatePg,
  ownerDeletePg,
  ownerRespondBooking,
  ownerRespondInquiry,
  ownerUpdatePg,
} from '../services/pgService.js';
import { getAreasForCity, STAYORA_CITIES } from '../utils/bengaluruAreas.js';
import { formatInr } from '../utils/formatters.js';
import '../styles/dashboard.css';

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

function emptyPgForm(user) {
  return {
    name: '',
    city: 'Bengaluru',
    locality: 'Koramangala',
    address: '',
    monthlyRent: '',
    securityDeposit: '',
    totalBeds: '',
    availableBeds: '',
    genderType: 'Co-living',
    sharingTypes: [],
    amenities: [],
    ownerName: user?.name || '',
    contactPhone: user?.phone || '',
    contactEmail: user?.email || '',
    photos: [],
    docTitle: '',
    docUrl: '',
    permissionGranted: true,
  };
}

function statusBadgeClass(status) {
  if (status === 'verified' || status === 'accepted' || status === 'closed') {
    return 'portal-badge--success';
  }
  if (status === 'rejected' || status === 'cancelled') {
    return 'portal-badge--danger';
  }
  return 'portal-badge--warn';
}

export default function OwnerDashboardPage() {
  const { user, token, authLoading } = useAuth();
  const { navigate } = useStayora();

  const [tab, setTab] = useState('pgs');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [editingPgId, setEditingPgId] = useState(null);
  const [form, setForm] = useState(() => emptyPgForm(null));
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [savingPg, setSavingPg] = useState(false);

  const [bookingNotes, setBookingNotes] = useState({});
  const [inquiryReplies, setInquiryReplies] = useState({});

  const loadOverview = useCallback(
    async (signal) => {
      if (!token || user?.role !== 'owner') return;
      setLoading(true);
      setError('');
      try {
        const result = await fetchOwnerOverview(token, signal);
        setData(result);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [token, user?.role]
  );

  useEffect(() => {
    if (user?.role === 'owner') {
      setForm((prev) =>
        prev.ownerName ? prev : emptyPgForm(user)
      );
    }
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview]);

  if (authLoading) {
    return (
      <section className="container portal-page">
        <p className="portal-empty">Loading owner workspace...</p>
      </section>
    );
  }

  if (!user || user.role !== 'owner') {
    return (
      <RoleGuardNotice
        requiredRole="owner"
        title="PG Owner sign-in required"
        description="Sign in with a PG Owner account to manage your PG listings, upload photos and documents, and respond to student bookings and enquiries."
      />
    );
  }

  const stats = data?.stats || {};
  const pgs = data?.pgs || [];
  const bookings = data?.bookings || [];
  const tenants = data?.tenants || [];
  const inquiries = data?.inquiries || [];
  const reviews = data?.reviews || [];

  function toggleFormList(field, value) {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter((item) => item !== value)
        : [...prev[field], value],
    }));
  }

  async function handlePhotoUpload(e) {
    const files = Array.from(e.target.files || []);
    if (form.photos.length + files.length > 5) {
      setError('You can attach at most 5 photos per PG listing.');
      return;
    }
    try {
      const uploaded = await Promise.all(
        files.map(async (file) => ({
          dataUrl: await readFileAsDataUrl(file),
          license: 'owner-granted',
          attribution: form.ownerName || user.name,
          permissionConfirmed: true,
        }))
      );
      setForm((prev) => ({ ...prev, photos: [...prev.photos, ...uploaded] }));
      e.target.value = '';
    } catch (err) {
      setError(err.message);
    }
  }

  function handleAddPhotoUrl() {
    const clean = photoUrlInput.trim();
    if (!/^https?:\/\//i.test(clean) && !clean.startsWith('/uploads/')) {
      setError('Enter a valid http:// or https:// photo URL.');
      return;
    }
    if (form.photos.length >= 5) {
      setError('Maximum 5 photos per listing.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      photos: [
        ...prev.photos,
        {
          url: clean,
          license: 'owner-granted',
          attribution: prev.ownerName || user.name,
          permissionConfirmed: true,
        },
      ],
    }));
    setPhotoUrlInput('');
  }

  function startCreatePg() {
    setEditingPgId(null);
    setForm(emptyPgForm(user));
    setTab('form');
    setError('');
    setNotice('');
  }

  function startEditPg(pg) {
    const firstDoc = Array.isArray(pg.documents) && pg.documents[0] ? pg.documents[0] : null;
    setEditingPgId(pg._id);
    setForm({
      name: pg.name || '',
      city: pg.city || 'Bengaluru',
      locality: pg.locality || 'Koramangala',
      address: pg.address || '',
      monthlyRent: pg.monthlyRent ?? '',
      securityDeposit: pg.securityDeposit ?? '',
      totalBeds: pg.totalBeds ?? '',
      availableBeds: pg.availableBeds ?? '',
      genderType: pg.genderType || 'Co-living',
      sharingTypes: pg.sharingTypes || [],
      amenities: pg.amenities || [],
      ownerName: pg.ownerName || user.name,
      contactPhone: pg.contactPhone || user.phone || '',
      contactEmail: pg.contactEmail || user.email,
      photos: (pg.photos || []).map((photo) => ({
        url: photo.url,
        license: photo.license || 'owner-granted',
        attribution: photo.attribution || pg.ownerName || user.name,
        permissionConfirmed: true,
      })),
      docTitle: firstDoc?.title || '',
      docUrl: firstDoc?.url || '',
      permissionGranted: true,
    });
    setTab('form');
    setError('');
    setNotice('');
  }

  async function handleSavePg(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSavingPg(true);

    const payload = {
      name: form.name.trim(),
      city: form.city?.trim() || 'Bengaluru',
      locality: form.locality.trim(),
      address: form.address.trim(),
      monthlyRent: form.monthlyRent === '' ? null : Number(form.monthlyRent),
      securityDeposit: form.securityDeposit === '' ? null : Number(form.securityDeposit),
      totalBeds: form.totalBeds === '' ? 0 : Number(form.totalBeds),
      availableBeds: form.availableBeds === '' ? (form.totalBeds === '' ? 0 : Number(form.totalBeds)) : Number(form.availableBeds),
      genderType: form.genderType,
      sharingTypes: form.sharingTypes,
      amenities: form.amenities,
      ownerName: form.ownerName.trim() || user.name,
      contactPhone: form.contactPhone.trim(),
      contactEmail: form.contactEmail.trim() || user.email,
      photos: form.photos,
      documents:
        form.docTitle.trim() && form.docUrl.trim()
          ? [{ title: form.docTitle.trim(), url: form.docUrl.trim(), verified: false }]
          : [],
      permissionGranted: form.permissionGranted,
    };

    try {
      if (editingPgId) {
        await ownerUpdatePg(token, editingPgId, payload);
        setNotice('PG details updated.');
      } else {
        await ownerCreatePg(token, payload);
        setNotice('PG submitted! It will appear to students once an Admin verifies and approves it.');
      }
      setEditingPgId(null);
      setForm(emptyPgForm(user));
      setTab('pgs');
      await loadOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingPg(false);
    }
  }

  async function handleDeletePg(pgId, name) {
    if (!window.confirm(`Delete "${name}" and all its associated bookings, enquiries, and reviews?`)) {
      return;
    }
    setError('');
    setNotice('');
    try {
      await ownerDeletePg(token, pgId);
      setNotice(`Deleted "${name}".`);
      await loadOverview();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleBookingDecision(bookingId, status) {
    setError('');
    setNotice('');
    try {
      await ownerRespondBooking(token, bookingId, status, bookingNotes[bookingId] || '');
      setNotice(`Booking ${status}.`);
      await loadOverview();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleInquiryUpdate(inquiryId, status) {
    setError('');
    setNotice('');
    try {
      await ownerRespondInquiry(token, inquiryId, {
        status,
        ownerReply: inquiryReplies[inquiryId] ?? '',
      });
      setNotice('Enquiry response saved.');
      await loadOverview();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="container portal-page">
      <header className="portal-header">
        <div>
          <h1>PG Owner Dashboard</h1>
          <p className="portal-subtitle">
            Manage your own PG properties, bed availability, bookings, and student enquiries ({user.email})
          </p>
        </div>
        <div className="portal-actions">
          <button type="button" className="portal-btn-primary" onClick={startCreatePg}>
            Add new PG
          </button>
          <button type="button" className="portal-btn-outline" onClick={() => loadOverview()}>
            Refresh
          </button>
        </div>
      </header>

      <div className="portal-stats-grid">
        <div className="portal-stat-card">
          <span>My PG listings</span>
          <strong>{stats.totalPgs ?? 0}</strong>
        </div>
        <div className="portal-stat-card">
          <span>Published / Pending</span>
          <strong>
            {stats.publishedPgs ?? 0} / {stats.pendingApproval ?? 0}
          </strong>
        </div>
        <div className="portal-stat-card">
          <span>Available / Total beds</span>
          <strong>
            {stats.availableBeds ?? 0} / {stats.totalBeds ?? 0}
          </strong>
        </div>
        <div className="portal-stat-card">
          <span>Active tenants / Pending bookings</span>
          <strong>
            {stats.activeTenants ?? 0} / {stats.pendingBookings ?? 0}
          </strong>
        </div>
      </div>

      <div className="portal-tabs" role="tablist" aria-label="Owner dashboard sections">
        <button
          type="button"
          className={`portal-tab-btn ${tab === 'pgs' ? 'is-active' : ''}`}
          onClick={() => setTab('pgs')}
        >
          My PGs ({pgs.length})
        </button>
        <button
          type="button"
          className={`portal-tab-btn ${tab === 'form' ? 'is-active' : ''}`}
          onClick={() => setTab('form')}
        >
          {editingPgId ? 'Edit PG' : 'Submit PG'}
        </button>
        <button
          type="button"
          className={`portal-tab-btn ${tab === 'bookings' ? 'is-active' : ''}`}
          onClick={() => setTab('bookings')}
        >
          Booking Requests ({bookings.length})
        </button>
        <button
          type="button"
          className={`portal-tab-btn ${tab === 'tenants' ? 'is-active' : ''}`}
          onClick={() => setTab('tenants')}
        >
          Tenants ({tenants.length})
        </button>
        <button
          type="button"
          className={`portal-tab-btn ${tab === 'enquiries' ? 'is-active' : ''}`}
          onClick={() => setTab('enquiries')}
        >
          Enquiries ({inquiries.length})
        </button>
        <button
          type="button"
          className={`portal-tab-btn ${tab === 'reviews' ? 'is-active' : ''}`}
          onClick={() => setTab('reviews')}
        >
          Reviews ({reviews.length})
        </button>
      </div>

      {error && (
        <p className="portal-banner-error" role="alert">
          {error}
        </p>
      )}
      {notice && <p className="portal-banner-success">{notice}</p>}
      {loading && !data && <p className="portal-empty">Loading your PG portfolio...</p>}

      {data && tab === 'pgs' && (
        <div className="portal-panel">
          <h2>My PG Listings</h2>
          {pgs.length === 0 ? (
            <p className="portal-empty">
              You have not submitted any PG listings yet. Click &quot;Add new PG&quot; to submit one for admin approval.
            </p>
          ) : (
            <ul className="portal-list">
              {pgs.map((pg) => (
                <li key={pg._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <div className="portal-item-title-row">
                      <strong>{pg.name}</strong>
                      <span className={`portal-badge ${statusBadgeClass(pg.verificationStatus)}`}>
                        {pg.verificationStatus}
                      </span>
                    </div>
                    <p>
                      {pg.locality} | {pg.genderType} | Rent: {formatInr(pg.monthlyRent)} | Beds free:{' '}
                      {pg.availableBeds ?? 0} / {pg.totalBeds ?? 0}
                    </p>
                    <span className="portal-item-meta">
                      Photos: {pg.photos?.length || 0} | Docs: {pg.documents?.length || 0} | Reviews:{' '}
                      {pg.reviewCount || 0}
                      {pg.verificationStatus === 'rejected' && pg.rejectionReason
                        ? ` | Rejection reason: ${pg.rejectionReason}`
                        : ''}
                    </span>
                  </div>
                  <div className="portal-row-actions">
                    {pg.verificationStatus === 'verified' && (
                      <button
                        type="button"
                        className="portal-btn-outline"
                        onClick={() => navigate(`/pg/${pg._id}`)}
                      >
                        View public page
                      </button>
                    )}
                    <button
                      type="button"
                      className="portal-btn-outline"
                      onClick={() => startEditPg(pg)}
                    >
                      Edit details
                    </button>
                    <button
                      type="button"
                      className="portal-btn-danger"
                      onClick={() => handleDeletePg(pg._id, pg.name)}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'form' && (
        <div className="portal-panel">
          <div className="portal-panel-head">
            <h2>{editingPgId ? 'Edit PG Listing' : 'Submit PG for Admin Verification'}</h2>
            {editingPgId && (
              <button
                type="button"
                className="portal-btn-outline"
                onClick={() => {
                  setEditingPgId(null);
                  setForm(emptyPgForm(user));
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
          <form className="portal-form" onSubmit={handleSavePg}>
            <div className="portal-form-grid">
              <label className="portal-field">
                PG Name *
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>
              <label className="portal-field">
                City *
                <select
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                >
                  {STAYORA_CITIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="portal-field">
                Locality *
                <input
                  type="text"
                  required
                  list="owner-city-areas"
                  value={form.locality}
                  onChange={(e) => setForm({ ...form, locality: e.target.value })}
                  placeholder="Neighborhood or sector"
                />
                <datalist id="owner-city-areas">
                  {getAreasForCity(form.city)
                    .filter((a) => a !== 'All Areas')
                    .map((area) => (
                      <option key={area} value={area} />
                    ))}
                </datalist>
              </label>
              <label className="portal-field">
                Gender Category
                <select
                  value={form.genderType}
                  onChange={(e) => setForm({ ...form, genderType: e.target.value })}
                >
                  <option value="Co-living">Co-living</option>
                  <option value="Boys">Boys</option>
                  <option value="Girls">Girls</option>
                </select>
              </label>
              <label className="portal-field">
                Full Address *
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </label>
              <label className="portal-field">
                Monthly Rent (INR)
                <input
                  type="number"
                  min={0}
                  value={form.monthlyRent}
                  onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
                />
              </label>
              <label className="portal-field">
                Security Deposit (INR)
                <input
                  type="number"
                  min={0}
                  value={form.securityDeposit}
                  onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })}
                />
              </label>
              <label className="portal-field">
                Total Beds
                <input
                  type="number"
                  min={0}
                  value={form.totalBeds}
                  onChange={(e) => setForm({ ...form, totalBeds: e.target.value })}
                />
              </label>
              <label className="portal-field">
                Available Beds
                <input
                  type="number"
                  min={0}
                  value={form.availableBeds}
                  onChange={(e) => setForm({ ...form, availableBeds: e.target.value })}
                />
              </label>
              <label className="portal-field">
                Contact Phone *
                <input
                  type="tel"
                  required
                  value={form.contactPhone}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                />
              </label>
              <label className="portal-field">
                Owner Display Name *
                <input
                  type="text"
                  required
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                />
              </label>
              <label className="portal-field">
                Verification Document Title
                <input
                  type="text"
                  value={form.docTitle}
                  onChange={(e) => setForm({ ...form, docTitle: e.target.value })}
                  placeholder="e.g. Trade License or Property Tax Receipt"
                />
              </label>
              <label className="portal-field">
                Document URL (for Admin Verification)
                <input
                  type="url"
                  value={form.docUrl}
                  onChange={(e) => setForm({ ...form, docUrl: e.target.value })}
                  placeholder="https://example.com/license.pdf"
                />
              </label>
            </div>

            <div className="portal-check-row">
              <span>Sharing types:</span>
              {SHARING_OPTIONS.map((opt) => (
                <label key={opt} className="portal-check-pill">
                  <input
                    type="checkbox"
                    checked={form.sharingTypes.includes(opt)}
                    onChange={() => toggleFormList('sharingTypes', opt)}
                  />
                  {opt}
                </label>
              ))}
            </div>

            <div className="portal-check-row">
              <span>Facilities:</span>
              {AMENITY_OPTIONS.map((opt) => (
                <label key={opt} className="portal-check-pill">
                  <input
                    type="checkbox"
                    checked={form.amenities.includes(opt)}
                    onChange={() => toggleFormList('amenities', opt)}
                  />
                  {opt}
                </label>
              ))}
            </div>

            <div className="portal-form-grid portal-form-grid--two">
              <label className="portal-field">
                Upload PG Photos ({form.photos.length}/5)
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handlePhotoUpload} />
              </label>
              <div className="portal-field">
                <span>Or add Photo URL</span>
                <div className="portal-password-row">
                  <input
                    type="url"
                    value={photoUrlInput}
                    onChange={(e) => setPhotoUrlInput(e.target.value)}
                    placeholder="https://example.com/room.jpg"
                  />
                  <button type="button" className="portal-btn-outline" onClick={handleAddPhotoUrl}>
                    Add photo
                  </button>
                </div>
              </div>
            </div>

            {form.photos.length > 0 && (
              <div className="portal-check-row">
                <span>Attached photos:</span>
                {form.photos.map((photo, idx) => (
                  <button
                    key={`${photo.url || 'upload'}-${idx}`}
                    type="button"
                    className="portal-btn-outline"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        photos: prev.photos.filter((_, i) => i !== idx),
                      }))
                    }
                  >
                    Photo {idx + 1} (Remove)
                  </button>
                ))}
              </div>
            )}

            <label className="portal-check-pill">
              <input
                type="checkbox"
                checked={form.permissionGranted}
                onChange={(e) => setForm({ ...form, permissionGranted: e.target.checked })}
              />
              I confirm that I own or am authorized to manage and publish this PG listing on Stayora.
            </label>

            <div className="portal-row-actions">
              <button type="submit" className="portal-btn-primary" disabled={savingPg}>
                {savingPg ? 'Saving...' : editingPgId ? 'Save PG changes' : 'Submit PG for Admin approval'}
              </button>
            </div>
          </form>
        </div>
      )}

      {data && tab === 'bookings' && (
        <div className="portal-panel">
          <h2>Student Booking Requests</h2>
          {bookings.length === 0 ? (
            <p className="portal-empty">No booking requests received yet.</p>
          ) : (
            <ul className="portal-list">
              {bookings.map((booking) => (
                <li key={booking._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <div className="portal-item-title-row">
                      <strong>
                        {booking.studentId?.name || 'Student'} - {booking.pgId?.name || 'PG'}
                      </strong>
                      <span className={`portal-badge ${statusBadgeClass(booking.status)}`}>
                        {booking.status}
                      </span>
                    </div>
                    <p>
                      {booking.roomType} room | Move-in: {booking.moveInDate} | Contact:{' '}
                      {booking.studentId?.phone || booking.studentId?.email || 'Not provided'}
                    </p>
                    <span className="portal-item-meta">
                      Ref: {booking.referenceId}
                      {booking.notes ? ` | Student note: ${booking.notes}` : ''}
                    </span>
                  </div>
                  <div className="portal-row-actions">
                    {booking.status === 'pending' && (
                      <>
                        <input
                          type="text"
                          className="portal-inline-input"
                          placeholder="Optional reply note"
                          value={bookingNotes[booking._id] || ''}
                          onChange={(e) =>
                            setBookingNotes((prev) => ({ ...prev, [booking._id]: e.target.value }))
                          }
                        />
                        <button
                          type="button"
                          className="portal-btn-primary"
                          onClick={() => handleBookingDecision(booking._id, 'accepted')}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="portal-btn-danger"
                          onClick={() => handleBookingDecision(booking._id, 'rejected')}
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {data && tab === 'tenants' && (
        <div className="portal-panel">
          <h2>Accepted Tenants</h2>
          {tenants.length === 0 ? (
            <p className="portal-empty">No accepted tenants yet.</p>
          ) : (
            <ul className="portal-list">
              {tenants.map((tenant) => (
                <li key={tenant._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <strong>{tenant.studentId?.name || 'Tenant'}</strong>
                    <p>
                      {tenant.pgId?.name || 'PG'} ({tenant.roomType}) | Move-in: {tenant.moveInDate} |{' '}
                      {tenant.studentId?.email} {tenant.studentId?.phone ? `(${tenant.studentId.phone})` : ''}
                    </p>
                    <span className="portal-item-meta">Booking ref: {tenant.referenceId}</span>
                  </div>
                  <div className="portal-row-actions">
                    <button
                      type="button"
                      className="portal-btn-outline"
                      onClick={() => handleBookingDecision(tenant._id, 'rejected')}
                    >
                      Mark vacated
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {data && tab === 'enquiries' && (
        <div className="portal-panel">
          <h2>Student Visit Enquiries</h2>
          {inquiries.length === 0 ? (
            <p className="portal-empty">No student enquiries for your PGs yet.</p>
          ) : (
            <ul className="portal-list">
              {inquiries.map((inq) => (
                <li key={inq._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <div className="portal-item-title-row">
                      <strong>
                        {inq.name} ({inq.phone})
                      </strong>
                      <span className={`portal-badge ${statusBadgeClass(inq.status)}`}>
                        {inq.status}
                      </span>
                    </div>
                    <p>
                      {inq.pgId?.name || 'PG'} | Preferred visit: {inq.preferredDate || 'Flexible'}
                    </p>
                    <span className="portal-item-meta">
                      Ref: {inq.referenceId}
                      {inq.notes ? ` | Student note: ${inq.notes}` : ''}
                    </span>
                  </div>
                  <div className="portal-row-actions">
                    <input
                      type="text"
                      className="portal-inline-input"
                      placeholder="Reply to student"
                      value={inquiryReplies[inq._id] ?? inq.ownerReply ?? ''}
                      onChange={(e) =>
                        setInquiryReplies((prev) => ({ ...prev, [inq._id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="portal-btn-primary"
                      onClick={() => handleInquiryUpdate(inq._id, 'contacted')}
                    >
                      Reply & mark contacted
                    </button>
                    <button
                      type="button"
                      className="portal-btn-outline"
                      onClick={() => handleInquiryUpdate(inq._id, 'closed')}
                    >
                      Close
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {data && tab === 'reviews' && (
        <div className="portal-panel">
          <h2>Public Reviews on My PGs</h2>
          {reviews.length === 0 ? (
            <p className="portal-empty">No reviews posted on your PG listings yet.</p>
          ) : (
            <ul className="portal-list">
              {reviews.map((rev) => (
                <li key={rev._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <strong>
                      {rev.reviewerName} - {rev.rating} / 5 stars
                    </strong>
                    <p>{rev.comment}</p>
                    <span className="portal-item-meta">
                      {rev.pgId?.name || 'PG'} | {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
