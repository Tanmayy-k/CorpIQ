import { ArrowDownAZ, FilterX, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { FilterSelect } from './FilterSelect';

interface FilterBarProps {
  states: string[];
  statuses: string[];
  selectedState: string;
  selectedStatus: string;
  onStateChange: (state: string) => void;
  onStatusChange: (status: string) => void;
  onClearFilters: () => void;
  resultCount: number;
  totalBeforeFilters: number;
  hasQuery: boolean;
  disabled?: boolean;
}

export function FilterBar({
  states,
  statuses,
  selectedState,
  selectedStatus,
  onStateChange,
  onStatusChange,
  onClearFilters,
  resultCount,
  totalBeforeFilters,
  hasQuery,
  disabled = false,
}: FilterBarProps) {
  const hasFilters = Boolean(selectedState || selectedStatus);

  return (
    <div className="space-y-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-[0_1px_2px_rgba(11,31,58,0.025)] sm:px-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="inline-flex items-baseline gap-1.5">
            {hasQuery ? (
              hasFilters ? (
                <>
                  <span className="font-semibold text-navy-900 tabular-nums">
                    {resultCount.toLocaleString('en-IN')}
                  </span>
                  <span>
                    of{' '}
                    <span className="font-medium text-slate-800 tabular-nums">
                      {totalBeforeFilters.toLocaleString('en-IN')}
                    </span>{' '}
                    matching {totalBeforeFilters === 1 ? 'entity' : 'entities'}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-semibold text-navy-900 tabular-nums">
                    {resultCount.toLocaleString('en-IN')}
                  </span>
                  <span>matching {resultCount === 1 ? 'entity' : 'entities'}</span>
                </>
              )
            ) : hasFilters ? (
              <>
                <span className="font-semibold text-navy-900 tabular-nums">
                  {resultCount.toLocaleString('en-IN')}
                </span>
                <span>
                  of{' '}
                  <span className="font-medium text-slate-800 tabular-nums">
                    {totalBeforeFilters.toLocaleString('en-IN')}
                  </span>{' '}
                  registered companies
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold text-navy-900 tabular-nums">
                  {resultCount.toLocaleString('en-IN')}
                </span>
                <span>registered companies</span>
              </>
            )}
          </span>

          <span className="hidden items-center gap-1 rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-500 md:inline-flex">
            {hasQuery ? (
              <>
                <Sparkles className="h-3 w-3 text-brand-blue" aria-hidden="true" />
                <span>Best match first</span>
              </>
            ) : (
              <>
                <ArrowDownAZ className="h-3 w-3 text-slate-400" aria-hidden="true" />
                <span>Alphabetical</span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-0.5 hidden items-center gap-1.5 text-xs font-medium text-slate-500 sm:inline-flex">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Filter</span>
          </div>

          <FilterSelect
            label="Filter by state"
            placeholder="All states"
            value={selectedState}
            options={states}
            onChange={onStateChange}
            disabled={disabled}
            minWidthClass="min-w-[144px]"
          />

          <FilterSelect
            label="Filter by company status"
            placeholder="All statuses"
            value={selectedStatus}
            options={statuses}
            onChange={onStatusChange}
            disabled={disabled}
            minWidthClass="min-w-[152px]"
          />

          {hasFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 transition motion-reduce:transition-none hover:border-slate-300 hover:bg-slate-100 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
            >
              <FilterX className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {hasFilters && (
        <div
          className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5"
          role="region"
          aria-label="Active filters"
        >
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Active:
          </span>
          {selectedState && (
            <button
              type="button"
              onClick={() => onStateChange('')}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50/90 px-2.5 py-0.5 text-xs font-medium text-blue-900 transition motion-reduce:transition-none hover:border-blue-300 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
              aria-label={`Remove state filter: ${selectedState}`}
            >
              <span>State: {selectedState}</span>
              <X className="h-3 w-3 text-blue-600" aria-hidden="true" />
            </button>
          )}
          {selectedStatus && (
            <button
              type="button"
              onClick={() => onStatusChange('')}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50/90 px-2.5 py-0.5 text-xs font-medium text-blue-900 transition motion-reduce:transition-none hover:border-blue-300 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
              aria-label={`Remove status filter: ${selectedStatus}`}
            >
              <span>Status: {selectedStatus}</span>
              <X className="h-3 w-3 text-blue-600" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
