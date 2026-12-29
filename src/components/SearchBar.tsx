import { useEffect, useRef, useState } from 'react';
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
  const [isFocused, setIsFocused] = useState(false);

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
    <div className="space-y-2.5">
      <div
        className={`relative rounded-2xl bg-white transition-shadow duration-150 motion-reduce:transition-none ${
          isFocused ? 'shadow-search-focus' : 'shadow-search-idle hover:shadow-[0_1px_2px_rgba(11,31,58,0.05),0_10px_28px_-10px_rgba(11,31,58,0.14),0_0_0_1px_rgba(15,23,42,0.13)]'
        } ${disabled ? 'bg-slate-50 opacity-80' : ''}`}
      >
        <label htmlFor="corpiq-search" className="sr-only">
          Search Indian companies by name, former name, or CIN
        </label>

        <Search
          className={`pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 transition-colors duration-150 motion-reduce:transition-none sm:left-5 ${
            isFocused ? 'text-brand-blue' : 'text-slate-400'
          }`}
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
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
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
          className={`h-14 w-full rounded-2xl bg-transparent pl-12 text-[15px] font-normal text-navy-950 placeholder:text-slate-500 focus:outline-none disabled:cursor-not-allowed sm:h-[60px] sm:pl-14 sm:text-[16px] [&::-webkit-search-cancel-button]:hidden ${
            value ? 'pr-14' : 'pr-14 sm:pr-24'
          }`}
        />

        <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5 sm:right-3.5">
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
              title="Clear search (Esc)"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 transition motion-reduce:transition-none hover:border-slate-300 hover:bg-slate-100 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <div
              aria-hidden="true"
              className="hidden select-none items-center gap-1 rounded-lg border border-slate-200 bg-slate-50/90 px-2 py-1 text-[11px] font-medium text-slate-500 sm:inline-flex"
            >
              <span>Press</span>
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 shadow-2xs">
                /
              </kbd>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>Supports current &amp; former names</span>
          <span className="text-slate-300" aria-hidden="true">•</span>
          <span>Exact or partial CIN</span>
          <span className="text-slate-300" aria-hidden="true">•</span>
          <span>
            <span className="font-medium text-slate-700">Pvt Ltd</span> abbreviations &amp; typos
          </span>
        </p>
        {wasTruncated && (
          <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Query trimmed to {MAX_QUERY_LENGTH} characters.</span>
          </p>
        )}
      </div>
    </div>
  );
}
