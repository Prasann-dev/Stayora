import { BENGALURU_AREAS } from '../utils/bengaluruAreas.js';
import './SearchBar.css';

export default function SearchBar({ filters, loading, onChange }) {
  return (
    <form
      className="search-bar"
      onSubmit={(e) => e.preventDefault()}
      role="search"
      aria-label="Search PG residences in Bengaluru"
    >
      <label className="search-field search-field-wide" htmlFor="pg-search-input">
        <span className="field-label">Neighborhood or PG name</span>
        <input
          id="pg-search-input"
          type="search"
          value={filters.q}
          onChange={(e) => onChange('q', e.target.value)}
          placeholder="Indiranagar, Koramangala, or hostel name"
          className="field-input"
        />
      </label>

      <label className="search-field" htmlFor="pg-area-select">
        <span className="field-label">Bengaluru area</span>
        <select
          id="pg-area-select"
          value={filters.area}
          onChange={(e) => onChange('area', e.target.value)}
          className="field-select"
        >
          {BENGALURU_AREAS.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>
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
