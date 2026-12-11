import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPgListings } from '../services/pgService.js';

const DEFAULT_FILTERS = {
  q: '',
  city: 'Bengaluru',
  area: 'All Areas',
  sourceType: 'all',
  genderType: 'all',
  sharingType: '',
  nearLat: null,
  nearLng: null,
  sort: 'recent',
};

export function usePgSearch(initialOverrides = {}) {
  const [filters, setFilters] = useState(() => ({
    ...DEFAULT_FILTERS,
    ...initialOverrides,
  }));
  const [listings, setListings] = useState([]);
  const [categoryCounts, setCategoryCounts] = useState({
    Boys: 0,
    Girls: 0,
    'Co-living': 0,
  });
  const [cityCounts, setCityCounts] = useState({});
  const [areaCounts, setAreaCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  const hasActiveFilter = Boolean(
    filters.q.trim() ||
      (filters.area !== 'All Areas' && filters.area !== 'All Bengaluru') ||
      filters.sourceType !== 'all' ||
      filters.genderType !== 'all' ||
      filters.sharingType ||
      (typeof filters.nearLat === 'number' && typeof filters.nearLng === 'number')
  );

  const loadListings = useCallback(async (activeFilters) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');

    try {
      const result = await fetchPgListings(activeFilters, controller.signal);
      setListings(result.items);
      setCategoryCounts(result.categoryCounts);
      setCityCounts(result.cityCounts || {});
      setAreaCounts(result.areaCounts || {});
    } catch (err) {
      if (err.name === 'AbortError') return;
      setListings([]);
      setError(err.message || 'Unable to load PG listings.');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadListings(filters);
    }, 150);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [filters, loadListings]);

  const updateFilter = useCallback((key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const updateFilters = useCallback((patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilters = useCallback(() => setFilters(DEFAULT_FILTERS), []);

  return {
    filters,
    listings,
    categoryCounts,
    cityCounts,
    areaCounts,
    hasActiveFilter,
    loading,
    error,
    updateFilter,
    updateFilters,
    resetFilters,
    reload: () => loadListings(filters),
  };
}
