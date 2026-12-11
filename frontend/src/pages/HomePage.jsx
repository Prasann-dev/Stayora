import { useEffect, useState } from 'react';
import heroPalaceImg from '../assets/hero-palace.jpg';
import { useStayora } from '../context/StayoraContext.jsx';
import { fetchPgListings } from '../services/pgService.js';
import { BENGALURU_LOCALITIES } from '../utils/bengaluruAreas.js';
import './HomePage.css';

const TRUST_CARDS = [
  {
    title: 'Admin Verified Docs',
    body: 'Every owner listing passes document and property detail checks before going live.',
  },
  {
    title: 'Zero Brokerage',
    body: 'Reach property owners directly by phone, WhatsApp, or scheduled visit enquiry.',
  },
  {
    title: 'Live Bed Counts',
    body: 'Check Single, Two sharing, and Triple sharing rooms with updated availability.',
  },
  {
    title: 'Resident Reviews',
    body: 'Inspect honest star breakdowns and feedback posted by past and current tenants.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Pick Area & Stay Type',
    body: 'Select your Bengaluru locality and refine by Boys, Girls, Co-Living, sharing, or nearby distance.',
  },
  {
    step: '02',
    title: 'Compare Rents & Map',
    body: 'Review monthly rent, security deposit, included meals, and exact map coordinates.',
  },
  {
    step: '03',
    title: 'Book or Visit Directly',
    body: 'Send a bed booking request from your Student account or call the PG owner directly.',
  },
];

