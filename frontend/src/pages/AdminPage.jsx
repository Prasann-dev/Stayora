import { useCallback, useEffect, useState } from 'react';
import PgMap from '../components/PgMap.jsx';
import RoleGuardNotice from '../components/RoleGuardNotice.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import {
  adminCreatePg,
  adminDeletePg,
  adminDeleteReview,
  adminDeleteUser,
  adminUpdateComplaint,
  adminUpdatePg,
  adminUpdateUser,
  fetchAdminOverview,
  resolveImageUrl,
} from '../services/pgService.js';
import { getAreasForCity, STAYORA_CITIES } from '../utils/bengaluruAreas.js';
import { formatInr } from '../utils/formatters.js';
import '../styles/dashboard.css';

const AMENITY_OPTIONS = [
  'Wi-Fi',
  'Meals included',
  'Housekeeping',
  'Washing machine',
  'Power backup',
  'CCTV / Security',
];

const SHARING_OPTIONS = ['Single', 'Double', 'Triple'];

function createEmptyAdminForm() {
  return {
    name: '',
    city: 'Bengaluru',
    locality: 'Koramangala',
    address: '',
    monthlyRent: '',
    securityDeposit: '',
    genderType: 'Co-living',
    sharingTypes: [],
    amenities: [],
    ownerName: '',
    contactPhone: '',
    contactEmail: '',
    photoUrl: '',
    permissionGranted: true,
  };
}

function statusBadgeClass(status) {
  if (status === 'verified' || status === 'accepted' || status === 'active' || status === 'resolved') {
    return 'portal-badge--success';
  }
  if (status === 'rejected' || status === 'suspended' || status === 'open' || status === 'cancelled') {
    return 'portal-badge--danger';
  }
  return 'portal-badge--warn';
}

