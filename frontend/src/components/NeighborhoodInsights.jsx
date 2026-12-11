import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchPgNeighborhood, getCachedPgNeighborhood } from '../services/pgService.js';
import { formatDistance } from '../utils/formatters.js';
import NeighborhoodMap from './NeighborhoodMap.jsx';
import './NeighborhoodInsights.css';

const CATEGORY_TABS = [
  { key: 'bus_stops', label: 'Bus stops', color: '#2563eb' },
  { key: 'metro_stations', label: 'Metro stations', color: '#7c3aed' },
  { key: 'hospitals', label: 'Hospitals', color: '#dc2626' },
  { key: 'grocery_stores', label: 'Grocery stores', color: '#059669' },
  { key: 'restaurants', label: 'Restaurants', color: '#ea580c' },
  { key: 'colleges', label: 'Colleges', color: '#0f766e' },
];

const CATEGORY_META = Object.fromEntries(
  CATEGORY_TABS.map((item) => [item.key, { label: item.label, color: item.color }])
);

export default function NeighborhoodInsights({ pgId, pgName, hasCoords, location, token = '' }) {
  const [expanded, setExpanded] = useState(false);
  const [insights, setInsights] = useState(() => (pgId ? getCachedPgNeighborhood(pgId) : null));
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');
  const [selectedPoiId, setSelectedPoiId] = useState(null);

  const abortRef = useRef(null);
  const loadingRef = useRef(false);
  const insightsRef = useRef(insights);
  insightsRef.current = insights;

  useEffect(() => {
    abortRef.current?.abort();
    loadingRef.current = false;
    setExpanded(false);
    setInsights(pgId ? getCachedPgNeighborhood(pgId) : null);
    setLoading(false);
    setLoadFailed(false);
    setActiveCategory('all');
    setSelectedPoiId(null);

    return () => {
      abortRef.current?.abort();
    };
  }, [pgId]);

  const handleLoadInsights = useCallback(
    async ({ forceRefresh = false } = {}) => {
      if (!pgId || !hasCoords || loadingRef.current) return;

      setExpanded(true);

      if (!forceRefresh) {
        const cached = getCachedPgNeighborhood(pgId);
        if (cached) {
          setInsights(cached);
          setLoadFailed(false);
          return;
        }
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      loadingRef.current = true;
      setLoading(true);
      setLoadFailed(false);

      try {
        const data = await fetchPgNeighborhood(pgId, controller.signal, token, { forceRefresh });
        if (controller.signal.aborted) return;

        if (!data || data.status === 'temporarily_unavailable') {
          setLoadFailed(!insightsRef.current || insightsRef.current.totalCount === 0);
        } else {
          setInsights(data);
          setLoadFailed(false);
          setSelectedPoiId(null);
        }
      } catch (err) {
        if (err.name === 'AbortError') return;
        setLoadFailed(true);
      } finally {
        if (!controller.signal.aborted) {
          loadingRef.current = false;
          setLoading(false);
        }
      }
    },
    [pgId, hasCoords, token]
  );

  const categories = insights?.categories || {};

  const visiblePois = useMemo(() => {
    if (activeCategory !== 'all') {
      return categories[activeCategory] || [];
    }
    const merged = [];
    for (const tab of CATEGORY_TABS) {
      const items = categories[tab.key] || [];
      merged.push(...items.slice(0, 3));
    }
    return merged.sort((a, b) => a.distanceMeters - b.distanceMeters);
  }, [categories, activeCategory]);

  const handleSelectPoi = useCallback((poi) => {
    setSelectedPoiId(poi.id);
  }, []);

  if (!hasCoords) {
    return (
      <section className="detail-card neighborhood-card" aria-label="Neighborhood Insights">
        <div className="neighborhood-head">
          <div>
            <h2>Neighborhood Insights</h2>
            <p className="neighborhood-sub">
              Nearby bus stops, metro stations, hospitals, grocery stores, restaurants, and colleges via OpenStreetMap.
            </p>
          </div>
          <span className="osm-badge">OpenStreetMap (Free)</span>
        </div>
        <p className="detail-description">
          Neighborhood Insights require property coordinates. Coordinates are not provided for this listing yet.
        </p>
      </section>
    );
  }

  const origin = insights?.origin || location;
  const totalCount = insights?.totalCount || 0;

  return (
    <section className="detail-card neighborhood-card" aria-label="Neighborhood Insights">
      <div className="neighborhood-head">
        <div>
          <h2>Neighborhood Insights</h2>
          <p className="neighborhood-sub">
            Nearby transit, essentials, food &amp; campuses within ~2 km from OpenStreetMap.
          </p>
        </div>

        <div className="neighborhood-head-actions">
          <span className="osm-badge">OpenStreetMap · ODbL</span>
          {!expanded && (
            <button
              type="button"
              className="neighborhood-view-btn"
              onClick={() => handleLoadInsights()}
            >
              View Insights
            </button>
          )}
          {expanded && !loading && insights && (
            <button
              type="button"
              className="neighborhood-refresh-btn"
              onClick={() => handleLoadInsights({ forceRefresh: true })}
              title="Refresh nearby OpenStreetMap places"
            >
              Refresh
            </button>
          )}
        </div>
      </div>

      {expanded && loading && (
        <div className="neighborhood-loading" role="status" aria-live="polite">
          <span className="neighborhood-spinner" aria-hidden="true" />
          <span>
            Fetching nearby bus stops, metro stations, hospitals, grocery stores, restaurants &amp; colleges…
          </span>
        </div>
      )}

      {expanded && !loading && loadFailed && (
        <div className="neighborhood-fallback-box" role="status">
          <p>
            Nearby OpenStreetMap insights could not be loaded right now. You can retry without leaving this page.
          </p>
          <button
            type="button"
            className="neighborhood-view-btn"
            onClick={() => handleLoadInsights({ forceRefresh: true })}
          >
            Retry
          </button>
        </div>
      )}

      {expanded && !loading && !loadFailed && insights && (
        <>
          <div className="neighborhood-tabs" role="tablist" aria-label="Nearby place categories">
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'all'}
              className={`neighborhood-tab ${activeCategory === 'all' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveCategory('all');
                setSelectedPoiId(null);
              }}
            >
              All nearby ({totalCount})
            </button>

            {CATEGORY_TABS.map((tab) => {
              const count = (categories[tab.key] || []).length;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === tab.key}
                  className={`neighborhood-tab ${activeCategory === tab.key ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveCategory(tab.key);
                    setSelectedPoiId(null);
                  }}
                >
                  <span
                    className="neighborhood-dot"
                    style={{ backgroundColor: tab.color }}
                    aria-hidden="true"
                  />
                  <span>
                    {tab.label} ({count})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="neighborhood-body">
            <div className="neighborhood-map-col">
              <NeighborhoodMap
                origin={origin}
                pgName={pgName}
                pois={visiblePois}
                categoryMeta={CATEGORY_META}
                selectedPoiId={selectedPoiId}
                onSelectPoi={handleSelectPoi}
              />
            </div>

            <div className="neighborhood-list-col">
              {visiblePois.length > 0 ? (
                <ul className="neighborhood-list">
                  {visiblePois.map((poi) => {
                    const meta = CATEGORY_META[poi.category] || {
                      label: 'Place',
                      color: '#2563eb',
                    };
                    const isSelected = selectedPoiId === poi.id;

                    return (
                      <li key={poi.id}>
                        <button
                          type="button"
                          className={`neighborhood-item-btn ${isSelected ? 'is-selected' : ''}`}
                          onClick={() => setSelectedPoiId(poi.id)}
                        >
                          <div className="neighborhood-item-main">
                            <span
                              className="neighborhood-dot"
                              style={{ backgroundColor: meta.color }}
                              aria-hidden="true"
                            />
                            <div className="neighborhood-item-text">
                              <strong>{poi.name}</strong>
                              <span>
                                {meta.label}
                                {poi.address ? ` · ${poi.address}` : ''}
                              </span>
                            </div>
                          </div>
                          <span className="neighborhood-distance">
                            {formatDistance(poi.distanceKm)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="detail-description">
                  No {CATEGORY_META[activeCategory]?.label?.toLowerCase() || 'places'} mapped within range on OpenStreetMap.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
