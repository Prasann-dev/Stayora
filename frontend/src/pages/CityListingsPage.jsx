import { useEffect, useState } from 'react';
import PgCard from '../components/PgCard.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import { usePgSearch } from '../hooks/usePgSearch.js';
import { getAreasForCity, STAYORA_CITIES } from '../utils/bengaluruAreas.js';
import './CityListingsPage.css';

const GENDER_OPTIONS = [
  { label: 'All stays', value: 'all' },
  { label: 'Boys', value: 'Boys' },
  { label: 'Girls', value: 'Girls' },
  { label: 'Co-living', value: 'Co-living' },
];

const SHARING_OPTIONS = [
  { label: 'All sharing', value: '' },
  { label: 'Single', value: 'Single' },
  { label: 'Two sharing', value: 'Double' },
  { label: 'Triple sharing', value: 'Triple' },
];

export default function CityListingsPage({ city = 'All Cities', initialGender = 'all' }) {
  const { navigate } = useStayora();
  const {
    filters,
    listings,
    loading,
    error,
    updateFilter,
    updateFilters,
    reload,
  } = usePgSearch({
    city: city || 'All Cities',
    genderType: initialGender || 'all',
  });

  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  useEffect(() => {
    updateFilters({
      city: city || 'All Cities',
      area: 'All Areas',
      genderType: initialGender || 'all',
    });
  }, [city, initialGender, updateFilters]);

  const availableAreas = getAreasForCity(filters.city);
  const hasLiveLocation =
    typeof filters.nearLat === 'number' && typeof filters.nearLng === 'number';

  function handleCitySwitch(nextCity) {
    setLocationError('');
    if (nextCity === 'All Cities') {
      navigate('/stays');
    } else {
      navigate(`/city/${encodeURIComponent(nextCity)}`);
    }
  }

  function handleUseLiveLocation() {
    setLocationError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('Live location is not supported by your browser.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        updateFilters({
          nearLat: Number(position.coords.latitude.toFixed(6)),
          nearLng: Number(position.coords.longitude.toFixed(6)),
        });
      },
      (geoErr) => {
        setLocating(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setLocationError('Location permission denied. Allow location access to sort by nearest PGs.');
        } else {
          setLocationError('Could not detect your live location right now.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  function handleClearLiveLocation() {
    setLocationError('');
    updateFilters({ nearLat: null, nearLng: null });
  }

  function handleResetPageFilters() {
    setLocationError('');
    updateFilters({
      area: 'All Areas',
      genderType: 'all',
      sharingType: '',
      nearLat: null,
      nearLng: null,
    });
  }

  const cityTitle =
    filters.city === 'All Cities' ? 'All PGs & Hostels' : `PGs & Hostels in ${filters.city}`;

  return (
    <section className="container city-page">
      <header className="city-page-header">
        <div className="city-page-title-block">
          <button type="button" className="city-back-btn" onClick={() => navigate('/')}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M15 18L9 12L15 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Back to all cities</span>
          </button>
          <h1>{cityTitle}</h1>
          <p className="city-page-subtitle">
            {loading
              ? 'Loading residences…'
              : `${listings.length} ${listings.length === 1 ? 'residence' : 'residences'} found${filters.city !== 'All Cities' ? ` in ${filters.city}` : ''}`}
          </p>
        </div>

        <div className="city-page-controls">
          <label htmlFor="city-page-switcher" className="sr-only">
            Switch city
          </label>
          <select
            id="city-page-switcher"
            className="city-switcher-select"
            value={filters.city}
            onChange={(e) => handleCitySwitch(e.target.value)}
          >
            <option value="All Cities">All Cities</option>
            {STAYORA_CITIES.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <button type="button" className="city-reset-btn" onClick={handleResetPageFilters}>
            Reset filters
          </button>
        </div>
      </header>

      <div className="city-refine-card" role="region" aria-label="City listing filters">
        <div className="city-control-group">
          <label htmlFor="city-area-select" className="city-control-label">
            Area {filters.city !== 'All Cities' ? `in ${filters.city}` : 'or locality'}
          </label>
          <select
            id="city-area-select"
            className="city-control-select"
            value={filters.area}
            onChange={(e) => updateFilter('area', e.target.value)}
          >
            {availableAreas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>

        <div className="city-control-group">
          <span className="city-control-label">PG category</span>
          <div className="city-pill-group" role="group" aria-label="PG category">
            {GENDER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={filters.genderType === opt.value}
                className={`city-filter-pill ${filters.genderType === opt.value ? 'is-active' : ''}`}
                onClick={() => updateFilter('genderType', opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="city-control-group">
          <span className="city-control-label">Sharing option</span>
          <div className="city-pill-group" role="group" aria-label="Room sharing option">
            {SHARING_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                type="button"
                aria-pressed={filters.sharingType === opt.value}
                className={`city-filter-pill ${filters.sharingType === opt.value ? 'is-active' : ''}`}
                onClick={() => updateFilter('sharingType', opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="city-control-group">
          <span className="city-control-label">Nearby me (live location)</span>
          <div>
            <button
              type="button"
              className={`city-location-btn ${hasLiveLocation ? 'is-active' : ''}`}
              disabled={locating}
              onClick={hasLiveLocation ? handleClearLiveLocation : handleUseLiveLocation}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.75" />
                <path
                  d="M12 2V5M12 19V22M2 12H5M19 12H22"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
              <span>
                {locating
                  ? 'Detecting location…'
                  : hasLiveLocation
                  ? 'Near me active (Clear)'
                  : 'Use my live location'}
              </span>
            </button>
          </div>
          {locationError && (
            <p className="city-location-error" role="alert">
              {locationError}
            </p>
          )}
        </div>
      </div>

      {error ? (
        <div className="city-empty-state" role="alert">
          <h2>Unable to load Stayora listings</h2>
          <p>{error}</p>
          <button type="button" className="city-primary-btn" onClick={reload}>
            Retry
          </button>
        </div>
      ) : listings.length === 0 && !loading ? (
        <div className="city-empty-state">
          <h2>No PG listings published in this selection yet</h2>
          <p>
            No verified residences match this filter in {filters.city}. Reset your filters, explore Bengaluru stays, or submit a property.
          </p>
          <div className="city-empty-actions">
            <button type="button" className="city-primary-btn" onClick={() => navigate('/')}>
              Back to cities
            </button>
            <button type="button" className="city-reset-btn" onClick={() => navigate('/list')}>
              List your PG
            </button>
          </div>
        </div>
      ) : (
        <div className="city-results-list">
          {listings.map((pg) => (
            <PgCard key={pg._id} pg={pg} />
          ))}
        </div>
      )}
    </section>
  );
}
