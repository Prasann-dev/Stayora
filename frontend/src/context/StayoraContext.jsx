import { createContext, useContext, useEffect, useState } from 'react';
import {
  fetchShortlist,
  removeFromShortlist,
  saveToShortlist,
} from '../services/pgService.js';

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

function parseHashRoute() {
  const hash = window.location.hash.replace(/^#/, '') || '/';
  if (hash === '/saved') return { view: 'saved', pgId: null };
  if (hash === '/list') return { view: 'list', pgId: null };
  if (hash === '/admin') return { view: 'admin', pgId: null };
  if (hash.startsWith('/pg/')) {
    return { view: 'detail', pgId: decodeURIComponent(hash.slice(4)) };
  }
  return { view: 'home', pgId: null };
}

export function StayoraProvider({ children }) {
  const [route, setRoute] = useState(parseHashRoute);
  const [savedIds, setSavedIds] = useState(readLocalShortlist);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchShortlist(controller.signal)
      .then((serverIds) => {
        if (Array.isArray(serverIds) && serverIds.length > 0) {
          setSavedIds((prev) => Array.from(new Set([...serverIds, ...prev])));
        }
      })
      .catch(() => {
        // Keep local shortlist when backend is offline
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage quota errors in restricted browsing contexts.
    }
  }, [savedIds]);

  const navigate = (path) => {
    window.location.hash = path;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleSave = (pgId) => {
    if (!pgId || !OBJECT_ID_REGEX.test(pgId)) return;

    const currentlySaved = savedIds.includes(pgId);
    setSavedIds((prev) =>
      currentlySaved ? prev.filter((item) => item !== pgId) : [...prev, pgId]
    );

    const syncRequest = currentlySaved
      ? removeFromShortlist(pgId)
      : saveToShortlist(pgId);

    syncRequest.catch(() => {
      // Local state still persists in localStorage if network sync fails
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
