import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ShieldCheck, X } from 'lucide-react';
import { CompanyList } from './components/CompanyList';
import { FilterBar } from './components/FilterBar';
import { Header } from './components/Header';
import { RecentSearches } from './components/RecentSearches';
import { SearchBar } from './components/SearchBar';
import {
  ErrorState,
  InitialSearchHint,
  LoadingState,
  NoResultsState,
} from './components/StatusStates';
import { useCompanies } from './hooks/useCompanies';
import { useRecentSearches } from './hooks/useRecentSearches';
import { createSearchEngine } from './lib/search';
import { parseUrlState, syncBrowserUrl } from './lib/urlState';

const URL_REPLACE_DEBOUNCE_MS = 300;
const RECENT_SAVE_DEBOUNCE_MS = 900;

export default function App() {
  const { dataset, loading, error, retry } = useCompanies();
  const { recentSearches, addRecentSearch, clearRecentSearches } = useRecentSearches();

  const initialUrl = useMemo(
    () =>
      parseUrlState(typeof window !== 'undefined' ? window.location.search : ''),
    []
  );

  const [query, setQuery] = useState(initialUrl.q);
  const [selectedState, setSelectedState] = useState(initialUrl.state);
  const [selectedStatus, setSelectedStatus] = useState(initialUrl.status);
  const [ignoredUrlNotice, setIgnoredUrlNotice] = useState<string | null>(null);

  const urlTimerRef = useRef<number | null>(null);
  const recentTimerRef = useRef<number | null>(null);
  const hasValidatedUrlRef = useRef(false);

  const engine = useMemo(() => {
    if (!dataset) return null;
    return createSearchEngine(dataset.companies);
  }, [dataset]);

  const states = useMemo(() => dataset?.meta.states ?? [], [dataset]);
  const statuses = useMemo(() => dataset?.meta.statuses ?? [], [dataset]);

  const clearPendingTimers = useCallback(() => {
    if (urlTimerRef.current !== null) {
      window.clearTimeout(urlTimerRef.current);
      urlTimerRef.current = null;
    }
    if (recentTimerRef.current !== null) {
      window.clearTimeout(recentTimerRef.current);
      recentTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearPendingTimers();
  }, [clearPendingTimers]);

  // One-time validation & canonicalization of incoming URL filter parameters once dataset loads
  useEffect(() => {
    if (!dataset || hasValidatedUrlRef.current) return;
    hasValidatedUrlRef.current = true;

    const validated = parseUrlState(window.location.search, states, statuses);
    const ignored: string[] = [];
    if (validated.invalidState) ignored.push(`state="${validated.invalidState}"`);
    if (validated.invalidStatus) ignored.push(`status="${validated.invalidStatus}"`);

    if (ignored.length > 0) {
      setIgnoredUrlNotice(
        `Ignored unrecognized URL filter${ignored.length > 1 ? 's' : ''}: ${ignored.join(', ')}.`
      );
    }

    if (validated.wasNormalized) {
      setQuery(validated.q);
      setSelectedState(validated.state);
      setSelectedStatus(validated.status);
      syncBrowserUrl(
        { q: validated.q, state: validated.state, status: validated.status },
        'replace'
      );
    }
  }, [dataset, states, statuses]);

  // Browser Back / Forward support (no loop: popstate never writes back to history)
  useEffect(() => {
    function handlePopState() {
      clearPendingTimers();
      const parsed = parseUrlState(
        window.location.search,
        states.length > 0 ? states : undefined,
        statuses.length > 0 ? statuses : undefined
      );
      setQuery(parsed.q);
      setSelectedState(parsed.state);
      setSelectedStatus(parsed.status);
      setIgnoredUrlNotice(null);
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [clearPendingTimers, states, statuses]);

  const handleQueryChange = useCallback(
    (nextQuery: string) => {
      setQuery(nextQuery);
      setIgnoredUrlNotice(null);
      clearPendingTimers();

      // Debounce URL replaceState while typing so Back/Forward history stays clean
      urlTimerRef.current = window.setTimeout(() => {
        syncBrowserUrl(
          { q: nextQuery, state: selectedState, status: selectedStatus },
          'replace'
        );
        urlTimerRef.current = null;
      }, URL_REPLACE_DEBOUNCE_MS);

      // Save to session recent searches after user pauses on a valid query
      if (nextQuery.trim().length >= 2) {
        recentTimerRef.current = window.setTimeout(() => {
          addRecentSearch(nextQuery);
          recentTimerRef.current = null;
        }, RECENT_SAVE_DEBOUNCE_MS);
      }
    },
    [addRecentSearch, clearPendingTimers, selectedState, selectedStatus]
  );

  // Explicit query commit (Enter key, example chip, recent search, suggestion click)
  const commitQuery = useCallback(
    (nextQuery: string) => {
      clearPendingTimers();
      setIgnoredUrlNotice(null);
      setQuery(nextQuery);
      syncBrowserUrl(
        { q: nextQuery, state: selectedState, status: selectedStatus },
        'push'
      );
      if (nextQuery.trim().length >= 2) {
        addRecentSearch(nextQuery);
      }
    },
    [addRecentSearch, clearPendingTimers, selectedState, selectedStatus]
  );

  const handleStateChange = useCallback(
    (nextState: string) => {
      clearPendingTimers();
      setIgnoredUrlNotice(null);
      setSelectedState(nextState);
      syncBrowserUrl(
        { q: query, state: nextState, status: selectedStatus },
        'push'
      );
    },
    [clearPendingTimers, query, selectedStatus]
  );

  const handleStatusChange = useCallback(
    (nextStatus: string) => {
      clearPendingTimers();
      setIgnoredUrlNotice(null);
      setSelectedStatus(nextStatus);
      syncBrowserUrl(
        { q: query, state: selectedState, status: nextStatus },
        'push'
      );
    },
    [clearPendingTimers, query, selectedState]
  );

  const handleClearFilters = useCallback(() => {
    clearPendingTimers();
    setIgnoredUrlNotice(null);
    setSelectedState('');
    setSelectedStatus('');
    syncBrowserUrl({ q: query, state: '', status: '' }, 'push');
  }, [clearPendingTimers, query]);

  const handleClearSearch = useCallback(() => {
    clearPendingTimers();
    setIgnoredUrlNotice(null);
    setQuery('');
    syncBrowserUrl({ q: '', state: selectedState, status: selectedStatus }, 'push');
  }, [clearPendingTimers, selectedState, selectedStatus]);

  const searchResponse = useMemo(() => {
    if (!engine) return null;
    return engine.search(query, {
      states: selectedState ? [selectedState] : undefined,
      statuses: selectedStatus ? [selectedStatus] : undefined,
    });
  }, [engine, query, selectedState, selectedStatus]);

  const hasQuery = Boolean(query.trim());
  const hasFilters = Boolean(selectedState || selectedStatus);
  const resetKey = `${query}::${selectedState}::${selectedStatus}`;

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8fa] text-slate-900">
      <a
        href="#corpiq-search"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-navy-900 focus:px-3.5 focus:py-2 focus:text-xs focus:font-medium focus:text-white focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-brand-blue"
      >
        Skip to search
      </a>

      <Header meta={dataset?.meta ?? null} />

      {/* Elevated Hero + Search Centerpiece Band */}
      <section
        className="bg-hero-surface relative overflow-x-clip border-b border-slate-200/80"
        aria-label="Company search"
      >
        <div
          className="bg-hero-grid pointer-events-none absolute inset-0"
          aria-hidden="true"
        />
        <div className="relative mx-auto w-full max-w-5xl px-4 pb-8 pt-9 sm:px-6 sm:pb-10 sm:pt-12">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/80 px-3 py-1 text-[11.5px] font-medium text-blue-900 shadow-2xs">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-blue" aria-hidden="true" />
              <span>Entity Registry · Deterministic 6-Tier Search</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-[28px] font-bold leading-[1.12] tracking-[-0.03em] text-navy-950 sm:text-[40px] lg:text-[44px]">
                Indian corporate intelligence.{' '}
                <span className="bg-gradient-to-r from-navy-800 via-brand-blue to-blue-500 bg-clip-text text-transparent">
                  One search away.
                </span>
              </h1>
              <p className="max-w-2xl text-[14.5px] leading-relaxed text-slate-600 sm:text-[16px]">
                Discover, verify and explore registered Indian companies through intelligent
                name and CIN search.
              </p>
            </div>
          </div>

          <div className="mt-7 space-y-4 sm:mt-8">
            <SearchBar
              value={query}
              onChange={handleQueryChange}
              onCommit={commitQuery}
              onClear={handleClearSearch}
              wasTruncated={searchResponse?.wasTruncated ?? false}
              disabled={loading || Boolean(error)}
            />

            {ignoredUrlNotice && (
              <div
                role="status"
                className="animate-fade-in flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900 shadow-2xs"
              >
                <span className="inline-flex items-center gap-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                  {ignoredUrlNotice}
                </span>
                <button
                  type="button"
                  onClick={() => setIgnoredUrlNotice(null)}
                  aria-label="Dismiss notice"
                  className="rounded-md p-1 text-amber-700 transition motion-reduce:transition-none hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {!loading && !error && (
              <RecentSearches
                searches={recentSearches}
                activeQuery={query}
                onSelect={commitQuery}
                onClear={clearRecentSearches}
              />
            )}

            {!loading && !error && !hasQuery && !hasFilters && (
              <InitialSearchHint onSelectQuery={commitQuery} />
            )}
          </div>
        </div>
      </section>

      {/* Results Canvas */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <section className="space-y-4" aria-label="Search results">
          {loading ? (
            <LoadingState />
          ) : error ? (
            <ErrorState message={error} onRetry={retry} />
          ) : searchResponse ? (
            <>
              <FilterBar
                states={states}
                statuses={statuses}
                selectedState={selectedState}
                selectedStatus={selectedStatus}
                onStateChange={handleStateChange}
                onStatusChange={handleStatusChange}
                onClearFilters={handleClearFilters}
                resultCount={searchResponse.totalAfterFilters}
                totalBeforeFilters={searchResponse.totalBeforeFilters}
                hasQuery={hasQuery}
              />

              {searchResponse.results.length > 0 ? (
                <CompanyList results={searchResponse.results} resetKey={resetKey} />
              ) : (
                <NoResultsState
                  query={query}
                  filtersApplied={searchResponse.filtersApplied}
                  totalBeforeFilters={searchResponse.totalBeforeFilters}
                  suggestions={searchResponse.suggestions}
                  onApplySuggestion={commitQuery}
                  onClearFilters={handleClearFilters}
                  onClearSearch={handleClearSearch}
                />
              )}
            </>
          ) : null}
        </section>
      </main>

      <footer className="mt-auto border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-1.5 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span className="flex items-center gap-2">
            <strong className="font-semibold tracking-tight text-navy-900">
              Corp<span className="text-brand-blue">IQ</span>
            </strong>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <span>Corporate intelligence. Simplified.</span>
          </span>
          <span className="text-slate-500">
            Data source: companies.csv (fictional evaluation dataset)
          </span>
        </div>
      </footer>
    </div>
  );
}
