import { useEffect, useState } from 'react';
import PgCard from '../components/PgCard.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import { fetchPgById } from '../services/pgService.js';
import './SavedPage.css';

export default function SavedPage() {
  const { savedIds, navigate, pruneSavedIds } = useStayora();
  const [savedPgs, setSavedPgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    if (savedIds.length === 0) {
      setSavedPgs([]);
      setError('');
      setLoading(false);
      return () => controller.abort();
    }

    setLoading(true);
    setError('');

    Promise.allSettled(savedIds.map((id) => fetchPgById(id, controller.signal))).then(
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
              missingIds.push(savedIds[idx]);
            } else if (!firstError) {
              firstError = res.reason?.message || 'Unable to load saved listings.';
            }
          }
        });

        if (missingIds.length > 0) {
          pruneSavedIds(missingIds);
        }
        setSavedPgs(loaded);
        if (loaded.length === 0 && firstError) {
          setError(firstError);
        }
        setLoading(false);
      }
    );

    return () => controller.abort();
  }, [savedIds]);

  return (
    <div className="container saved-page">
      <header className="saved-header">
        <div className="saved-header-row">
          <div>
            <h1>Shortlisted residences</h1>
            <p>
              Saved Bengaluru PG listings stored in your local MongoDB database.
            </p>
          </div>
        </div>
      </header>

      {loading ? (
        <p className="saved-status">Loading shortlist…</p>
      ) : error ? (
        <div className="saved-empty" role="alert">
          <h2>Could not load saved listings</h2>
          <p>{error}</p>
          <button type="button" className="browse-btn" onClick={() => navigate('/')}>
            Back to Bengaluru search
          </button>
        </div>
      ) : savedPgs.length === 0 ? (
        <div className="saved-empty">
          <h2>Your shortlist is empty</h2>
          <p>
            Save residences while browsing Bengaluru neighborhoods to compare them here.
          </p>
          <button type="button" className="browse-btn" onClick={() => navigate('/')}>
            Browse Bengaluru PGs
          </button>
        </div>
      ) : (
        <div className="saved-grid">
          {savedPgs.map((pg) => (
            <PgCard key={pg._id} pg={pg} />
          ))}
        </div>
      )}
    </div>
  );
}
