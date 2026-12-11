import { createContext, useContext, useEffect, useState } from 'react';
import {
  fetchShortlist,
  removeFromShortlist,
  saveToShortlist,
} from '../services/pgService.js';
import { useAuth } from './AuthContext.jsx';

const StayoraContext = createContext(null);
const STORAGE_KEY = 'stayora_saved_pg_ids';
const COMPARE_STORAGE_KEY = 'stayora_compare_pg_ids';
const MAX_COMPARE_PGS = 3;
const OBJECT_ID_REGEX = /^[a-f0-9]{24}$/i;

function readLocalIds(key, limit = Infinity) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter((id) => typeof id === 'string' && OBJECT_ID_REGEX.test(id));
    return Number.isFinite(limit) ? valid.slice(0, limit) : valid;
  } catch {
    return [];
  }
}

function parseCurrentRoute() {
  const hashRoute = window.location.hash.replace(/^#/, '');
  const pathRoute = window.location.pathname;
  const rawTarget = hashRoute || (pathRoute && pathRoute !== '/' ? pathRoute : '/');
  const [target, queryStr = ''] = rawTarget.split('?');
  const params = new URLSearchParams(queryStr);

  if (target === '/auth') return { view: 'auth', pgId: null };
  if (target === '/student') return { view: 'student', pgId: null };
  if (target === '/saved') return { view: 'saved', pgId: null };
  if (target === '/compare') return { view: 'compare', pgId: null };
  if (target === '/calculator') {
    return { view: 'calculator', pgId: params.get('pgId') || null };
  }
  if (target === '/match') return { view: 'match', pgId: null };
  if (target === '/list') return { view: 'list', pgId: null };
  if (target === '/admin') return { view: 'admin', pgId: null };
  if (target === '/about') return { view: 'about', pgId: null };
  if (target === '/contact') return { view: 'contact', pgId: null };
  if (target === '/privacy') return { view: 'privacy', pgId: null };
  if (target === '/stays') {
    return {
      view: 'city',
      pgId: null,
      city: 'Bengaluru',
      area: params.get('area') || 'All Areas',
      genderType: params.get('gender') || 'all',
    };
  }
  if (target.startsWith('/area/')) {
    return {
      view: 'city',
      pgId: null,
      city: 'Bengaluru',
      area: decodeURIComponent(target.slice(6)) || 'All Areas',
      genderType: params.get('gender') || 'all',
    };
  }
  if (target.startsWith('/city/')) {
    return {
      view: 'city',
      pgId: null,
      city: 'Bengaluru',
      area: params.get('area') || 'All Areas',
      genderType: params.get('gender') || 'all',
    };
  }
  if (target.startsWith('/pg/')) {
    return { view: 'detail', pgId: decodeURIComponent(target.slice(4)) };
  }
  return { view: 'home', pgId: null };
}

export function StayoraProvider({ children }) {
  const { token, user } = useAuth();
  const [route, setRoute] = useState(parseCurrentRoute);
  const [savedIds, setSavedIds] = useState(() => readLocalIds(STORAGE_KEY));
  const [compareIds, setCompareIds] = useState(() =>
    readLocalIds(COMPARE_STORAGE_KEY, MAX_COMPARE_PGS)
  );
  const [compareNotice, setCompareNotice] = useState('');

  useEffect(() => {
    const onRouteChange = () => setRoute(parseCurrentRoute());
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  useEffect(() => {
    if (user && user.role !== 'student') return undefined;
    const controller = new AbortController();
    fetchShortlist(token, controller.signal)
      .then((serverIds) => {
        if (Array.isArray(serverIds)) {
          if (token) {
            setSavedIds(serverIds);
          } else if (serverIds.length > 0) {
            setSavedIds((prev) => Array.from(new Set([...serverIds, ...prev])));
          }
        }
      })
      .catch(() => {
        // Keep local shortlist when backend is offline
      });
    return () => controller.abort();
  }, [token, user]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts.
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(compareIds));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts.
    }
  }, [compareIds]);

  useEffect(() => {
    if (!compareNotice) return undefined;
    const timer = setTimeout(() => setCompareNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [compareNotice]);

  const navigate = (path) => {
    if (window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
    }
    window.location.hash = path;
    setRoute(parseCurrentRoute());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleSave = (pgId) => {
    if (!pgId || !OBJECT_ID_REGEX.test(pgId)) return;

    const currentlySaved = savedIds.includes(pgId);
    setSavedIds((prev) =>
      currentlySaved ? prev.filter((item) => item !== pgId) : [...prev, pgId]
    );

    const syncRequest = currentlySaved
      ? removeFromShortlist(pgId, token)
      : saveToShortlist(pgId, token);

    syncRequest.catch(() => {
      // Local state still persists if network sync fails
    });
  };

  const isSaved = (pgId) => savedIds.includes(pgId);

  const toggleCompare = (pgId) => {
    if (!pgId || !OBJECT_ID_REGEX.test(pgId)) return;
    setCompareIds((prev) => {
      if (prev.includes(pgId)) {
        setCompareNotice('');
        return prev.filter((item) => item !== pgId);
      }
      if (prev.length >= MAX_COMPARE_PGS) {
        setCompareNotice(`You can compare up to ${MAX_COMPARE_PGS} PG listings at a time.`);
        return prev;
      }
      setCompareNotice('');
      return [...prev, pgId];
    });
  };

  const removeCompare = (pgId) => {
    setCompareNotice('');
    setCompareIds((prev) => prev.filter((item) => item !== pgId));
  };

  const clearCompare = () => {
    setCompareNotice('');
    setCompareIds([]);
  };

  const isCompared = (pgId) => compareIds.includes(pgId);

  const pruneSavedIds = (deadIds = []) => {
    if (!deadIds.length) return;
    const deadSet = new Set(deadIds);
    setSavedIds((prev) => prev.filter((id) => !deadSet.has(id)));
  };

  const pruneCompareIds = (deadIds = []) => {
    if (!deadIds.length) return;
    const deadSet = new Set(deadIds);
    setCompareIds((prev) => prev.filter((id) => !deadSet.has(id)));
  };

  return (
    <StayoraContext.Provider
      value={{
        route,
        navigate,
        savedIds,
        toggleSave,
        isSaved,
        pruneSavedIds,
        compareIds,
        compareNotice,
        toggleCompare,
        removeCompare,
        clearCompare,
        pruneCompareIds,
        isCompared,
      }}
    >
      {children}
    </StayoraContext.Provider>
  );
}

export function useStayora() {
  const ctx = useContext(StayoraContext);
  if (!ctx) throw new Error('useStayora must be used inside StayoraProvider');
  return ctx;
}
