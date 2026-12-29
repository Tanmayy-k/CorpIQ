import { useCallback, useState } from 'react';
import {
  appendRecentSearch,
  clearStoredRecentSearches,
  loadRecentSearches,
  saveRecentSearches,
} from '../lib/recentSearches';

/**
 * Manages session-scoped recent search queries backed safely by sessionStorage.
 * Stores only plain query strings (no company records or sensitive data).
 */
export function useRecentSearches() {
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    loadRecentSearches()
  );

  const addRecentSearch = useCallback((rawQuery: string) => {
    setRecentSearches((prev) => {
      const next = appendRecentSearch(prev, rawQuery);
      if (next !== prev) {
        saveRecentSearches(next);
      }
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    clearStoredRecentSearches();
  }, []);

  return {
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
  };
}
