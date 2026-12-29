import { Clock, Trash2 } from 'lucide-react';

interface RecentSearchesProps {
  searches: string[];
  activeQuery: string;
  onSelect: (query: string) => void;
  onClear: () => void;
}

export function RecentSearches({
  searches,
  activeQuery,
  onSelect,
  onClear,
}: RecentSearchesProps) {
  if (searches.length === 0) return null;

  const activeLower = activeQuery.trim().toLowerCase();

  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs"
      role="region"
      aria-label="Recent searches"
    >
      <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 mr-0.5">
        <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        Recent:
      </span>

      <div className="flex flex-1 flex-wrap items-center gap-1.5 min-w-0">
        {searches.map((term) => {
          const isCurrent = activeLower !== '' && term.toLowerCase() === activeLower;
          return (
            <button
              key={term.toLowerCase()}
              type="button"
              onClick={() => onSelect(term)}
              aria-pressed={isCurrent}
              title={`Search for "${term}"`}
              className={`max-w-[240px] truncate rounded-full border px-2.5 py-1 font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isCurrent
                  ? 'border-blue-300 bg-blue-50 text-blue-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-900'
              }`}
            >
              {term}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onClear}
        aria-label="Clear recent searches"
        className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        <Trash2 className="h-3 w-3" aria-hidden="true" />
        <span>Clear</span>
      </button>
    </div>
  );
}
