import { useCallback, useEffect, useState } from 'react';
import {
  adminCreatePg,
  adminDeleteInquiry,
  adminDeletePg,
  adminDeleteReview,
  adminLogin,
  adminUpdateInquiry,
  adminUpdatePg,
  fetchAdminOverview,
} from '../services/pgService.js';
import { BENGALURU_AREAS } from '../utils/bengaluruAreas.js';
import './AdminPage.css';

const TOKEN_STORAGE_KEY = 'stayora_admin_token';

const EMPTY_ADD_FORM = {
  name: '',
  locality: 'Indiranagar',
  address: '',
  genderType: 'Co-living',
  monthlyRent: '',
  securityDeposit: '',
  sharingTypes: ['Single', 'Double'],
  amenities: ['Wi-Fi', 'Power backup'],
  ownerName: '',
  contactPhone: '',
  contactEmail: '',
  lat: '',
  lng: '',
  photoUrl: '',
};

const SHARING_CHOICES = ['Single', 'Double', 'Triple'];
const AMENITY_CHOICES = [
  'Wi-Fi',
  'Meals included',
  'Air conditioning',
  'Housekeeping',
  'Washing machine',
  'Power backup',
];

export default function AdminPage() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [email, setEmail] = useState('admin@stayora.local');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [activeTab, setActiveTab] = useState('pending');

  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState(EMPTY_ADD_FORM);
  const [savingAdd, setSavingAdd] = useState(false);

  const [editingPg, setEditingPg] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadOverview = useCallback(async (authToken) => {
    if (!authToken) return;
    setLoading(true);
    setActionError('');
    try {
      const data = await fetchAdminOverview(authToken);
      setOverview(data);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken('');
      }
      setActionError(err.message || 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadOverview(token);
    }
  }, [token, loadOverview]);

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await adminLogin(email, password);
      localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      setToken(res.token);
      setPassword('');
    } catch (err) {
      setLoginError(err.message || 'Sign-in failed.');
    } finally {
      setLoggingIn(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    setOverview(null);
  }

  async function handleApprovePg(pgId) {
    setActionError('');
    try {
      await adminUpdatePg(token, pgId, { verificationStatus: 'verified' });
      await loadOverview(token);
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleDeletePg(pgId, name) {
    setActionError('');
    try {
      await adminDeletePg(token, pgId);
      if (editingPg?._id === pgId) setEditingPg(null);
      await loadOverview(token);
    } catch (err) {
      setActionError(`Could not delete ${name}: ${err.message}`);
    }
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingPg) return;
    setSavingEdit(true);
    setActionError('');
    try {
      await adminUpdatePg(token, editingPg._id, {
        name: editingPg.name,
        locality: editingPg.locality,
        address: editingPg.address,
        genderType: editingPg.genderType,
        monthlyRent: editingPg.monthlyRent === '' ? null : Number(editingPg.monthlyRent),
        securityDeposit:
          editingPg.securityDeposit === '' ? null : Number(editingPg.securityDeposit),
        contactPhone: editingPg.contactPhone,
        verificationStatus: editingPg.verificationStatus,
      });
      setEditingPg(null);
      await loadOverview(token);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  function toggleAddList(field, value) {
    setAddForm((prev) => {
      const current = prev[field];
      return {
        ...prev,
        [field]: current.includes(value)
          ? current.filter((item) => item !== value)
          : [...current, value],
      };
    });
  }

  async function handleAddPgSubmit(e) {
    e.preventDefault();
    setSavingAdd(true);
    setActionError('');
    try {
      const photos = addForm.photoUrl.trim()
        ? [
            {
              url: addForm.photoUrl.trim(),
              license: 'owner-granted',
              attribution: addForm.ownerName.trim() || 'Admin added',
              permissionConfirmed: true,
            },
          ]
        : [];

      await adminCreatePg(token, {
        name: addForm.name,
        locality: addForm.locality,
        address: addForm.address,
        genderType: addForm.genderType,
        monthlyRent: addForm.monthlyRent ? Number(addForm.monthlyRent) : null,
        securityDeposit: addForm.securityDeposit ? Number(addForm.securityDeposit) : null,
        sharingTypes: addForm.sharingTypes,
        amenities: addForm.amenities,
        ownerName: addForm.ownerName,
        contactPhone: addForm.contactPhone,
        contactEmail: addForm.contactEmail || 'Not provided',
        location:
          addForm.lat && addForm.lng
            ? { lat: Number(addForm.lat), lng: Number(addForm.lng) }
            : null,
        photos,
        permissionGranted: true,
      });

      setAddForm(EMPTY_ADD_FORM);
      setShowAddForm(false);
      await loadOverview(token);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSavingAdd(false);
    }
  }

  async function handleDeleteReview(reviewId) {
    setActionError('');
    try {
      await adminDeleteReview(token, reviewId);
      await loadOverview(token);
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleInquiryStatus(inquiryId, status) {
    setActionError('');
    try {
      await adminUpdateInquiry(token, inquiryId, status);
      await loadOverview(token);
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleDeleteInquiry(inquiryId) {
    setActionError('');
    try {
      await adminDeleteInquiry(token, inquiryId);
      await loadOverview(token);
    } catch (err) {
      setActionError(err.message);
    }
  }

  if (!token) {
    return (
      <div className="container admin-login-wrap">
        <div className="admin-login-card">
          <h1>Admin portal sign in</h1>
          <p>
            Manage owner PG submissions, listings, public reviews, and visitor inquiries.
          </p>

          <form className="admin-login-form" onSubmit={handleLoginSubmit} noValidate>
            <label className="admin-field" htmlFor="admin-email">
              <span>Admin email</span>
              <input
                id="admin-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <label className="admin-field" htmlFor="admin-password">
              <span>Password</span>
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>

            {loginError && (
              <p className="admin-error" role="alert">
                {loginError}
              </p>
            )}

            <button type="submit" className="admin-primary-btn" disabled={loggingIn}>
              {loggingIn ? 'Signing in…' : 'Sign in to Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const pgs = overview?.pgs || [];
  const pendingPgs = pgs.filter((p) => p.verificationStatus === 'pending_review');
  const reviews = overview?.reviews || [];
  const inquiries = overview?.inquiries || [];
  const stats = overview?.stats || {
    pendingSubmissions: 0,
    publishedPgs: 0,
    totalReviews: 0,
    totalInquiries: 0,
  };

  return (
    <div className="container admin-page">
      <header className="admin-header">
        <div>
          <h1>Stayora Admin Console</h1>
          <p>Approve owner PG submissions, add or edit residences, moderate public reviews, and track inquiries.</p>
        </div>
        <div className="admin-header-actions">
          <button
            type="button"
            className="admin-primary-btn"
            onClick={() => setShowAddForm((prev) => !prev)}
          >
            {showAddForm ? 'Close Add PG' : '+ Add PG'}
          </button>
          <button type="button" className="admin-outline-btn" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      <div className="admin-stats-grid">
        <div className="admin-stat-box">
          <span>Pending owner submissions</span>
          <strong>{stats.pendingSubmissions}</strong>
        </div>
        <div className="admin-stat-box">
          <span>Published PGs</span>
          <strong>{stats.publishedPgs}</strong>
        </div>
        <div className="admin-stat-box">
          <span>Public reviews</span>
          <strong>{stats.totalReviews}</strong>
        </div>
        <div className="admin-stat-box">
          <span>Visit inquiries</span>
          <strong>{stats.totalInquiries}</strong>
        </div>
      </div>

      {actionError && (
        <p className="admin-error-banner" role="alert">
          {actionError}
        </p>
      )}

      {showAddForm && (
        <form className="admin-panel-card admin-add-form" onSubmit={handleAddPgSubmit} noValidate>
          <h2>Add PG directly (auto-published)</h2>
          <div className="admin-form-grid">
            <label className="admin-field" htmlFor="add-pg-name">
              <span>PG name *</span>
              <input
                id="add-pg-name"
                type="text"
                value={addForm.name}
                onChange={(e) => setAddForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </label>

            <label className="admin-field" htmlFor="add-pg-locality">
              <span>Locality *</span>
              <input
                id="add-pg-locality"
                type="text"
                list="admin-areas"
                value={addForm.locality}
                onChange={(e) => setAddForm((p) => ({ ...p, locality: e.target.value }))}
                required
              />
              <datalist id="admin-areas">
                {BENGALURU_AREAS.filter((a) => a !== 'All Bengaluru').map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </label>

            <label className="admin-field" htmlFor="add-pg-gender">
              <span>Category</span>
              <select
                id="add-pg-gender"
                value={addForm.genderType}
                onChange={(e) => setAddForm((p) => ({ ...p, genderType: e.target.value }))}
              >
                <option value="Boys">Boys</option>
                <option value="Girls">Girls</option>
                <option value="Co-living">Co-living</option>
                <option value="Not specified">Not specified</option>
              </select>
            </label>

            <label className="admin-field" htmlFor="add-pg-address">
              <span>Street address *</span>
              <input
                id="add-pg-address"
                type="text"
                value={addForm.address}
                onChange={(e) => setAddForm((p) => ({ ...p, address: e.target.value }))}
                required
              />
            </label>

            <label className="admin-field" htmlFor="add-pg-rent">
              <span>Monthly rent (₹)</span>
              <input
                id="add-pg-rent"
                type="number"
                min="0"
                value={addForm.monthlyRent}
                onChange={(e) => setAddForm((p) => ({ ...p, monthlyRent: e.target.value }))}
              />
            </label>

            <label className="admin-field" htmlFor="add-pg-deposit">
              <span>Security deposit (₹)</span>
              <input
                id="add-pg-deposit"
                type="number"
                min="0"
                value={addForm.securityDeposit}
                onChange={(e) => setAddForm((p) => ({ ...p, securityDeposit: e.target.value }))}
              />
            </label>

            <label className="admin-field" htmlFor="add-pg-owner">
              <span>Owner name *</span>
              <input
                id="add-pg-owner"
                type="text"
                value={addForm.ownerName}
                onChange={(e) => setAddForm((p) => ({ ...p, ownerName: e.target.value }))}
                required
              />
            </label>

            <label className="admin-field" htmlFor="add-pg-phone">
              <span>Contact phone *</span>
              <input
                id="add-pg-phone"
                type="tel"
                value={addForm.contactPhone}
                onChange={(e) => setAddForm((p) => ({ ...p, contactPhone: e.target.value }))}
                required
              />
            </label>

            <label className="admin-field" htmlFor="add-pg-photo">
              <span>Photo path or URL (optional)</span>
              <input
                id="add-pg-photo"
                type="text"
                placeholder="/uploads/room-studio.jpg or https://..."
                value={addForm.photoUrl}
                onChange={(e) => setAddForm((p) => ({ ...p, photoUrl: e.target.value }))}
              />
            </label>
          </div>

          <div className="admin-check-row">
            <span>Sharing:</span>
            {SHARING_CHOICES.map((opt) => (
              <label key={opt} className="admin-check-pill">
                <input
                  type="checkbox"
                  checked={addForm.sharingTypes.includes(opt)}
                  onChange={() => toggleAddList('sharingTypes', opt)}
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>

          <div className="admin-check-row">
            <span>Amenities:</span>
            {AMENITY_CHOICES.map((opt) => (
              <label key={opt} className="admin-check-pill">
                <input
                  type="checkbox"
                  checked={addForm.amenities.includes(opt)}
                  onChange={() => toggleAddList('amenities', opt)}
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>

          <button type="submit" className="admin-primary-btn" disabled={savingAdd}>
            {savingAdd ? 'Publishing…' : 'Publish PG listing'}
          </button>
        </form>
      )}

      {editingPg && (
        <form className="admin-panel-card admin-add-form" onSubmit={handleSaveEdit}>
          <h2>Edit: {editingPg.name}</h2>
          <div className="admin-form-grid">
            <label className="admin-field" htmlFor="edit-name">
              <span>Name</span>
              <input
                id="edit-name"
                type="text"
                value={editingPg.name}
                onChange={(e) => setEditingPg((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </label>
            <label className="admin-field" htmlFor="edit-locality">
              <span>Locality</span>
              <input
                id="edit-locality"
                type="text"
                value={editingPg.locality}
                onChange={(e) => setEditingPg((p) => ({ ...p, locality: e.target.value }))}
                required
              />
            </label>
            <label className="admin-field" htmlFor="edit-gender">
              <span>Category</span>
              <select
                id="edit-gender"
                value={editingPg.genderType}
                onChange={(e) => setEditingPg((p) => ({ ...p, genderType: e.target.value }))}
              >
                <option value="Boys">Boys</option>
                <option value="Girls">Girls</option>
                <option value="Co-living">Co-living</option>
                <option value="Not specified">Not specified</option>
              </select>
            </label>
            <label className="admin-field" htmlFor="edit-rent">
              <span>Monthly rent (₹)</span>
              <input
                id="edit-rent"
                type="number"
                value={editingPg.monthlyRent ?? ''}
                onChange={(e) => setEditingPg((p) => ({ ...p, monthlyRent: e.target.value }))}
              />
            </label>
            <label className="admin-field" htmlFor="edit-phone">
              <span>Phone</span>
              <input
                id="edit-phone"
                type="text"
                value={editingPg.contactPhone}
                onChange={(e) => setEditingPg((p) => ({ ...p, contactPhone: e.target.value }))}
              />
            </label>
            <label className="admin-field" htmlFor="edit-status">
              <span>Status</span>
              <select
                id="edit-status"
                value={editingPg.verificationStatus}
                onChange={(e) =>
                  setEditingPg((p) => ({ ...p, verificationStatus: e.target.value }))
                }
              >
                <option value="verified">Verified (Published)</option>
                <option value="pending_review">Pending Review (Hidden)</option>
                <option value="osm_community">OSM Community (Published)</option>
              </select>
            </label>
          </div>
          <div className="admin-row-actions">
            <button type="submit" className="admin-primary-btn" disabled={savingEdit}>
              {savingEdit ? 'Saving…' : 'Save changes'}
            </button>
            <button
              type="button"
              className="admin-outline-btn"
              onClick={() => setEditingPg(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="admin-tabs" role="tablist" aria-label="Admin sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pending'}
          className={`admin-tab-btn ${activeTab === 'pending' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('pending')}
        >
          Pending submissions ({pendingPgs.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pgs'}
          className={`admin-tab-btn ${activeTab === 'pgs' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('pgs')}
        >
          All PG listings ({pgs.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'reviews'}
          className={`admin-tab-btn ${activeTab === 'reviews' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('reviews')}
        >
          Public reviews ({reviews.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'inquiries'}
          className={`admin-tab-btn ${activeTab === 'inquiries' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('inquiries')}
        >
          Visit inquiries ({inquiries.length})
        </button>
      </div>

      {loading && !overview ? (
        <p className="admin-empty-text">Loading admin records…</p>
      ) : activeTab === 'pending' ? (
        <div className="admin-panel-card">
          {pendingPgs.length === 0 ? (
            <p className="admin-empty-text">No pending owner submissions right now.</p>
          ) : (
            <ul className="admin-list">
              {pendingPgs.map((pg) => (
                <li key={pg._id} className="admin-list-item">
                  <div className="admin-item-info">
                    <strong>{pg.name}</strong>
                    <p>
                      {pg.locality}, {pg.address}
                    </p>
                    <p className="admin-item-meta">
                      Category: {pg.genderType} | Rent:{' '}
                      {typeof pg.monthlyRent === 'number' ? `₹${pg.monthlyRent}` : 'Not provided'} |
                      Owner: {pg.ownerName} ({pg.contactPhone}) | Photos: {pg.photos?.length || 0}
                    </p>
                  </div>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      className="admin-primary-btn"
                      onClick={() => handleApprovePg(pg._id)}
                    >
                      Approve &amp; publish
                    </button>
                    <button
                      type="button"
                      className="admin-outline-btn"
                      onClick={() => setEditingPg({ ...pg })}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="admin-danger-btn"
                      onClick={() => handleDeletePg(pg._id, pg.name)}
                    >
                      Reject
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : activeTab === 'pgs' ? (
        <div className="admin-panel-card">
          {pgs.length === 0 ? (
            <p className="admin-empty-text">No PG listings in MongoDB.</p>
          ) : (
            <ul className="admin-list">
              {pgs.map((pg) => (
                <li key={pg._id} className="admin-list-item">
                  <div className="admin-item-info">
                    <strong>{pg.name}</strong>
                    <p>
                      {pg.locality} — {pg.address}
                    </p>
                    <p className="admin-item-meta">
                      Status: {pg.verificationStatus} | Category: {pg.genderType} | Rent:{' '}
                      {typeof pg.monthlyRent === 'number' ? `₹${pg.monthlyRent}` : 'Not provided'} |
                      Reviews: {pg.reviewCount || 0}
                    </p>
                  </div>
                  <div className="admin-row-actions">
                    {pg.verificationStatus === 'pending_review' && (
                      <button
                        type="button"
                        className="admin-primary-btn"
                        onClick={() => handleApprovePg(pg._id)}
                      >
                        Approve
                      </button>
                    )}
                    <button
                      type="button"
                      className="admin-outline-btn"
                      onClick={() => setEditingPg({ ...pg })}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="admin-danger-btn"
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
      ) : activeTab === 'reviews' ? (
        <div className="admin-panel-card">
          {reviews.length === 0 ? (
            <p className="admin-empty-text">No public reviews submitted yet.</p>
          ) : (
            <ul className="admin-list">
              {reviews.map((rev) => (
                <li key={rev._id} className="admin-list-item">
                  <div className="admin-item-info">
                    <strong>
                      {rev.reviewerName} ({rev.rating} / 5)
                    </strong>
                    <p>{rev.comment}</p>
                    <p className="admin-item-meta">
                      PG: {rev.pgId?.name || 'Unknown'} ({rev.pgId?.locality || 'Bengaluru'})
                    </p>
                  </div>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      className="admin-danger-btn"
                      onClick={() => handleDeleteReview(rev._id)}
                    >
                      Delete review
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="admin-panel-card">
          {inquiries.length === 0 ? (
            <p className="admin-empty-text">No visit inquiries yet.</p>
          ) : (
            <ul className="admin-list">
              {inquiries.map((inq) => (
                <li key={inq._id} className="admin-list-item">
                  <div className="admin-item-info">
                    <strong>
                      {inq.referenceId}: {inq.name} ({inq.phone})
                    </strong>
                    <p>
                      PG: {inq.pgId?.name || 'Unknown'} | Visit date: {inq.preferredDate}
                    </p>
                    {inq.notes && <p className="admin-item-meta">Notes: {inq.notes}</p>}
                  </div>
                  <div className="admin-row-actions">
                    <select
                      aria-label={`Status for ${inq.referenceId}`}
                      value={inq.status || 'pending'}
                      onChange={(e) => handleInquiryStatus(inq._id, e.target.value)}
                      className="admin-status-select"
                    >
                      <option value="pending">Pending</option>
                      <option value="contacted">Contacted</option>
                      <option value="closed">Closed</option>
                    </select>
                    <button
                      type="button"
                      className="admin-danger-btn"
                      onClick={() => handleDeleteInquiry(inq._id)}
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
    </div>
  );
}
