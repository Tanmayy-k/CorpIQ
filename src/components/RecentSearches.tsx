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
      className="animate-fade-in flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-white/85 px-3.5 py-2.5 text-xs shadow-[0_1px_2px_rgba(11,31,58,0.025)] backdrop-blur-sm"
      role="region"
      aria-label="Recent searches"
    >
      <span className="mr-0.5 inline-flex shrink-0 items-center gap-1.5 font-medium text-slate-500">
        <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        Recent
      </span>

      <span className="hidden h-3.5 w-px bg-slate-200 sm:inline-block" aria-hidden="true" />

      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {searches.map((term) => {
          const isCurrent = activeLower !== '' && term.toLowerCase() === activeLower;
          return (
            <button
              key={term.toLowerCase()}
              type="button"
              onClick={() => onSelect(term)}
              aria-pressed={isCurrent}
              title={`Search for "${term}"`}
              className={`max-w-full truncate rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue sm:max-w-[260px] ${
                isCurrent
                  ? 'border-blue-300 bg-blue-50 text-blue-900 shadow-2xs'
                  : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-blue-300 hover:bg-blue-50/70 hover:text-navy-900'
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
        className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 transition motion-reduce:transition-none hover:bg-slate-100 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
      >
        <Trash2 className="h-3 w-3" aria-hidden="true" />
        <span>Clear</span>
      </button>
    </div>
  );
}
