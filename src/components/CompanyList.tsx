import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { SearchResult } from '../types/company';
import { CompanyCard } from './CompanyCard';

interface CompanyListProps {
  results: SearchResult[];
  resetKey: string;
}

const PAGE_SIZE = 25;

export function CompanyList({ results, resetKey }: CompanyListProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [resetKey]);

  const visible = results.slice(0, visibleCount);
  const remaining = results.length - visible.length;
  const progressPct = Math.min(100, Math.round((visible.length / results.length) * 100));

  return (
    <div className="space-y-4">
      <div className="space-y-3" role="list" aria-label="Company search results">
        {visible.map((result) => (
          <div key={result.company.companyNumber} role="listitem">
            <CompanyCard result={result} />
          </div>
        ))}
      </div>

      {remaining > 0 && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-5 shadow-[0_1px_2px_rgba(11,31,58,0.025)]">
          <div className="flex w-full max-w-xs flex-col items-center gap-1.5">
            <p className="text-xs font-medium text-slate-600 tabular-nums">
              Showing{' '}
              <span className="font-semibold text-navy-900">
                {visible.length.toLocaleString('en-IN')}
              </span>{' '}
              of{' '}
              <span className="font-semibold text-navy-900">
                {results.length.toLocaleString('en-IN')}
              </span>{' '}
              results
            </p>
            <div
              className="h-1 w-full overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuenow={visible.length}
              aria-valuemin={0}
              aria-valuemax={results.length}
              aria-label="Results shown"
            >
              <div
                className="h-full rounded-full bg-brand-blue/75 transition-[width] duration-300 motion-reduce:transition-none"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-navy-900 shadow-[0_1px_2px_rgba(11,31,58,0.04)] transition motion-reduce:transition-none hover:border-navy-800 hover:bg-navy-900 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
          >
            <span>Show {Math.min(PAGE_SIZE, remaining)} more</span>
            <ChevronDown className="h-4 w-4 opacity-70" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
