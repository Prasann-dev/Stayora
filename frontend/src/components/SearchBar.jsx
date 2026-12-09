import { STAYORA_CITIES } from '../utils/bengaluruAreas.js';
import './SearchBar.css';

export default function SearchBar({ filters, loading, onChange, onBatchChange }) {
  function handleCityInputChange(e) {
    const raw = e.target.value;
    const nextCity = raw.trim() ? raw : 'All Cities';
    if (onBatchChange) {
      onBatchChange({ city: nextCity, area: 'All Areas' });
    } else {
      onChange('city', nextCity);
    }
  }

  return (
    <form
      className="search-bar"
      onSubmit={(e) => e.preventDefault()}
      role="search"
      aria-label="Search PG residences across cities"
    >
      <label className="search-field" htmlFor="pg-city-input">
        <span className="field-label">Search city</span>
        <input
          id="pg-city-input"
          type="search"
          list="stayora-city-options"
          value={filters.city === 'All Cities' ? '' : filters.city}
          onChange={handleCityInputChange}
          placeholder="Search city (Bengaluru, Delhi, Mumbai…)"
          className="field-input"
        />
        <datalist id="stayora-city-options">
          <option value="All Cities" />
          {STAYORA_CITIES.map((city) => (
            <option key={city.name} value={city.name} />
          ))}
        </datalist>
      </label>

      <label className="search-field search-field-wide" htmlFor="pg-search-input">
        <span className="field-label">Neighborhood or PG name</span>
        <input
          id="pg-search-input"
          type="search"
          value={filters.q}
          onChange={(e) => onChange('q', e.target.value)}
          placeholder="Indiranagar, Koramangala, Whitefield, or PG name"
          className="field-input"
        />
      </label>

      <label className="search-field" htmlFor="pg-source-select">
        <span className="field-label">Source</span>
        <select
          id="pg-source-select"
          value={filters.sourceType}
          onChange={(e) => onChange('sourceType', e.target.value)}
          className="field-select"
        >
          <option value="all">All sources</option>
          <option value="demo_seed">Demo samples</option>
          <option value="owner_submission">Owner submissions</option>
          <option value="openstreetmap">OpenStreetMap</option>
        </select>
      </label>

      <label className="search-field" htmlFor="pg-sort-select">
        <span className="field-label">Sort by</span>
        <select
          id="pg-sort-select"
          value={filters.sort}
          onChange={(e) => onChange('sort', e.target.value)}
          className="field-select"
          disabled={loading}
        >
          <option value="recent">Newest first</option>
          <option value="rating_desc">Highest rated</option>
          <option value="rent_asc">Rent: Low to High</option>
          <option value="rent_desc">Rent: High to Low</option>
        </select>
      </label>
    </form>
  );
}
