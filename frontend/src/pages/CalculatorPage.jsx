import { useEffect, useState } from 'react';
import MonthlyExpenseCalculator from '../components/MonthlyExpenseCalculator.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import { fetchPgById, fetchPgListings } from '../services/pgService.js';
import './CalculatorPage.css';

export default function CalculatorPage({ pgId = null }) {
  const { navigate } = useStayora();
  const [pgOptions, setPgOptions] = useState([]);
  const [selectedPg, setSelectedPg] = useState(null);
  const [loadingPg, setLoadingPg] = useState(Boolean(pgId));
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetchPgListings({ city: 'Bengaluru' }, controller.signal)
      .then((res) => {
        setPgOptions(res.items || []);
      })
      .catch(() => {
        // Keep selector optional if list fetch fails
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    if (!pgId) {
      setSelectedPg(null);
      setLoadError('');
      setLoadingPg(false);
      return () => controller.abort();
    }

    setLoadingPg(true);
    setLoadError('');
    fetchPgById(pgId, controller.signal)
      .then((pg) => {
        setSelectedPg(pg || null);
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setSelectedPg(null);
        setLoadError(err.message || 'Could not load selected PG details.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingPg(false);
      });

    return () => controller.abort();
  }, [pgId]);

  function handlePgSelectChange(nextId) {
    if (!nextId) {
      navigate('/calculator');
      return;
    }
    navigate(`/calculator?pgId=${encodeURIComponent(nextId)}`);
  }

  return (
    <div className="container calculator-page">
      <header className="calculator-header">
        <div>
          <button
            type="button"
            className="calculator-back-btn"
            onClick={() => navigate(selectedPg ? `/pg/${selectedPg._id}` : '/stays')}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M15 18L9 12L15 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{selectedPg ? `Back to ${selectedPg.name}` : 'Browse Bengaluru PGs'}</span>
          </button>
          <h1>PG Expense Calculator</h1>
          <p className="calculator-subtitle">
            Plan your full Bengaluru PG budget including monthly rent, security deposit, meals, electricity, laundry, and daily commute.
          </p>
        </div>

        <div className="calculator-pg-picker">
          <label htmlFor="calc-pg-select" className="calculator-picker-label">
            Pre-fill from a Bengaluru PG
          </label>
          <select
            id="calc-pg-select"
            className="calculator-picker-select"
            value={selectedPg?._id || pgId || ''}
            onChange={(e) => handlePgSelectChange(e.target.value)}
          >
            <option value="">Custom amounts (blank)</option>
            {pgOptions.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name} — {item.locality} (₹{item.monthlyRent?.toLocaleString('en-IN') ?? 'N/A'})
              </option>
            ))}
          </select>
        </div>
      </header>

      {loadError && (
        <p className="calculator-error" role="alert">
          {loadError}
        </p>
      )}

      {loadingPg ? (
        <p className="calculator-status">Loading PG rent and deposit details…</p>
      ) : (
        <div className="calculator-card-shell">
          <MonthlyExpenseCalculator pg={selectedPg} />
        </div>
      )}
    </div>
  );
}
