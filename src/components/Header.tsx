import { Database, MapPin } from 'lucide-react';
import type { DatasetMeta } from '../types/company';

interface HeaderProps {
  meta: DatasetMeta | null;
}

export function Header({ meta }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md supports-[backdrop-filter]:bg-white/75">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <a
          href="/"
          className="group flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
          aria-label="CorpIQ home"
        >
          {/* Bespoke minimal geometric monogram */}
          <div
            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-b from-navy-800 to-navy-950 text-white shadow-[0_1px_2px_rgba(11,31,58,0.28),inset_0_1px_0_rgba(255,255,255,0.16)]"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-[19px] w-[19px]"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M6.5 7.5H15.5M6.5 11.75H12.5M6.5 16H9.5"
                stroke="#FFFFFF"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <circle
                cx="16"
                cy="15.25"
                r="2.9"
                stroke="#60A5FA"
                strokeWidth="2"
              />
            </svg>
          </div>

          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-2.5">
              <span className="text-[17px] font-semibold tracking-[-0.025em] text-navy-900">
                Corp<span className="text-brand-blue">IQ</span>
              </span>
              <span
                className="hidden h-3.5 w-px bg-slate-200 sm:inline-block"
                aria-hidden="true"
              />
              <span className="hidden truncate text-[12.5px] font-normal text-slate-500 sm:inline">
                Corporate intelligence. Simplified.
              </span>
            </div>
            <p className="truncate text-[10.5px] font-normal text-slate-500 sm:hidden">
              Corporate intelligence. Simplified.
            </p>
          </div>
        </a>

        {meta && (
          <div
            className="flex shrink-0 items-center divide-x divide-slate-200 rounded-full border border-slate-200/90 bg-slate-50/90 text-[11px] font-medium text-slate-700 shadow-[0_1px_2px_rgba(11,31,58,0.03)] sm:text-xs"
            aria-label={`Dataset contains ${meta.totalRecords} entities across ${meta.states.length} states`}
          >
            <div className="flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5">
              <span
                className="h-1.5 w-1.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20"
                aria-hidden="true"
              />
              <Database className="hidden h-3.5 w-3.5 text-slate-400 sm:block" aria-hidden="true" />
              <span className="tabular-nums text-navy-900 font-semibold">
                {meta.totalRecords.toLocaleString('en-IN')}
              </span>
              <span className="text-slate-500">entities</span>
            </div>
            <div className="hidden items-center gap-1.5 px-3 py-1.5 sm:flex">
              <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span className="tabular-nums text-navy-900 font-semibold">
                {meta.states.length}
              </span>
              <span className="text-slate-500">states</span>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