export default function HomePage() {
  const { navigate } = useStayora();
  const [areaCounts, setAreaCounts] = useState({});
  const [areaFilterText, setAreaFilterText] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetchPgListings({ city: 'Bengaluru' }, controller.signal)
      .then((res) => {
        setAreaCounts(res.areaCounts || {});
      })
      .catch(() => {
        // Keep counts empty cleanly if backend is offline
      });
    return () => controller.abort();
  }, []);

  const visibleAreas = BENGALURU_LOCALITIES.filter((area) => {
    const query = areaFilterText.trim().toLowerCase();
    if (!query) return true;
    return area.name.toLowerCase().includes(query) || area.tagline.toLowerCase().includes(query);
  });

  function openAreaPage(areaName) {
    navigate(`/area/${encodeURIComponent(areaName)}`);
  }

  return (
    <div className="home-page">
      <section className="hero-section">
        <img src={heroPalaceImg} alt="" className="hero-palace-bg" aria-hidden="true" />
        <div className="hero-scrim" aria-hidden="true" />
        <svg
          className="hero-petal-curves"
          viewBox="0 0 1440 280"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,0 L760,0 C660,115 680,220 790,280 L0,280 Z"
            className="hero-petal-shape"
          />
          <path
            d="M0,78 C240,34 450,152 670,280 L0,280 Z"
            className="hero-petal-shape"
          />
        </svg>

        <div className="container hero-inner">
          <div className="hero-header">
            <span className="hero-badge">
              Bengaluru&apos;s #1 Student &amp; Working Professional Housing
            </span>
            <h1 className="hero-title">
              Real PGs and hostels across Bengaluru&apos;s top areas
            </h1>
            <p className="hero-subtitle">
              Pick your locality, compare genuine monthly rents and room sharing, and check resident reviews before you visit.
            </p>
          </div>
        </div>

        <svg
          className="hero-wave"
          viewBox="0 0 1440 52"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M840,52 C1080,6 1300,8 1440,22 L1440,52 Z"
            className="hero-wave-mint"
          />
          <path
            d="M0,26 C320,-4 600,46 920,40 C1150,36 1310,16 1440,34 L1440,52 L0,52 Z"
            className="hero-wave-base"
          />
        </svg>
      </section>

      <section className="listings-section container" aria-label="Browse Bengaluru localities">
        <div className="cities-section">
          <div className="cities-head">
            <div className="section-title-accent">
              <h2>Bengaluru Localities We Cover</h2>
              <p>Student hostels and working-professional stays across Bengaluru&apos;s top hubs.</p>
            </div>

            <label className="cities-search-box" htmlFor="cities-quick-search">
              <span className="sr-only">Search Bengaluru area</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.75" />
                <path d="M20 20L16.5 16.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
              </svg>
              <input
                id="cities-quick-search"
                type="search"
                value={areaFilterText}
                onChange={(e) => setAreaFilterText(e.target.value)}
                placeholder="Search Bengaluru area..."
              />
            </label>
          </div>

          {visibleAreas.length === 0 ? (
            <p className="cities-empty">No listed Bengaluru areas match &quot;{areaFilterText}&quot;.</p>
          ) : (
            <div className="cities-grid">
              {visibleAreas.map((area) => {
                const count = areaCounts[area.name] || 0;
                return (
                  <button
                    key={area.name}
                    type="button"
                    className="city-card"
                    onClick={() => openAreaPage(area.name)}
                  >
                    <img src={area.image} alt={`${area.name}, Bengaluru`} className="city-card-bg" />
                    <div className="city-card-scrim" aria-hidden="true" />
                    <div className="city-card-content">
                      <span className={`city-count-pill ${count > 0 ? 'has-count' : ''}`}>
                        {count > 0 ? `${count} ${count === 1 ? 'PG' : 'PGs'}` : 'Explore'}
                      </span>
                      <div className="city-card-text">
                        <h3>{area.name}</h3>
                        <p className="city-tagline">{area.tagline}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="home-showcase">
          <section className="showcase-section" aria-label="Why Stayora">
            <div className="section-title-accent">
              <h2>Why Stayora</h2>
              <p>Built around verified owner records and direct student access.</p>
            </div>

            <div className="trust-grid">
              {TRUST_CARDS.map((item) => (
                <div key={item.title} className="showcase-card">
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="showcase-section" aria-label="How It Works">
            <div className="section-title-accent">
              <h2>How It Works</h2>
              <p>Three straightforward steps from search to move-in.</p>
            </div>

            <div className="steps-grid">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <div key={item.step} className="showcase-card step-card">
                  <span className="step-num">{item.step}</span>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="owner-cta-banner" aria-label="List your PG">
            <div className="owner-cta-copy">
              <h2>Manage a PG or hostel property?</h2>
              <p>
                Add room photos, bed availability, and verification documents to connect with students directly.
              </p>
            </div>
            <button
              type="button"
              className="empty-reset-btn"
              onClick={() => navigate('/list')}
            >
              List your PG
            </button>
          </section>

          <section className="home-footer-grid" aria-label="Quick directory links">
            <div className="footer-col">
              <h3>Popular Areas</h3>
              <div className="footer-link-list">
                {['Hebbal', 'Manyata Tech Park', 'Whitefield', 'Koramangala', 'Indiranagar'].map(
                  (areaName) => (
                    <button
                      key={areaName}
                      type="button"
                      className="footer-dir-btn"
                      onClick={() => openAreaPage(areaName)}
                    >
                      {areaName}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="footer-col">
              <h3>Stay Options</h3>
              <div className="footer-link-list">
                <button
                  type="button"
                  className="footer-dir-btn"
                  onClick={() => navigate('/stays?gender=Boys')}
                >
                  Boys PGs
                </button>
                <button
                  type="button"
                  className="footer-dir-btn"
                  onClick={() => navigate('/stays?gender=Girls')}
                >
                  Girls PGs
                </button>
                <button
                  type="button"
                  className="footer-dir-btn"
                  onClick={() => navigate('/stays?gender=Co-living')}
                >
                  Co-Living Spaces
                </button>
                <button
                  type="button"
                  className="footer-dir-btn"
                  onClick={() => navigate('/stays')}
                >
                  All Bengaluru PGs
                </button>
                <button
                  type="button"
                  className="footer-dir-btn"
                  onClick={() => navigate('/match')}
                >
                  Stayora Match
                </button>
              </div>
            </div>

            <div className="footer-col">
              <h3>Portals &amp; Owners</h3>
              <div className="footer-link-list">
                <button
                  type="button"
                  className="footer-dir-btn"
                  onClick={() => navigate('/auth')}
                >
                  Sign In / Register
                </button>
                <button
                  type="button"
                  className="footer-dir-btn"
                  onClick={() => navigate('/student')}
                >
                  Student Dashboard
                </button>
                <button
                  type="button"
                  className="footer-dir-btn"
                  onClick={() => navigate('/owner')}
                >
                  Owner Dashboard
                </button>
                <button
                  type="button"
                  className="footer-dir-btn"
                  onClick={() => navigate('/list')}
                >
                  List Your PG
                </button>
              </div>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
