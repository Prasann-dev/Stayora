import { useCallback, useEffect, useState } from 'react';
import RoleGuardNotice from '../components/RoleGuardNotice.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import {
  cancelStudentBooking,
  createStudentComplaint,
  fetchPgListings,
  fetchStudentDashboard,
} from '../services/pgService.js';
import { formatInr } from '../utils/formatters.js';
import '../styles/dashboard.css';

function statusBadgeClass(status) {
  if (status === 'accepted' || status === 'resolved' || status === 'verified') {
    return 'portal-badge--success';
  }
  if (status === 'rejected' || status === 'cancelled' || status === 'open') {
    return 'portal-badge--danger';
  }
  return 'portal-badge--warn';
}

export default function StudentDashboardPage() {
  const { user, token, authLoading } = useAuth();
  const { navigate, toggleSave } = useStayora();

  const [tab, setTab] = useState('bookings');
  const [data, setData] = useState(null);
  const [pgOptions, setPgOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [complaintPgId, setComplaintPgId] = useState('');
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [submittingComplaint, setSubmittingComplaint] = useState(false);

  const loadDashboard = useCallback(
    async (signal) => {
      if (!token || user?.role !== 'student') return;
      setLoading(true);
      setError('');
      try {
        const [dash, pgsResult] = await Promise.all([
          fetchStudentDashboard(token, signal),
          fetchPgListings({}, signal),
        ]);
        setData(dash);
        const list = pgsResult.items || [];
        setPgOptions(list);
        if (list.length > 0 && !complaintPgId) {
          setComplaintPgId(list[0]._id);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [token, user?.role, complaintPgId]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  if (authLoading) {
    return (
      <section className="container portal-page">
        <p className="portal-empty">Loading student workspace...</p>
      </section>
    );
  }

  if (!user || user.role !== 'student') {
    return (
      <RoleGuardNotice
        requiredRole="student"
        title="Student sign-in required"
        description="Sign in with a student account to view your PG booking requests, visit enquiries, shortlist, reviews, and complaints."
      />
    );
  }

  const bookings = data?.bookings || [];
  const inquiries = data?.inquiries || [];
  const shortlist = data?.shortlist || [];
  const reviews = data?.reviews || [];
  const complaints = data?.complaints || [];

  async function handleCancelBooking(bookingId) {
    setError('');
    setNotice('');
    try {
      await cancelStudentBooking(token, bookingId);
      setNotice('Booking request cancelled.');
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSubmitComplaint(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmittingComplaint(true);
    try {
      const created = await createStudentComplaint(token, {
        pgId: complaintPgId,
        subject: complaintSubject,
        description: complaintDesc,
      });
      setNotice(`Complaint ${created.referenceId} submitted to Stayora admins.`);
      setComplaintSubject('');
      setComplaintDesc('');
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingComplaint(false);
    }
  }

  return (
    <section className="container portal-page">
      <header className="portal-header">
        <div>
          <h1>Student Dashboard</h1>
          <p className="portal-subtitle">
            Signed in as {user.name} ({user.email})
          </p>
        </div>
        <div className="portal-actions">
          <button type="button" className="portal-btn-primary" onClick={() => navigate('/')}>
            Browse Bengaluru PGs
          </button>
          <button type="button" className="portal-btn-outline" onClick={() => loadDashboard()}>
            Refresh
          </button>
        </div>
      </header>

      <div className="portal-stats-grid">
        <div className="portal-stat-card">
          <span>Booking requests</span>
          <strong>{bookings.length}</strong>
        </div>
        <div className="portal-stat-card">
          <span>Visit enquiries</span>
          <strong>{inquiries.length}</strong>
        </div>
        <div className="portal-stat-card">
          <span>Saved PGs</span>
          <strong>{shortlist.length}</strong>
        </div>
        <div className="portal-stat-card">
          <span>Complaints filed</span>
          <strong>{complaints.length}</strong>
        </div>
      </div>

      <div className="portal-tabs" role="tablist" aria-label="Student dashboard sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'bookings'}
          className={`portal-tab-btn ${tab === 'bookings' ? 'is-active' : ''}`}
          onClick={() => setTab('bookings')}
        >
          Bookings ({bookings.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'enquiries'}
          className={`portal-tab-btn ${tab === 'enquiries' ? 'is-active' : ''}`}
          onClick={() => setTab('enquiries')}
        >
          Visit Enquiries ({inquiries.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'shortlist'}
          className={`portal-tab-btn ${tab === 'shortlist' ? 'is-active' : ''}`}
          onClick={() => setTab('shortlist')}
        >
          Shortlist ({shortlist.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'reviews'}
          className={`portal-tab-btn ${tab === 'reviews' ? 'is-active' : ''}`}
          onClick={() => setTab('reviews')}
        >
          My Reviews ({reviews.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'complaints'}
          className={`portal-tab-btn ${tab === 'complaints' ? 'is-active' : ''}`}
          onClick={() => setTab('complaints')}
        >
          Complaints ({complaints.length})
        </button>
      </div>

      {error && (
        <p className="portal-banner-error" role="alert">
          {error}
        </p>
      )}
      {notice && <p className="portal-banner-success">{notice}</p>}
      {loading && !data && <p className="portal-empty">Loading student records...</p>}

      {data && tab === 'bookings' && (
        <div className="portal-panel">
          <h2>My PG Booking Requests</h2>
          {bookings.length === 0 ? (
            <p className="portal-empty">
              You have not requested a booking yet. Open any PG listing to request a bed.
            </p>
          ) : (
            <ul className="portal-list">
              {bookings.map((booking) => (
                <li key={booking._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <div className="portal-item-title-row">
                      <strong>{booking.pgId?.name || 'PG Listing'}</strong>
                      <span className={`portal-badge ${statusBadgeClass(booking.status)}`}>
                        {booking.status}
                      </span>
                    </div>
                    <p>
                      {booking.pgId?.locality || 'Bengaluru'} | {booking.roomType} room | Move-in:{' '}
                      {booking.moveInDate} | Rent: {formatInr(booking.monthlyRent)}
                    </p>
                    <span className="portal-item-meta">
                      Ref: {booking.referenceId}
                      {booking.ownerNote ? ` | Owner note: ${booking.ownerNote}` : ''}
                    </span>
                  </div>
                  <div className="portal-row-actions">
                    {booking.pgId?._id && (
                      <button
                        type="button"
                        className="portal-btn-outline"
                        onClick={() => navigate(`/pg/${booking.pgId._id}`)}
                      >
                        View PG
                      </button>
                    )}
                    {['pending', 'accepted'].includes(booking.status) && (
                      <button
                        type="button"
                        className="portal-btn-danger"
                        onClick={() => handleCancelBooking(booking._id)}
                      >
                        Cancel booking
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {data && tab === 'enquiries' && (
        <div className="portal-panel">
          <h2>Visit Enquiries</h2>
          {inquiries.length === 0 ? (
            <p className="portal-empty">No visit enquiries submitted under your account yet.</p>
          ) : (
            <ul className="portal-list">
              {inquiries.map((inq) => (
                <li key={inq._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <div className="portal-item-title-row">
                      <strong>{inq.pgId?.name || 'PG Listing'}</strong>
                      <span className={`portal-badge ${statusBadgeClass(inq.status)}`}>
                        {inq.status}
                      </span>
                    </div>
                    <p>
                      {inq.pgId?.locality || 'Bengaluru'} | Preferred visit:{' '}
                      {inq.preferredDate || 'Flexible'}
                    </p>
                    {inq.notes && <span className="portal-item-meta">Note: {inq.notes}</span>}
                    {inq.ownerReply && (
                      <span className="portal-item-meta">Owner reply: {inq.ownerReply}</span>
                    )}
                  </div>
                  <div className="portal-row-actions">
                    {inq.pgId?._id && (
                      <button
                        type="button"
                        className="portal-btn-outline"
                        onClick={() => navigate(`/pg/${inq.pgId._id}`)}
                      >
                        View PG
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {data && tab === 'shortlist' && (
        <div className="portal-panel">
          <h2>Saved PG Shortlist</h2>
          {shortlist.length === 0 ? (
            <p className="portal-empty">No saved PGs yet.</p>
          ) : (
            <ul className="portal-list">
              {shortlist.map((pg) => (
                <li key={pg._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <strong>{pg.name}</strong>
                    <p>
                      {pg.locality} | {pg.genderType} | {formatInr(pg.monthlyRent)} / month
                    </p>
                  </div>
                  <div className="portal-row-actions">
                    <button
                      type="button"
                      className="portal-btn-outline"
                      onClick={() => navigate(`/pg/${pg._id}`)}
                    >
                      View details
                    </button>
                    <button
                      type="button"
                      className="portal-btn-danger"
                      onClick={async () => {
                        await toggleSave(pg._id);
                        await loadDashboard();
                      }}
                    >
                      Remove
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
          <h2>Reviews You Posted</h2>
          {reviews.length === 0 ? (
            <p className="portal-empty">You have not posted any public PG reviews yet.</p>
          ) : (
            <ul className="portal-list">
              {reviews.map((rev) => (
                <li key={rev._id} className="portal-list-item">
                  <div className="portal-item-main">
                    <strong>
                      {rev.pgId?.name || 'PG Listing'} ({rev.rating} / 5 stars)
                    </strong>
                    <p>{rev.comment}</p>
                    <span className="portal-item-meta">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  {rev.pgId?._id && (
                    <div className="portal-row-actions">
                      <button
                        type="button"
                        className="portal-btn-outline"
                        onClick={() => navigate(`/pg/${rev.pgId._id}`)}
                      >
                        View PG
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {data && tab === 'complaints' && (
        <>
          <div className="portal-panel">
            <h2>File a Complaint for Admin Review</h2>
            <form className="portal-form" onSubmit={handleSubmitComplaint}>
              <div className="portal-form-grid portal-form-grid--two">
                <label className="portal-field">
                  PG Property *
                  <select
                    value={complaintPgId}
                    onChange={(e) => setComplaintPgId(e.target.value)}
                    required
                  >
                    {pgOptions.map((pg) => (
                      <option key={pg._id} value={pg._id}>
                        {pg.name} ({pg.locality})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="portal-field">
                  Subject *
                  <input
                    type="text"
                    required
                    value={complaintSubject}
                    onChange={(e) => setComplaintSubject(e.target.value)}
                    placeholder="e.g. Incorrect rent quoted or hygiene concern"
                  />
                </label>
              </div>
              <label className="portal-field">
                Description *
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={complaintDesc}
                  onChange={(e) => setComplaintDesc(e.target.value)}
                  placeholder="Describe the issue clearly so Stayora admins can investigate."
                />
              </label>
              <div className="portal-row-actions">
                <button
                  type="submit"
                  className="portal-btn-primary"
                  disabled={submittingComplaint || pgOptions.length === 0}
                >
                  {submittingComplaint ? 'Submitting...' : 'Submit complaint'}
                </button>
              </div>
            </form>
          </div>

          <div className="portal-panel">
            <h2>My Complaints</h2>
            {complaints.length === 0 ? (
              <p className="portal-empty">No complaints submitted.</p>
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
                        {cmp.pgId?.name || 'PG Listing'} ({cmp.referenceId}): {cmp.description}
                      </p>
                      {cmp.adminNotes && (
                        <span className="portal-item-meta">Admin update: {cmp.adminNotes}</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
