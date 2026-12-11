import { useEffect, useState } from 'react';
import heroPalaceImg from '../assets/hero-palace.jpg';
import { useStayora } from '../context/StayoraContext.jsx';
import { fetchPgListings } from '../services/pgService.js';
import { BENGALURU_LOCALITIES } from '../utils/bengaluruAreas.js';
import './HomePage.css';

const TRUST_CARDS = [
  {
    title: 'Admin Verified Listings',
    body: 'Every owner submission goes through property detail and document verification before going live.',
    icon: 'shield',
  },
  {
    title: 'Neighborhood Insights',
    body: 'Inspect nearby bus stops, Namma Metro stations, hospitals, groceries, restaurants, and colleges on an interactive map.',
    icon: 'map',
  },
  {
    title: 'Compare & Budget Tools',
    body: 'Compare up to 3 PGs side by side, estimate total monthly expenses, or use Stayora Match for ranked recommendations.',
    icon: 'scale',
  },
  {
    title: 'Zero Brokerage & Direct Calls',
    body: 'Read honest resident ratings and reach PG owners directly by phone or WhatsApp with zero middlemen.',
    icon: 'phone',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Search',
    body: 'Pick your Bengaluru locality, filter by Boys, Girls, or Co-Living stays, or let Stayora Match rank PGs by your budget and distance.',
  },
  {
    step: '02',
    title: 'Compare',
    body: 'Stack up to 3 shortlisted PGs side by side to review monthly rent, deposits, meals, neighborhood transit, and resident reviews.',
  },
  {
    step: '03',
    title: 'Connect',
    body: 'Estimate your total monthly spend with the expense calculator and call or message the verified PG owner directly on WhatsApp.',
  },
];

function TrustIcon({ kind }) {
  if (kind === 'shield') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 3L4 6.5V12C4 16.9 7.4 20.6 12 22C16.6 20.6 20 16.9 20 12V6.5L12 3Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
        <path d="M8.8 12.2L11 14.4L15.4 10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'map') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 21C12 21 18.5 15 18.5 9.8C18.5 6.2 15.6 3.3 12 3.3C8.4 3.3 5.5 6.2 5.5 9.8C5.5 15 12 21 12 21Z" stroke="currentColor" strokeWidth="1.75" />
        <circle cx="12" cy="9.8" r="2.2" stroke="currentColor" strokeWidth="1.75" />
      </svg>
    );
  }
  if (kind === 'scale') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 6H12M12 6H20M12 3V20M7 20H17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        <path d="M4 6L2 12H6L4 6ZM20 6L18 12H22L20 6Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M22 16.9V19.9C22 21 21.1 21.9 20 21.9C11.2 21.4 2.6 12.8 2.1 4C2.1 2.9 3 2 4.1 2H7.1C8 2 8.8 2.6 9 3.5L9.7 6.5C9.9 7.2 9.6 8 9 8.5L7.4 9.7C8.8 12.6 11.4 15.2 14.3 16.6L15.5 15C16 14.4 16.8 14.1 17.5 14.3L20.5 15C21.4 15.2 22 16 22 16.9Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
    </svg>
  );
}

export default function HomePage() {
  const { navigate } = useStayora();
  const [areaCounts, setAreaCounts] = useState({});
  const [areaFilterText, setAreaFilterText] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetchPgListings({ city: 'Bengaluru', summary: 'counts' }, controller.signal)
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
              Find Your Perfect Stay in Bengaluru
            </h1>
            <p className="hero-subtitle">
              Explore trusted PGs, compare prices, discover nearby localities, and find a place that feels like home.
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
              {visibleAreas.map((area, index) => {
                const count = areaCounts[area.name] || 0;
                return (
                  <button
                    key={area.name}
                    type="button"
                    className="city-card"
                    onClick={() => openAreaPage(area.name)}
                  >
                    <img
                      src={area.image}
                      alt={`${area.name}, Bengaluru`}
                      className="city-card-bg"
                      loading={index > 2 ? 'lazy' : 'eager'}
                      decoding="async"
                    />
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
              <p>Everything you need to evaluate Bengaluru PGs clearly before visiting.</p>
            </div>

            <div className="trust-grid">
              {TRUST_CARDS.map((item) => (
                <div key={item.title} className="showcase-card">
                  <span className="showcase-icon">
                    <TrustIcon kind={item.icon} />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="showcase-section" aria-label="How It Works">
            <div className="section-title-accent">
              <h2>How It Works</h2>
              <p>Search, compare, and connect with PG owners in three clear steps.</p>
            </div>

            <div className="steps-grid">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <div key={item.step} className="showcase-card step-card">
                  <span className="step-num">Step {item.step}</span>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="final-cta-banner" aria-label="Find Your Perfect PG">
            <div className="final-cta-copy">
              <span className="final-cta-pill">Bengaluru PG Directory</span>
              <h2>Find Your Perfect PG</h2>
              <p>
                Browse verified paying guest stays across Hebbal, Indiranagar, Koramangala, Whitefield, and more with transparent rents and neighborhood insights.
              </p>
            </div>
            <div className="final-cta-actions">
              <button
                type="button"
                className="empty-reset-btn final-cta-btn"
                onClick={() => navigate('/stays')}
              >
                Explore PGs
              </button>
              <button
                type="button"
                className="empty-secondary-btn"
                onClick={() => navigate('/list')}
              >
                List your PG
              </button>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
