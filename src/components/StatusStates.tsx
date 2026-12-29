import { AlertTriangle, RefreshCw, Search, SearchX, Sparkles } from 'lucide-react';

export function LoadingState() {
  return (
    <div className="space-y-3" role="status" aria-label="Loading company registry">
      <span className="sr-only">Loading company registry…</span>
      {/* Toolbar skeleton */}
      <div className="animate-pulse rounded-xl border border-slate-200/80 bg-white px-4 py-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="h-4 w-44 rounded bg-slate-200" />
          <div className="flex gap-2">
            <div className="h-9 w-36 rounded-lg bg-slate-100" />
            <div className="h-9 w-36 rounded-lg bg-slate-100" />
          </div>
        </div>
      </div>

      {/* Card skeletons */}
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-xl border border-slate-200/90 bg-white p-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 max-w-sm rounded bg-slate-200" />
              <div className="h-3 w-1/3 max-w-[210px] rounded bg-slate-100" />
            </div>
            <div className="h-6 w-20 rounded-full bg-slate-100" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 rounded-lg border border-slate-100 bg-slate-50/75 px-3.5 py-3 sm:grid-cols-3 lg:grid-cols-[1.65fr_0.95fr_0.95fr_1fr_0.85fr]">
            <div className="col-span-2 space-y-1.5 sm:col-span-1">
              <div className="h-2.5 w-20 rounded bg-slate-200/80" />
              <div className="h-3.5 w-36 rounded bg-slate-200" />
            </div>
            {[0, 1, 2, 3].map((c) => (
              <div key={c} className="space-y-1.5">
                <div className="h-2.5 w-14 rounded bg-slate-200/80" />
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
      className="animate-fade-in shadow-card rounded-2xl border border-rose-200/90 bg-white px-6 py-12 text-center"
      role="alert"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-rose-100 bg-rose-50 text-rose-700 shadow-2xs">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-base font-semibold tracking-tight text-navy-900">
        Failed to load company registry
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-navy-900 px-5 text-sm font-medium text-white shadow-xs transition motion-reduce:transition-none hover:bg-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        <span>Retry loading data</span>
      </button>
    </div>
  );
}

const EXAMPLE_QUERIES = [
  { label: 'Harbourly Electricals Private Limited', tag: 'Current vs former' },
  { label: 'Manthan Logistics Private Limited', tag: 'Duplicates' },
  { label: 'Rangoliya Steels Pvt Ltd', tag: 'Former name' },
  { label: 'U63241UP2023PTC100000', tag: 'Exact CIN' },
  { label: 'Kavreiya Chemcals', tag: 'Typo' },
];

interface InitialSearchHintProps {
  onSelectQuery: (query: string) => void;
}

export function InitialSearchHint({ onSelectQuery }: InitialSearchHintProps) {
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-3">
      <span className="inline-flex shrink-0 items-center gap-1.5 pt-1 text-xs font-medium text-slate-500">
        <Sparkles className="h-3.5 w-3.5 text-brand-blue" aria-hidden="true" />
        Try an example
      </span>
      <div className="flex flex-wrap gap-2">
        {EXAMPLE_QUERIES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            onClick={() => onSelectQuery(ex.label)}
            className="group inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200/90 bg-white/90 px-2.5 py-1.5 text-left text-xs shadow-[0_1px_2px_rgba(11,31,58,0.03)] transition motion-reduce:transition-none hover:border-blue-300 hover:bg-blue-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
          >
            <span className="truncate font-medium text-slate-800 group-hover:text-navy-950">
              {ex.label}
            </span>
            <span className="hidden shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 transition-colors motion-reduce:transition-none group-hover:bg-blue-100/80 group-hover:text-blue-800 sm:inline-block">
              {ex.tag}
            </span>
          </button>
        ))}
      </div>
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
      className="animate-fade-in shadow-card rounded-2xl border border-slate-200/90 bg-white px-6 py-12 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 text-slate-500 shadow-2xs">
        <SearchX className="h-5 w-5" aria-hidden="true" />
      </div>

      {filteredOut ? (
        <>
          <h2 className="mt-4 text-base font-semibold tracking-tight text-navy-900">
            No results match your active filters
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
            Found{' '}
            <span className="font-semibold text-navy-900 tabular-nums">
              {totalBeforeFilters.toLocaleString('en-IN')}
            </span>{' '}
            matching {totalBeforeFilters === 1 ? 'entity' : 'entities'}
            {query.trim() ? (
              <>
                {' '}
                for <span className="font-medium text-navy-900">&ldquo;{query.trim()}&rdquo;</span>
              </>
            ) : null}
            , but none match the selected state or status filter.
          </p>
        </>
      ) : (
        <>
          <h2 className="mt-4 text-base font-semibold tracking-tight text-navy-900">
            No matching companies found
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
            {query.trim() ? (
              <>
                We couldn&apos;t find any registered or former company matching{' '}
                <span className="font-medium text-navy-900">&ldquo;{query.trim()}&rdquo;</span>.
              </>
            ) : (
              'No companies match the selected filters.'
            )}
          </p>
        </>
      )}

      {!filteredOut && suggestions.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="font-medium text-slate-500">Did you mean:</span>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onApplySuggestion(suggestion)}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 font-medium text-blue-800 transition motion-reduce:transition-none hover:border-blue-300 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
            >
              <Search className="h-3 w-3 text-blue-600" aria-hidden="true" />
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
            className="inline-flex h-9 items-center rounded-lg bg-navy-900 px-4 text-sm font-medium text-white shadow-xs transition motion-reduce:transition-none hover:bg-navy-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
          >
            Clear filters
          </button>
        )}
        {query.trim() && (
          <button
            type="button"
            onClick={onClearSearch}
            className={`inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue ${
              filtersApplied
                ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                : 'bg-navy-900 text-white shadow-xs hover:bg-navy-800'
            }`}
          >
            Clear search
          </button>
        )}
      </div>

      {!filteredOut && (
        <ul className="mx-auto mt-7 max-w-md space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/75 px-4 py-3 text-left text-xs text-slate-600">
          <li className="font-medium text-slate-700">Search tips</li>
          <li>• Try a single brand word (e.g. Manthan, Devgiri, Kaveriya).</li>
          <li>• Use a former name or abbreviations like Pvt Ltd.</li>
          <li>• Enter a full or partial CIN (e.g. U63241UP or 100137).</li>
        </ul>
      )}
    </div>
  );
}