export default function AdminPage() {
  const { user, token, authLoading, login, logout } = useAuth();
  const { navigate } = useStayora();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState('pending');

  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState(createEmptyAdminForm);
  const [savingNewPg, setSavingNewPg] = useState(false);

  const [rejectReasons, setRejectReasons] = useState({});
  const [complaintNotes, setComplaintNotes] = useState({});
  const [complaintStatus, setComplaintStatus] = useState({});
  const [viewedPg, setViewedPg] = useState(null);

  const loadOverview = useCallback(
    async (signal) => {
      if (!token || user?.role !== 'admin') return;
      setLoading(true);
      setActionError('');
      try {
        const data = await fetchAdminOverview(token, signal);
        setOverview(data);
      } catch (err) {
        if (err.name === 'AbortError') return;
        setActionError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [token, user?.role]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview]);

  async function handleAdminSignIn(e) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      await login({ email, password, role: 'admin' });
      setPassword('');
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoggingIn(false);
    }
  }

  if (authLoading) {
    return (
      <section className="container portal-page">
        <p className="portal-empty">Checking admin permissions...</p>
      </section>
    );
  }

  if (user && user.role !== 'admin') {
    return (
      <RoleGuardNotice
        requiredRole="admin"
        title="Admin access restricted"
        description="Only Stayora administrators can open the verification and platform control console."
      />
    );
  }

  if (!user) {
    return (
      <section className="container portal-auth-wrap">
        <div className="portal-auth-card">
          <div className="portal-auth-head">
            <h1>Admin Sign In</h1>
            <p>Enter your administrator credentials to manage PG approvals, users, and complaints.</p>
          </div>
          <form className="portal-form" onSubmit={handleAdminSignIn}>
            <label className="portal-field">
              Admin Email
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@stayora.local"
              />
            </label>
            <label className="portal-field">
              Password
              <div className="portal-password-row">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                />
                <button
                  type="button"
                  className="portal-btn-outline"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>
            {loginError && (
              <p className="portal-banner-error" role="alert">
                {loginError}
              </p>
            )}
            <button type="submit" className="portal-btn-primary" disabled={loggingIn}>
              {loggingIn ? 'Verifying...' : 'Sign in to Admin Console'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const stats = overview?.stats || {};
  const pgs = overview?.pgs || [];
  const users = overview?.users || [];
  const reviews = overview?.reviews || [];
  const complaints = overview?.complaints || [];
  const pendingPgs = pgs.filter((p) => p.verificationStatus === 'pending_review');

  function toggleListValue(field, value) {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter((item) => item !== value)
        : [...prev[field], value],
    }));
  }

  async function handleAddPg(e) {
    e.preventDefault();
    setActionError('');
    setNotice('');
    setSavingNewPg(true);
    try {
      const photos = form.photoUrl.trim()
        ? [
            {
              url: form.photoUrl.trim(),
              license: 'owner-granted',
              attribution: form.ownerName.trim() || 'Property owner',
              permissionConfirmed: true,
            },
          ]
        : [];

      await adminCreatePg(token, {
        ...form,
        monthlyRent: form.monthlyRent === '' ? null : Number(form.monthlyRent),
        securityDeposit: form.securityDeposit === '' ? null : Number(form.securityDeposit),
        photos,
      });

      setForm(createEmptyAdminForm());
      setShowAddForm(false);
      setNotice('Verified PG created and published.');
      await loadOverview();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSavingNewPg(false);
    }
  }

  async function handlePgUpdate(pgId, updates, msg) {
    setActionError('');
    setNotice('');
    try {
      await adminUpdatePg(token, pgId, updates);
      setNotice(msg);
      await loadOverview();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleVerifyDocuments(pg) {
    const updatedDocs = (pg.documents || []).map((doc) => ({ ...doc, verified: true }));
    await handlePgUpdate(
      pg._id,
      { documents: updatedDocs, verificationStatus: 'verified' },
      `Verified documents and published "${pg.name}".`
    );
  }

  async function handleDeletePg(pgId, name) {
    if (!window.confirm(`Delete "${name}" and all related records?`)) return;
    setActionError('');
    try {
      await adminDeletePg(token, pgId);
      setNotice(`Deleted "${name}".`);
      await loadOverview();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleUserStatus(userObj) {
    const nextStatus = userObj.status === 'active' ? 'suspended' : 'active';
    setActionError('');
    try {
      await adminUpdateUser(token, userObj._id, nextStatus);
      setNotice(`${userObj.name} marked ${nextStatus}.`);
      await loadOverview();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleDeleteUser(userObj) {
    if (!window.confirm(`Delete ${userObj.role} account "${userObj.email}"?`)) return;
    setActionError('');
    try {
      await adminDeleteUser(token, userObj._id);
      setNotice(`Removed ${userObj.email}.`);
      await loadOverview();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleSaveComplaint(cmp) {
    setActionError('');
    try {
      await adminUpdateComplaint(token, cmp._id, {
        status: complaintStatus[cmp._id] || cmp.status,
        adminNotes: complaintNotes[cmp._id] ?? cmp.adminNotes ?? '',
      });
      setNotice(`Updated complaint ${cmp.referenceId}.`);
      await loadOverview();
    } catch (err) {
      setActionError(err.message);
    }
  }

  return (
    <section className="container portal-page">
      <header className="portal-header">
        <div>
          <h1>Admin Control Console</h1>
          <p className="portal-subtitle">
            Verify owner submissions & documents, manage users, handle complaints, and moderate reviews.
          </p>
        </div>
        <div className="portal-actions">
          <button
            type="button"
            className="portal-btn-primary"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            {showAddForm ? 'Close Add PG' : 'Add Verified PG'}
          </button>
          <button type="button" className="portal-btn-outline" onClick={() => loadOverview()}>
            Refresh
          </button>
          <button type="button" className="portal-btn-outline" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <div className="portal-stats-grid">
        <div className="portal-stat-card">
          <span>Total / Pending PGs</span>
          <strong>
            {stats.totalPgs ?? 0} / {stats.pendingSubmissions ?? 0}
          </strong>
        </div>
        <div className="portal-stat-card">
          <span>Students / Owners</span>
          <strong>
            {stats.totalStudents ?? 0} / {stats.totalOwners ?? 0}
          </strong>
        </div>
        <div className="portal-stat-card">
          <span>Published / Rejected PGs</span>
          <strong>
            {stats.publishedPgs ?? 0} / {stats.rejectedPgs ?? 0}
          </strong>
        </div>
        <div className="portal-stat-card">
          <span>Open Complaints / Reviews</span>
          <strong>
            {stats.openComplaints ?? 0} / {stats.totalReviews ?? 0}
          </strong>
        </div>
      </div>

      {actionError && (
        <p className="portal-banner-error" role="alert">
          {actionError}
        </p>
      )}
      {notice && <p className="portal-banner-success">{notice}</p>}

      {showAddForm && (
        <form className="portal-panel portal-form" onSubmit={handleAddPg}>
          <h2>Add & Publish PG Listing</h2>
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
                list="admin-city-areas"
                value={form.locality}
                onChange={(e) => setForm({ ...form, locality: e.target.value })}
                placeholder="Neighborhood or sector"
              />
              <datalist id="admin-city-areas">
                {getAreasForCity(form.city)
                  .filter((a) => a !== 'All Areas')
                  .map((area) => (
                    <option key={area} value={area} />
                  ))}
              </datalist>
            </label>
            <label className="portal-field">
              Gender Type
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
              Address *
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
              Owner Name *
              <input
                type="text"
                required
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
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
              Photo URL
              <input
                type="url"
                value={form.photoUrl}
                onChange={(e) => setForm({ ...form, photoUrl: e.target.value })}
                placeholder="https://..."
              />
            </label>
          </div>

          <div className="portal-check-row">
            <span>Sharing:</span>
            {SHARING_OPTIONS.map((item) => (
              <label key={item} className="portal-check-pill">
                <input
                  type="checkbox"
                  checked={form.sharingTypes.includes(item)}
                  onChange={() => toggleListValue('sharingTypes', item)}
                />
                {item}
              </label>
            ))}
          </div>

          <div className="portal-check-row">
            <span>Amenities:</span>
            {AMENITY_OPTIONS.map((item) => (
              <label key={item} className="portal-check-pill">
                <input
                  type="checkbox"
                  checked={form.amenities.includes(item)}
                  onChange={() => toggleListValue('amenities', item)}
                />
                {item}
              </label>
            ))}
          </div>

          <div className="portal-row-actions">
            <button type="submit" className="portal-btn-primary" disabled={savingNewPg}>
              {savingNewPg ? 'Publishing...' : 'Publish Verified PG'}
            </button>
          </div>
        </form>
      )}

      <div className="portal-tabs" role="tablist" aria-label="Admin sections">
        <button
          type="button"
          className={`portal-tab-btn ${tab === 'pending' ? 'is-active' : ''}`}
          onClick={() => setTab('pending')}
        >
          Pending Approval ({pendingPgs.length})
        </button>
        <button
          type="button"
          className={`portal-tab-btn ${tab === 'pgs' ? 'is-active' : ''}`}
          onClick={() => setTab('pgs')}
        >
          All PGs ({pgs.length})
        </button>
        <button
          type="button"
          className={`portal-tab-btn ${tab === 'users' ? 'is-active' : ''}`}
          onClick={() => setTab('users')}
        >
          Users ({users.length})
        </button>
        <button
          type="button"
          className={`portal-tab-btn ${tab === 'complaints' ? 'is-active' : ''}`}
          onClick={() => setTab('complaints')}
        >
          Complaints ({complaints.length})
        </button>
        <button
          type="button"
          className={`portal-tab-btn ${tab === 'reviews' ? 'is-active' : ''}`}
          onClick={() => setTab('reviews')}
        >
          Reviews ({reviews.length})
        </button>
      </div>

      {loading && !overview && <p className="portal-empty">Loading platform data...</p>}

      {overview && tab === 'pending' && (
        <div className="portal-panel">
          <h2>Owner PG Submissions Awaiting Verification</h2>
          {pendingPgs.length === 0 ? (
            <p className="portal-empty">All owner PG submissions have been reviewed.</p>
          ) : (
            <ul className="portal-list">
              {pendingPgs.map((pg) => (
                <li key={pg._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <div className="portal-item-title-row">
                      <strong>{pg.name}</strong>
                      <span className="portal-badge portal-badge--warn">pending verification</span>
                    </div>
                    <p>
                      {pg.locality} | {pg.genderType} | Rent: {formatInr(pg.monthlyRent)}
                    </p>
                    <span className="portal-item-meta">
                      Owner: {pg.ownerName} ({pg.ownerId?.email || pg.contactEmail || pg.contactPhone})
                      | Photos: {pg.photos?.length || 0}
                    </span>
                    {pg.documents?.length > 0 && (
                      <div className="portal-doc-links">
                        {pg.documents.map((doc, idx) => (
                          <a
                            key={`${doc.url}-${idx}`}
                            href={doc.url}
                            target="_blank"
                            rel="noreferrer"
                            className="portal-doc-link"
                          >
                            Verify Doc: {doc.title} ({doc.verified ? 'verified' : 'unverified'}) — {doc.url}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="portal-row-actions">
                    <button
                      type="button"
                      className="portal-btn-outline"
                      onClick={() => setViewedPg(pg)}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      className="portal-btn-primary"
                      onClick={() => handleVerifyDocuments(pg)}
                    >
                      Verify Docs & Approve
                    </button>
                    <input
                      type="text"
                      className="portal-inline-input"
                      placeholder="Rejection reason"
                      value={rejectReasons[pg._id] || ''}
                      onChange={(e) =>
                        setRejectReasons((prev) => ({ ...prev, [pg._id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="portal-btn-danger"
                      onClick={() =>
                        handlePgUpdate(
                          pg._id,
                          {
                            verificationStatus: 'rejected',
                            rejectionReason:
                              rejectReasons[pg._id]?.trim() ||
                              'Incomplete property details or verification document.',
                          },
                          `Rejected "${pg.name}".`
                        )
                      }
                    >
                      Reject
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {overview && tab === 'pgs' && (
        <div className="portal-panel">
          <h2>All PG Listings</h2>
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
                    {pg.locality} | {pg.genderType} | {formatInr(pg.monthlyRent)}
                  </p>
                  <span className="portal-item-meta">
                    Owner: {pg.ownerName} | Reviews: {pg.reviewCount || 0}
                  </span>
                </div>
                <div className="portal-row-actions">
                  <button
                    type="button"
                    className="portal-btn-outline"
                    onClick={() => setViewedPg(pg)}
                  >
                    View
                  </button>
                  <select
                    className="portal-inline-select"
                    value={pg.verificationStatus}
                    aria-label={`Verification status for ${pg.name}`}
                    onChange={(e) =>
                      handlePgUpdate(
                        pg._id,
                        { verificationStatus: e.target.value },
                        `Updated "${pg.name}" to ${e.target.value}.`
                      )
                    }
                  >
                    <option value="verified">verified</option>
                    <option value="pending_review">pending_review</option>
                    <option value="rejected">rejected</option>
                    <option value="osm_community">osm_community</option>
                  </select>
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
        </div>
      )}

      {overview && tab === 'users' && (
        <div className="portal-panel">
          <h2>Students & PG Owners</h2>
          {users.length === 0 ? (
            <p className="portal-empty">No registered students or owners yet.</p>
          ) : (
            <ul className="portal-list">
              {users.map((u) => (
                <li key={u._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <div className="portal-item-title-row">
                      <strong>{u.name}</strong>
                      <span className="portal-badge">{u.role}</span>
                      <span className={`portal-badge ${statusBadgeClass(u.status)}`}>
                        {u.status}
                      </span>
                    </div>
                    <p>
                      {u.email} {u.phone ? `| ${u.phone}` : ''}
                    </p>
                  </div>
                  <div className="portal-row-actions">
                    <button
                      type="button"
                      className="portal-btn-outline"
                      onClick={() => handleUserStatus(u)}
                    >
                      {u.status === 'active' ? 'Suspend' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      className="portal-btn-danger"
                      onClick={() => handleDeleteUser(u)}
                    >
                      Delete user
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {overview && tab === 'complaints' && (
        <div className="portal-panel">
          <h2>Student Complaints & Safety Reports</h2>
          {complaints.length === 0 ? (
            <p className="portal-empty">No student complaints filed.</p>
          ) : (
            <ul className="portal-list">
              {complaints.map((cmp) => (
                <li key={cmp._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <div className="portal-item-title-row">
                      <strong>{cmp.subject}</strong>
                      <span className={`portal-badge ${statusBadgeClass(cmp.status)}`}>
                        {cmp.status}
                      </span>
                    </div>
                    <p>
                      {cmp.pgId?.name || 'PG'} | By: {cmp.studentId?.name || 'Student'} ({cmp.studentId?.email})
                    </p>
                    <p>{cmp.description}</p>
                    <span className="portal-item-meta">Ref: {cmp.referenceId}</span>
                  </div>
                  <div className="portal-row-actions">
                    <select
                      className="portal-inline-select"
                      value={complaintStatus[cmp._id] || cmp.status}
                      onChange={(e) =>
                        setComplaintStatus((prev) => ({ ...prev, [cmp._id]: e.target.value }))
                      }
                    >
                      <option value="open">open</option>
                      <option value="in_review">in_review</option>
                      <option value="resolved">resolved</option>
                    </select>
                    <input
                      type="text"
                      className="portal-inline-input"
                      placeholder="Resolution notes"
                      value={complaintNotes[cmp._id] ?? cmp.adminNotes ?? ''}
                      onChange={(e) =>
                        setComplaintNotes((prev) => ({ ...prev, [cmp._id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="portal-btn-primary"
                      onClick={() => handleSaveComplaint(cmp)}
                    >
                      Update
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {overview && tab === 'reviews' && (
        <div className="portal-panel">
          <h2>Public Review Moderation</h2>
          {reviews.length === 0 ? (
            <p className="portal-empty">No reviews posted yet.</p>
          ) : (
            <ul className="portal-list">
              {reviews.map((rev) => (
                <li key={rev._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <strong>
                      {rev.reviewerName} - {rev.rating} / 5 stars
                    </strong>
                    <p>{rev.comment}</p>
                    <span className="portal-item-meta">PG: {rev.pgId?.name || 'Removed'}</span>
                  </div>
                  <div className="portal-row-actions">
                    <button
                      type="button"
                      className="portal-btn-danger"
                      onClick={async () => {
                        setActionError('');
                        try {
                          await adminDeleteReview(token, rev._id);
                          setNotice('Review deleted and rating recalculated.');
                          await loadOverview();
                        } catch (err) {
                          setActionError(err.message);
                        }
                      }}
                    >
                      Remove review
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {viewedPg && (
        <div
          className="admin-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-view-pg-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewedPg(null);
          }}
        >
          <div className="admin-modal-card">
            <div className="admin-modal-head">
              <div>
                <div className="portal-item-title-row">
                  <h2 id="admin-view-pg-title">{viewedPg.name}</h2>
                  <span className={`portal-badge ${statusBadgeClass(viewedPg.verificationStatus)}`}>
                    {viewedPg.verificationStatus}
                  </span>
                </div>
                <p className="portal-subtitle">
                  {viewedPg.locality}, {viewedPg.city || 'Bengaluru'} · {viewedPg.address}
                </p>
              </div>
              <button
                type="button"
                className="portal-btn-outline"
                onClick={() => setViewedPg(null)}
              >
                Close
              </button>
            </div>

            {viewedPg.photos?.length > 0 ? (
              <div className="admin-modal-photos">
                {viewedPg.photos.map((photo, idx) => (
                  <figure key={`${photo.url}-${idx}`} className="admin-modal-photo-card">
                    <img
                      src={resolveImageUrl(photo.url)}
                      alt={`${viewedPg.name} preview ${idx + 1}`}
                    />
                    <figcaption>
                      {photo.license || 'owner-granted'}
                      {photo.attribution ? ` · ${photo.attribution}` : ''}
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <p className="portal-empty">No photos uploaded with this submission.</p>
            )}

            <div className="admin-modal-facts">
              <div>
                <span>Monthly Rent</span>
                <strong>{formatInr(viewedPg.monthlyRent)}</strong>
              </div>
              <div>
                <span>Security Deposit</span>
                <strong>{formatInr(viewedPg.securityDeposit)}</strong>
              </div>
              <div>
                <span>Category</span>
                <strong>{viewedPg.genderType || 'Co-living'}</strong>
              </div>
              <div>
                <span>Room Sharing</span>
                <strong>
                  {viewedPg.sharingTypes?.length ? viewedPg.sharingTypes.join(', ') : 'Not specified'}
                </strong>
              </div>
              <div>
                <span>Coordinates</span>
                <strong>
                  {typeof viewedPg.location?.lat === 'number' &&
                  typeof viewedPg.location?.lng === 'number'
                    ? `${viewedPg.location.lat}, ${viewedPg.location.lng}`
                    : 'Not provided'}
                </strong>
              </div>
              <div>
                <span>Owner & Contact</span>
                <strong>
                  {viewedPg.ownerName} · {viewedPg.contactPhone || 'No phone'}
                  {viewedPg.ownerId?.email || viewedPg.contactEmail
                    ? ` (${viewedPg.ownerId?.email || viewedPg.contactEmail})`
                    : ''}
                </strong>
              </div>
              <div>
                <span>Source</span>
                <strong>{viewedPg.sourceName || viewedPg.sourceType || 'Owner Submission'}</strong>
              </div>
            </div>

            {viewedPg.amenities?.length > 0 && (
              <div className="admin-modal-section">
                <span className="admin-modal-label">Amenities</span>
                <div className="portal-check-row">
                  {viewedPg.amenities.map((item) => (
                    <span key={item} className="portal-badge">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="admin-modal-section">
              <span className="admin-modal-label">Verification Documents</span>
              {viewedPg.documents?.length > 0 ? (
                <ul className="admin-doc-list">
                  {viewedPg.documents.map((doc, idx) => (
                    <li key={`${doc.url}-${idx}`} className="admin-doc-item">
                      <div className="admin-doc-meta">
                        <strong>{doc.title || 'Verification Document'}</strong>
                        <span
                          className={`portal-badge ${
                            doc.verified ? 'portal-badge--success' : 'portal-badge--warn'
                          }`}
                        >
                          {doc.verified ? 'verified' : 'unverified'}
                        </span>
                      </div>
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noreferrer"
                        className="admin-doc-url"
                      >
                        {doc.url}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="portal-empty">No verification documents provided.</p>
              )}
            </div>

            {(typeof viewedPg.location?.lat === 'number' || viewedPg.address) && (
              <PgMap
                lat={viewedPg.location?.lat ?? null}
                lng={viewedPg.location?.lng ?? null}
                query={[viewedPg.name, viewedPg.address, viewedPg.locality, 'Bengaluru']
                  .filter(Boolean)
                  .join(', ')}
                height="200px"
                title={`${viewedPg.name} map preview`}
              />
            )}

            {viewedPg.rejectionReason && (
              <p className="portal-banner-error">
                Rejection reason: {viewedPg.rejectionReason}
              </p>
            )}

            <div className="admin-modal-footer">
              {viewedPg.verificationStatus === 'pending_review' && (
                <>
                  <button
                    type="button"
                    className="portal-btn-primary"
                    onClick={async () => {
                      await handleVerifyDocuments(viewedPg);
                      setViewedPg(null);
                    }}
                  >
                    Verify Docs & Approve
                  </button>
                  <button
                    type="button"
                    className="portal-btn-danger"
                    onClick={async () => {
                      await handlePgUpdate(
                        viewedPg._id,
                        {
                          verificationStatus: 'rejected',
                          rejectionReason:
                            rejectReasons[viewedPg._id]?.trim() ||
                            'Incomplete property details or verification document.',
                        },
                        `Rejected "${viewedPg.name}".`
                      );
                      setViewedPg(null);
                    }}
                  >
                    Reject
                  </button>
                </>
              )}
              <button
                type="button"
                className="portal-btn-outline"
                onClick={() => {
                  const id = viewedPg._id;
                  setViewedPg(null);
                  navigate(`/pg/${id}`);
                }}
              >
                Open Full Page ↗
              </button>
              <button
                type="button"
                className="portal-btn-outline"
                onClick={() => setViewedPg(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
