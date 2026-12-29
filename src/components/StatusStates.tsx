import { AlertTriangle, RefreshCw, SearchX, Sparkles } from 'lucide-react';

export function LoadingState() {
  return (
    <div className="space-y-3" role="status" aria-label="Loading company registry">
      <span className="sr-only">Loading company registry…</span>
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-xl border border-slate-200 bg-white p-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="h-4 w-2/3 max-w-xs rounded bg-slate-200" />
              <div className="h-3 w-1/3 max-w-[200px] rounded bg-slate-100" />
            </div>
            <div className="h-6 w-20 rounded-full bg-slate-100" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-3.5 sm:grid-cols-5">
            <div className="col-span-2 sm:col-span-1 space-y-1.5">
              <div className="h-2.5 w-16 rounded bg-slate-100" />
              <div className="h-3.5 w-36 rounded bg-slate-200" />
            </div>
            {[0, 1, 2, 3].map((c) => (
              <div key={c} className="space-y-1.5">
                <div className="h-2.5 w-14 rounded bg-slate-100" />
                <div className="h-3.5 w-20 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      className="rounded-xl border border-rose-200 bg-white px-6 py-10 text-center shadow-2xs"
      role="alert"
    >
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-navy-900">
        Failed to load company registry
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition hover:bg-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        <span>Retry loading data</span>
      </button>
    </div>
  );
}

const EXAMPLE_QUERIES = [
  { label: 'Harbourly Electricals Private Limited', hint: 'Current vs former' },
  { label: 'Manthan Logistics Private Limited', hint: 'Duplicate names' },
  { label: 'Rangoliya Steels Pvt Ltd', hint: 'Former name' },
  { label: 'U63241UP2023PTC100000', hint: 'Exact CIN' },
  { label: 'Kavreiya Chemcals', hint: 'Typo tolerance' },
];

interface InitialSearchHintProps {
  onSelectQuery: (query: string) => void;
}

export function InitialSearchHint({ onSelectQuery }: InitialSearchHintProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs">
      <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 mr-1">
        <Sparkles className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
        Try searching:
      </span>
      {EXAMPLE_QUERIES.map((ex) => (
        <button
          key={ex.label}
          type="button"
          onClick={() => onSelectQuery(ex.label)}
          title={ex.hint}
          className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          {ex.label}
        </button>
      ))}
    </div>
  );
}

interface NoResultsStateProps {
  query: string;
  filtersApplied: boolean;
  totalBeforeFilters: number;
  suggestions: string[];
  onApplySuggestion: (suggestion: string) => void;
  onClearFilters: () => void;
  onClearSearch: () => void;
}

export function NoResultsState({
  query,
  filtersApplied,
  totalBeforeFilters,
  suggestions,
  onApplySuggestion,
  onClearFilters,
  onClearSearch,
}: NoResultsStateProps) {
  const filteredOut = filtersApplied && totalBeforeFilters > 0;

  return (
    <div
      className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center shadow-2xs"
      role="status"
      aria-live="polite"
    >
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <SearchX className="h-5 w-5" aria-hidden="true" />
      </div>

      {filteredOut ? (
        <>
          <h2 className="mt-4 text-base font-semibold text-navy-900">
            No results match your active filters
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Found{' '}
            <span className="font-semibold text-navy-900 tabular-nums">
              {totalBeforeFilters.toLocaleString('en-IN')}
            </span>{' '}
            matching {totalBeforeFilters === 1 ? 'entity' : 'entities'}
            {query.trim() ? (
              <>
                {' '}
                for <span className="font-medium text-slate-800">&ldquo;{query.trim()}&rdquo;</span>
              </>
            ) : null}
            , but none match the selected state or status filter.
          </p>
        </>
      ) : (
        <>
          <h2 className="mt-4 text-base font-semibold text-navy-900">
            No matching companies found
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            {query.trim() ? (
              <>
                We couldn&apos;t find any registered or former company matching{' '}
                <span className="font-medium text-slate-800">&ldquo;{query.trim()}&rdquo;</span>.
                Try a shorter keyword, a partial CIN, or check the spelling.
              </>
            ) : (
              'No companies match the selected filters.'
            )}
          </p>
        </>
      )}

      {!filteredOut && suggestions.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="text-slate-500">Did you mean:</span>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onApplySuggestion(suggestion)}
              className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 font-medium text-blue-800 transition hover:border-blue-300 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        {filtersApplied && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex h-9 items-center rounded-lg bg-navy-900 px-4 text-sm font-medium text-white transition hover:bg-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            Clear filters
          </button>
        )}
        {query.trim() && (
          <button
            type="button"
            onClick={onClearSearch}
            className={`inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              filtersApplied
                ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                : 'bg-navy-900 text-white hover:bg-navy-800'
            }`}
          >
            Clear search
          </button>
        )}
      </div>

      {!filteredOut && (
        <ul className="mx-auto mt-6 max-w-md space-y-1 border-t border-slate-100 pt-4 text-left text-xs text-slate-500">
          <li>• Try searching by brand word alone (e.g. Manthan, Devgiri, Kaveriya).</li>
          <li>• Search using a former name or abbreviation such as Pvt Ltd.</li>
          <li>• Enter a full or partial CIN (e.g. U63241UP or 100137).</li>
        </ul>
      )}
    </div>
  );
}
