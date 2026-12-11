import { useEffect, useState } from 'react';
import { buildPgRules } from '../utils/pgRules.js';
import './PgRulesSection.css';

export default function PgRulesSection({ pg }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pg?._id]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const rules = buildPgRules(pg);

  return (
    <>
      <section className="detail-card rules-card" aria-label="Rules and Regulations">
        <div
          className="rules-trigger-row"
          role="button"
          tabIndex={0}
          onClick={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen(true);
            }
          }}
        >
          <div className="rules-copy">
            <div className="rules-title-row">
              <h2>Rules &amp; Regulations</h2>
              <span className="rules-pill">Terms &amp; Policies</span>
            </div>
            <p>
              View house rules for visitors, gate timings, food, cleanliness, rent payments, security deposits, and cancellations.
            </p>
            <div className="rules-preview-tags" aria-hidden="true">
              <span>Visitors &amp; Curfew</span>
              <span>Food &amp; Cleanliness</span>
              <span>Rent &amp; Deposit</span>
              <span>Notice &amp; Safety</span>
            </div>
          </div>

          <button
            type="button"
            className="rules-open-btn"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(true);
            }}
          >
            View Rules &amp; Terms
          </button>
        </div>
      </section>

      {open && (
        <div
          className="rules-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pg-rules-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="rules-modal-card">
            <div className="rules-modal-head">
              <div>
                <span className="rules-pill">Terms &amp; Conditions</span>
                <h2 id="pg-rules-modal-title">{pg?.name || 'PG'} — Rules &amp; Regulations</h2>
                <p className="rules-modal-sub">
                  Standard resident policies covering stay timings, deposits, food, visitors, and safety.
                </p>
              </div>
              <button
                type="button"
                className="rules-close-btn"
                onClick={() => setOpen(false)}
                aria-label="Close rules and regulations"
              >
                Close
              </button>
            </div>

            <div className="rules-modal-grid">
              {rules.map((section) => (
                <article key={section.id} className="rules-policy-block">
                  <div className="rules-policy-head">
                    <h3>{section.title}</h3>
                    <span className="rules-policy-badge">{section.badge}</span>
                  </div>
                  <ul>
                    {section.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>

            <div className="rules-modal-footer">
              <p>
                Always confirm property-specific timings, utility charges, and cancellation terms directly with the PG owner before paying an advance.
              </p>
              <button
                type="button"
                className="rules-open-btn"
                onClick={() => setOpen(false)}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
