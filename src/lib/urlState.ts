import { MAX_QUERY_LENGTH } from './normalize';

export interface SearchUrlState {
  q: string;
  state: string;
  status: string;
}

export interface ParsedUrlState extends SearchUrlState {
  invalidState: string | null;
  invalidStatus: string | null;
  wasNormalized: boolean;
}

/**
 * Safely parses URL query parameters (?q=&state=&status=).
 * When validStates / validStatuses are supplied, matches case-insensitively
 * to canonical dataset values and flags unknown/invalid values.
 */
export function parseUrlState(
  rawSearch: string,
  validStates?: string[],
  validStatuses?: string[]
): ParsedUrlState {
  let params: URLSearchParams;
  try {
    const cleaned = rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch;
    params = new URLSearchParams(cleaned);
  } catch {
    return {
      q: '',
      state: '',
      status: '',
      invalidState: null,
      invalidStatus: null,
      wasNormalized: rawSearch.length > 0,
    };
  }

  const rawQ = params.get('q') ?? '';
  const rawState = params.get('state') ?? '';
  const rawStatus = params.get('status') ?? '';

  const trimmedQ = rawQ.trim();
  const q =
    trimmedQ.length > MAX_QUERY_LENGTH ? trimmedQ.slice(0, MAX_QUERY_LENGTH).trim() : trimmedQ;

  let state = rawState.trim();
  let invalidState: string | null = null;
  if (state && validStates && validStates.length > 0) {
    const match = validStates.find((s) => s.toLowerCase() === state.toLowerCase());
    if (match) {
      state = match;
    } else {
      invalidState = state;
      state = '';
    }
  }

  let status = rawStatus.trim();
  let invalidStatus: string | null = null;
  if (status && validStatuses && validStatuses.length > 0) {
    const match = validStatuses.find((s) => s.toLowerCase() === status.toLowerCase());
    if (match) {
      status = match;
    } else {
      invalidStatus = status;
      status = '';
    }
  }

  const canonical = buildUrlSearch({ q, state, status });
  const incomingNormalized = rawSearch === '?' ? '' : rawSearch;
  const wasNormalized =
    Boolean(invalidState || invalidStatus) ||
    (rawQ !== '' && rawQ !== q) ||
    (incomingNormalized !== '' && incomingNormalized !== canonical);

  return {
    q,
    state,
    status,
    invalidState,
    invalidStatus,
    wasNormalized,
  };
}

/**
 * Serializes search/filter state into a clean URL search string.
 * Omits empty parameters and returns '' when nothing is active.
 */
export function buildUrlSearch(state: SearchUrlState): string {
  const params = new URLSearchParams();
  const q = state.q.trim();
  const st = state.state.trim();
  const status = state.status.trim();

  if (q) {
    params.set('q', q.length > MAX_QUERY_LENGTH ? q.slice(0, MAX_QUERY_LENGTH).trim() : q);
  }
  if (st) {
    params.set('state', st);
  }
  if (status) {
    params.set('status', status);
  }

  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

/**
 * Builds the target relative URL (pathname + search + hash) without modifying origin.
 */
export function buildTargetUrl(
  pathname: string,
  state: SearchUrlState,
  hash = ''
): string {
  const search = buildUrlSearch(state);
  return `${pathname}${search}${hash}`;
}

/**
 * Pushes or replaces browser history safely if the search string actually changed.
 * Returns true if history was updated, false if it was already in sync.
 */
export function syncBrowserUrl(
  state: SearchUrlState,
  mode: 'push' | 'replace' = 'replace'
): boolean {
  if (typeof window === 'undefined' || !window.history) return false;

  const nextSearch = buildUrlSearch(state);
  if (window.location.search === nextSearch) {
    return false;
  }

  const targetUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
  try {
    if (mode === 'push') {
      window.history.pushState(null, '', targetUrl);
    } else {
      window.history.replaceState(null, '', targetUrl);
    }
    return true;
  } catch {
    return false;
  }
}
