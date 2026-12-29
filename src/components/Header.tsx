import { Building2, Database } from 'lucide-react';
import type { DatasetMeta } from '../types/company';

interface HeaderProps {
  meta: DatasetMeta | null;
}

export function Header({ meta }: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white shadow-xs"
            aria-hidden="true"
          >
            <Building2 className="h-[18px] w-[18px]" strokeWidth={2} />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="flex items-baseline gap-2">
              <span className="text-[17px] font-semibold tracking-tight text-navy-900">
                CorpIQ
              </span>
              <span className="hidden text-xs font-medium text-slate-400 sm:inline">
                |
              </span>
              <span className="hidden truncate text-xs text-slate-500 sm:inline">
                Corporate intelligence. Simplified.
              </span>
            </div>
            <p className="truncate text-[10.5px] text-slate-500 sm:hidden">
              Corporate intelligence. Simplified.
            </p>
          </div>
        </div>

        {meta && (
          <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xs">
            <Database className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span className="tabular-nums">
              {meta.totalRecords.toLocaleString('en-IN')} entities
            </span>
            <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
              •
            </span>
            <span className="hidden tabular-nums text-slate-500 sm:inline">
              {meta.states.length} states
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
