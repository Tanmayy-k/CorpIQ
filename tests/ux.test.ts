import { describe, expect, it } from 'vitest';
import {
  MAX_RECENT_SEARCHES,
  RECENT_SEARCHES_KEY,
  appendRecentSearch,
  clearStoredRecentSearches,
  loadRecentSearches,
  sanitizeRecentQuery,
  saveRecentSearches,
  type StorageLike,
} from '../src/lib/recentSearches';
import { MAX_QUERY_LENGTH } from '../src/lib/normalize';
import { buildTargetUrl, buildUrlSearch, parseUrlState } from '../src/lib/urlState';

const VALID_STATES = [
  'Delhi',
  'Gujarat',
  'Karnataka',
  'Kerala',
  'Maharashtra',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'West Bengal',
];

const VALID_STATUSES = ['Active', 'Amalgamated', 'Strike Off', 'Under Liquidation'];

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function createThrowingStorage(): StorageLike {
  return {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    },
  };
}

describe('URL Query-Parameter Synchronization', () => {
  it('parses valid q, state, and status parameters', () => {
    const parsed = parseUrlState(
      '?q=manthan&state=Telangana&status=Active',
      VALID_STATES,
      VALID_STATUSES
    );
    expect(parsed.q).toBe('manthan');
    expect(parsed.state).toBe('Telangana');
    expect(parsed.status).toBe('Active');
    expect(parsed.invalidState).toBeNull();
    expect(parsed.invalidStatus).toBeNull();
    expect(parsed.wasNormalized).toBe(false);
  });

  it('canonicalizes state and status case-insensitively and trims whitespace', () => {
    const parsed = parseUrlState(
      '?q=%20%20bluepeak%20&state=karnataka&status=under%20liquidation',
      VALID_STATES,
      VALID_STATUSES
    );
    expect(parsed.q).toBe('bluepeak');
    expect(parsed.state).toBe('Karnataka');
    expect(parsed.status).toBe('Under Liquidation');
    expect(parsed.wasNormalized).toBe(true);
  });

  it('drops invalid or unknown state/status parameters gracefully and flags them', () => {
    const parsed = parseUrlState(
      '?q=kaveriya&state=Atlantis&status=Dormant',
      VALID_STATES,
      VALID_STATUSES
    );
    expect(parsed.q).toBe('kaveriya');
    expect(parsed.state).toBe('');
    expect(parsed.status).toBe('');
    expect(parsed.invalidState).toBe('Atlantis');
    expect(parsed.invalidStatus).toBe('Dormant');
    expect(parsed.wasNormalized).toBe(true);
  });

  it('handles empty, unknown-only, and over-long query parameters safely', () => {
    expect(parseUrlState('', VALID_STATES, VALID_STATUSES)).toEqual({
      q: '',
      state: '',
      status: '',
      invalidState: null,
      invalidStatus: null,
      wasNormalized: false,
    });

    const overlong = 'a'.repeat(MAX_QUERY_LENGTH + 80);
    const parsed = parseUrlState(`?q=${overlong}&foo=bar`, VALID_STATES, VALID_STATUSES);
    expect(parsed.q.length).toBe(MAX_QUERY_LENGTH);
    expect(parsed.wasNormalized).toBe(true);
  });

  it('builds clean URL search strings and removes empty parameters', () => {
    expect(buildUrlSearch({ q: '', state: '', status: '' })).toBe('');
    expect(buildUrlSearch({ q: 'manthan', state: 'Telangana', status: 'Active' })).toBe(
      '?q=manthan&state=Telangana&status=Active'
    );
    expect(buildUrlSearch({ q: 'Aarohan (India)', state: '', status: 'Strike Off' })).toBe(
      '?q=Aarohan+%28India%29&status=Strike+Off'
    );
    expect(buildTargetUrl('/', { q: '', state: '', status: '' })).toBe('/');
    expect(buildTargetUrl('/', { q: 'manthan', state: '', status: 'Active' })).toBe(
      '/?q=manthan&status=Active'
    );
  });

  it('round-trips Back/Forward state snapshots cleanly', () => {
    const historyStack = [
      buildUrlSearch({ q: '', state: '', status: '' }),
      buildUrlSearch({ q: 'manthan', state: '', status: '' }),
      buildUrlSearch({ q: 'manthan', state: 'Telangana', status: 'Active' }),
    ];

    // Step backward and forward and assert state matches every entry
    const back1 = parseUrlState(historyStack[1], VALID_STATES, VALID_STATUSES);
    expect(back1.q).toBe('manthan');
    expect(back1.state).toBe('');
    expect(back1.status).toBe('');

    const back0 = parseUrlState(historyStack[0], VALID_STATES, VALID_STATUSES);
    expect(back0.q).toBe('');

    const forward = parseUrlState(historyStack[2], VALID_STATES, VALID_STATUSES);
    expect(forward.q).toBe('manthan');
    expect(forward.state).toBe('Telangana');
    expect(forward.status).toBe('Active');
  });
});

describe('Session-Scoped Recent Searches', () => {
  it('sanitizes queries and rejects empty, 1-char, or punctuation-only strings', () => {
    expect(sanitizeRecentQuery('')).toBeNull();
    expect(sanitizeRecentQuery('   ')).toBeNull();
    expect(sanitizeRecentQuery('a')).toBeNull();
    expect(sanitizeRecentQuery('@@@')).toBeNull();
    expect(sanitizeRecentQuery('  Manthan   Logistics  ')).toBe('Manthan Logistics');
  });

  it('deduplicates case-insensitively, moves re-searches to front, and caps at MAX_RECENT_SEARCHES', () => {
    let list: string[] = [];
    for (const q of [
      'Aarohan',
      'Bluepeak',
      'Chandika',
      'Devgiri',
      'Everline',
      'Falconry',
      'Girnar',
    ]) {
      list = appendRecentSearch(list, q);
    }

    expect(list).toHaveLength(MAX_RECENT_SEARCHES);
    expect(list[0]).toBe('Girnar');
    expect(list.includes('Aarohan')).toBe(false);

    // Re-searching an existing item with different casing moves it to front without duplicating
    list = appendRecentSearch(list, 'devgiri');
    expect(list).toHaveLength(MAX_RECENT_SEARCHES);
    expect(list[0]).toBe('devgiri');
    expect(list.filter((x) => x.toLowerCase() === 'devgiri')).toHaveLength(1);
  });

  it('persists, reloads, deduplicates corrupt data, and clears via sessionStorage', () => {
    const storage = createMemoryStorage();
    saveRecentSearches(['Manthan', 'Kaveriya', 'Bluepeak'], storage);
    expect(loadRecentSearches(storage)).toEqual(['Manthan', 'Kaveriya', 'Bluepeak']);

    clearStoredRecentSearches(storage);
    expect(loadRecentSearches(storage)).toEqual([]);

    // Corrupt / mixed payloads are safely filtered
    storage.setItem(RECENT_SEARCHES_KEY, JSON.stringify([42, 'a', 'Manthan', 'manthan', 'U63241']));
    expect(loadRecentSearches(storage)).toEqual(['Manthan', 'U63241']);

    storage.setItem(RECENT_SEARCHES_KEY, '{not valid json');
    expect(loadRecentSearches(storage)).toEqual([]);
  });

  it('fails gracefully when sessionStorage is unavailable or throws', () => {
    const broken = createThrowingStorage();
    expect(loadRecentSearches(broken)).toEqual([]);
    expect(() => saveRecentSearches(['Manthan'], broken)).not.toThrow();
    expect(() => clearStoredRecentSearches(broken)).not.toThrow();
  });
});
