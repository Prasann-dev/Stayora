import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchPgListings } from '../services/pgService.js';

const DEFAULT_FILTERS = {
  q: '',
  area: 'All Bengaluru',
  sourceType: 'all',
  genderType: 'all',
  sort: 'recent',
};

export function usePgSearch() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [listings, setListings] = useState([]);
  const [categoryCounts, setCategoryCounts] = useState({
    Boys: 0,
    Girls: 0,
    'Co-living': 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  const hasActiveFilter = Boolean(
    filters.q.trim() ||
      filters.area !== 'All Bengaluru' ||
      filters.sourceType !== 'all' ||
      filters.genderType !== 'all'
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
    } catch (err) {
      if (err.name === 'AbortError') return;
      setListings([]);
      setError(err.message || 'Unable to load Bengaluru PG listings.');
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

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  return {
    filters,
    listings,
    categoryCounts,
    hasActiveFilter,
    loading,
    error,
    updateFilter,
    resetFilters,
    reload: () => loadListings(filters),
  };
}
