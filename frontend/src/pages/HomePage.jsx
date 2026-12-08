import { useRef } from 'react';
import roomBalcony from '../assets/room-balcony.jpg';
import roomStudio from '../assets/room-studio.jpg';
import roomTwin from '../assets/room-twin.jpg';
import PgCard from '../components/PgCard.jsx';
import SearchBar from '../components/SearchBar.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import { usePgSearch } from '../hooks/usePgSearch.js';
import { BENGALURU_AREAS } from '../utils/bengaluruAreas.js';
import './HomePage.css';

const PG_CATEGORIES = [
  {
    key: 'Boys',
    badge: 'Boys PGs',
    title: 'Boys PGs & Hostels',
    description: 'Meals, high-speed Wi-Fi, and shared or single rooms across Bengaluru.',
    image: roomTwin,
    tone: 'navy',
  },
  {
    key: 'Girls',
    badge: 'Girls PGs',
    title: 'Girls PGs & Hostels',
    description: 'Secure residences with wardens, housekeeping, and transit access.',
    image: roomBalcony,
    tone: 'peach',
  },
  {
    key: 'Co-living',
    badge: 'Co-Living PGs',
    title: 'Co-Living Spaces',
    description: 'Modern studios and shared suites for students and professionals.',
    image: roomStudio,
    tone: 'warm',
  },
];

export default function HomePage() {
  const { navigate } = useStayora();
  const resultsRef = useRef(null);
  const {
    filters,
    listings,
    categoryCounts,
    hasActiveFilter,
    loading,
    error,
    updateFilter,
    resetFilters,
    reload,
  } = usePgSearch();

  function handleSelectCategory(categoryKey) {
    const nextValue = filters.genderType === categoryKey ? 'all' : categoryKey;
    updateFilter('genderType', nextValue);
    if (nextValue !== 'all') {
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  const activeCategoryObj = PG_CATEGORIES.find((cat) => cat.key === filters.genderType);

  return (
    <div className="home-page">
      <section className="hero-section">
        <div className="container">
          <div className="hero-header">
            <h1 className="hero-title">
              Paying guest homes across Bengaluru
            </h1>
            <p className="hero-subtitle">
              Choose a PG category or search by neighborhood to view real rents, photos, and resident reviews.
            </p>
          </div>

          <SearchBar filters={filters} loading={loading} onChange={updateFilter} />
        </div>
      </section>

      <section className="listings-section container" aria-label="Browse Bengaluru PG categories">
        <div className="area-strip" aria-label="Quick Bengaluru neighborhood filter">
          {BENGALURU_AREAS.map((area) => (
            <button
              key={area}
              type="button"
              className={`area-chip ${filters.area === area ? 'is-active' : ''}`}
              onClick={() => updateFilter('area', area)}
            >
              {area}
            </button>
          ))}
        </div>

        <div className="category-section">
          <div className="category-section-head">
            <h2>Find your perfect stay</h2>
            <p>PGs, hostels, and co-living spaces across Bengaluru. Click a card to view matching PGs.</p>
          </div>

          <div className="category-grid">
            {PG_CATEGORIES.map((cat) => {
              const count = categoryCounts[cat.key] || 0;
              const isSelected = filters.genderType === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  className={`category-card ${isSelected ? 'is-selected' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectCategory(cat.key)}
                >
                  <img
                    src={cat.image}
                    alt={cat.title}
                    className="category-card-bg"
                  />
                  <div className="category-card-scrim" aria-hidden="true" />
                  <div className="category-card-content">
                    <span className={`category-pill tone-${cat.tone}`}>{cat.badge}</span>

                    <div className="category-card-bottom">
                      <div className="category-card-text">
                        <span className="category-count">
                          {count} {count === 1 ? 'listing' : 'listings'}
                        </span>
                        <h3>{cat.title}</h3>
                        <p>{cat.description}</p>
                      </div>

                      <span className="category-arrow" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                          <path
                            d="M5 12H19M13 6L19 12L13 18"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {hasActiveFilter && (
          <div ref={resultsRef} id="pg-results" className="results-region">
            <div className="results-toolbar">
              <p className="result-count">
                {loading
                  ? 'Loading matching residences…'
                  : error
                  ? 'Could not load listings'
                  : activeCategoryObj
                  ? `${listings.length} ${activeCategoryObj.title}`
                  : `${listings.length} ${listings.length === 1 ? 'residence' : 'residences'} found`}
              </p>

              <button type="button" className="clear-selection-btn" onClick={resetFilters}>
                Clear selection
              </button>
            </div>

            {error ? (
              <div className="error-panel" role="alert">
                <h2>Unable to reach Stayora backend</h2>
                <p>{error}</p>
                <button type="button" className="empty-reset-btn" onClick={reload}>
                  Retry
                </button>
              </div>
            ) : listings.length === 0 && !loading ? (
              <div className="empty-results">
                <h2>No PG listings match this selection</h2>
                <p>
                  Try clearing your search filters or add a Bengaluru PG through the owner submission form.
                </p>
                <div className="empty-actions">
                  <button type="button" className="empty-reset-btn" onClick={resetFilters}>
                    Back to categories
                  </button>
                  <button
                    type="button"
                    className="empty-secondary-btn"
                    onClick={() => navigate('/list')}
                  >
                    List your PG
                  </button>
                </div>
              </div>
            ) : (
              <div className="pg-list">
                {listings.map((pg) => (
                  <PgCard key={pg._id} pg={pg} />
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
