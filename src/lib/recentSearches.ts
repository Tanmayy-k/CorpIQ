import { MAX_QUERY_LENGTH } from './normalize';

export const RECENT_SEARCHES_KEY = 'corpiq:recent-searches';
export const MAX_RECENT_SEARCHES = 6;
const MIN_QUERY_LENGTH = 2;

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Pure helper to sanitize and normalize a query before saving as a recent search.
 * Returns null if the query is too short, empty, or punctuation-only.
 */
export function sanitizeRecentQuery(rawQuery: string): string | null {
  const trimmed = (rawQuery ?? '').trim().replace(/\s+/g, ' ');
  if (trimmed.length < MIN_QUERY_LENGTH) return null;
  if (!/[a-zA-Z0-9]/.test(trimmed)) return null;
  return trimmed.length > MAX_QUERY_LENGTH
    ? trimmed.slice(0, MAX_QUERY_LENGTH).trim()
    : trimmed;
}

/**
 * Pure helper that inserts a query at the front, deduplicates case-insensitively,
 * and caps the list at MAX_RECENT_SEARCHES.
 */
export function appendRecentSearch(
  existing: string[],
  rawQuery: string,
  limit = MAX_RECENT_SEARCHES
): string[] {
  const cleaned = sanitizeRecentQuery(rawQuery);
  if (!cleaned) return existing;

  const lower = cleaned.toLowerCase();
  const deduped = existing.filter((item) => item.toLowerCase() !== lower);
  return [cleaned, ...deduped].slice(0, limit);
}

/**
 * Reads session-scoped recent search strings safely.
 */
export function loadRecentSearches(storage: StorageLike | null = getDefaultStorage()): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const cleaned = sanitizeRecentQuery(item);
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(cleaned);
      if (result.length >= MAX_RECENT_SEARCHES) break;
    }
    return result;
  } catch {
    return [];
  }
}

/**
 * Persists recent search strings safely to sessionStorage.
 */
export function saveRecentSearches(
  searches: string[],
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(
      RECENT_SEARCHES_KEY,
      JSON.stringify(searches.slice(0, MAX_RECENT_SEARCHES))
    );
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

/**
 * Removes all stored recent searches safely.
 */
export function clearStoredRecentSearches(
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // Ignore storage errors gracefully
  }
}
