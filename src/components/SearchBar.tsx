import { useEffect, useRef } from 'react';
import { AlertCircle, Search, X } from 'lucide-react';
import { MAX_QUERY_LENGTH } from '../lib/normalize';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onCommit?: (value: string) => void;
  onClear?: () => void;
  wasTruncated: boolean;
  disabled?: boolean;
}

export function SearchBar({
  value,
  onChange,
  onCommit,
  onClear,
  wasTruncated,
  disabled = false,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const justFocusedBySlashRef = useRef(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const target = event.target as HTMLElement | null;
        const isEditable =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable);

        if (!isEditable) {
          event.preventDefault();
          justFocusedBySlashRef.current = true;
          inputRef.current?.focus();
          // Clear guard on next turn in case no synthetic char/input event fires
          window.setTimeout(() => {
            justFocusedBySlashRef.current = false;
          }, 50);
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (value) {
        if (onClear) {
          onClear();
        } else {
          onChange('');
        }
      } else {
        inputRef.current?.blur();
      }
    } else if (event.key === 'Enter' && onCommit) {
      event.preventDefault();
      onCommit(value);
    }
  }

  return (
    <div className="space-y-2">
      <div className="relative">
        <label htmlFor="corpiq-search" className="sr-only">
          Search Indian companies by name, former name, or CIN
        </label>
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id="corpiq-search"
          type="search"
          value={value}
          disabled={disabled}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            const next = e.target.value;
            if (
              justFocusedBySlashRef.current &&
              (next === '/' || (value !== '' && next.length === value.length + 1 && next.includes('/')))
            ) {
              justFocusedBySlashRef.current = false;
              return;
            }
            onChange(next);
          }}
          onKeyDown={handleInputKeyDown}
          placeholder="Search company name, former name, or CIN (e.g. U63241UP2023PTC100000)"
          className={`h-13 w-full rounded-xl border border-slate-300 bg-white pl-12 text-[15px] text-slate-900 placeholder:text-slate-500 shadow-[0_1px_2px_rgba(11,31,58,0.04)] transition motion-reduce:transition-none focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/10 disabled:cursor-not-allowed disabled:bg-slate-100 [&::-webkit-search-cancel-button]:hidden ${
            value ? 'pr-12' : 'pr-14'
          }`}
        />

        <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
          {value ? (
            <button
              type="button"
              onClick={() => {
                if (onClear) {
                  onClear();
                } else {
                  onChange('');
                }
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="hidden select-none rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-500 sm:inline-block"
            >
              /
            </kbd>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-xs text-slate-500">
        <p>
          Matches current &amp; former names, CIN or partial number,{' '}
          <span className="text-slate-600 font-medium">Pvt Ltd</span> abbreviations, and typos.
        </p>
        {wasTruncated && (
          <p className="inline-flex items-center gap-1 text-amber-700">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Query trimmed to {MAX_QUERY_LENGTH} characters for matching.</span>
          </p>
        )}
      </div>
    </div>
  );
}
