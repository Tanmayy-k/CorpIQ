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
        <div className="flex flex-col items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-navy-900 shadow-2xs transition hover:border-navy-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <span>
              Show {Math.min(PAGE_SIZE, remaining)} more
            </span>
            <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
          </button>
          <p className="text-xs text-slate-500 tabular-nums">
            Showing {visible.length.toLocaleString('en-IN')} of{' '}
            {results.length.toLocaleString('en-IN')} results
          </p>
        </div>
      )}
    </div>
  );
}
