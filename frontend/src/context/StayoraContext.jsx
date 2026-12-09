import { createContext, useContext, useEffect, useState } from 'react';
import {
  fetchShortlist,
  removeFromShortlist,
  saveToShortlist,
} from '../services/pgService.js';
import { useAuth } from './AuthContext.jsx';

const StayoraContext = createContext(null);
const STORAGE_KEY = 'stayora_saved_pg_ids';
const OBJECT_ID_REGEX = /^[a-f0-9]{24}$/i;

function readLocalShortlist() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((id) => typeof id === 'string' && OBJECT_ID_REGEX.test(id))
      : [];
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
  if (target === '/owner') return { view: 'owner', pgId: null };
  if (target === '/saved') return { view: 'saved', pgId: null };
  if (target === '/list') return { view: 'list', pgId: null };
  if (target === '/admin') return { view: 'admin', pgId: null };
  if (target === '/stays') {
    return {
      view: 'city',
      pgId: null,
      city: 'All Cities',
      genderType: params.get('gender') || 'all',
    };
  }
  if (target.startsWith('/city/')) {
    return {
      view: 'city',
      pgId: null,
      city: decodeURIComponent(target.slice(6)) || 'All Cities',
      genderType: params.get('gender') || 'all',
    };
  }
  if (target.startsWith('/pg/')) {
    return { view: 'detail', pgId: decodeURIComponent(target.slice(4)) };
  }
  return { view: 'home', pgId: null };
}

export function StayoraProvider({ children }) {
  const { token } = useAuth();
  const [route, setRoute] = useState(parseCurrentRoute);
  const [savedIds, setSavedIds] = useState(readLocalShortlist);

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
  }, [token]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts.
    }
  }, [savedIds]);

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

  return (
    <StayoraContext.Provider
      value={{ route, navigate, savedIds, toggleSave, isSaved }}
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
