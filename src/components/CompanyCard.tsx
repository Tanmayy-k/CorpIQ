import { memo, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  GitCompareArrows,
  History,
  Info,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  formatIncorporationDate,
  formatIndianCurrency,
  formatIndianCurrencyFull,
} from '../lib/format';
import type { MatchReason, SearchResult } from '../types/company';
import { HighlightedCin, HighlightedText } from './HighlightedText';

interface CompanyCardProps {
  result: SearchResult;
}

const STATUS_STYLES: Record<string, { badge: string; dot: string; ring: string }> = {
  Active: {
    badge: 'border-emerald-200/90 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-500',
    ring: 'ring-emerald-500/20',
  },
  Amalgamated: {
    badge: 'border-blue-200/90 bg-blue-50 text-blue-800',
    dot: 'bg-blue-500',
    ring: 'ring-blue-500/20',
  },
  'Under Liquidation': {
    badge: 'border-amber-200/90 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
    ring: 'ring-amber-500/20',
  },
  'Strike Off': {
    badge: 'border-rose-200/90 bg-rose-50 text-rose-800',
    dot: 'bg-rose-500',
    ring: 'ring-rose-500/20',
  },
};

const DEFAULT_STATUS_STYLE = {
  badge: 'border-slate-200 bg-slate-100 text-slate-700',
  dot: 'bg-slate-400',
  ring: 'ring-slate-400/20',
};

function getReasonStyle(reason: MatchReason): {
  classes: string;
  Icon: typeof Target;
} {
  switch (reason) {
    case 'exact_cin':
    case 'exact_name':
      return {
        classes: 'border-emerald-200/80 bg-emerald-50/70 text-emerald-800',
        Icon: Target,
      };
    case 'exact_former_name':
    case 'prefix_former_name':
    case 'all_words_former_name':
    case 'fuzzy_former_name':
      return {
        classes: 'border-amber-200/80 bg-amber-50/80 text-amber-900',
        Icon: History,
      };
    case 'partial_cin':
    case 'prefix_name':
    case 'all_words_name':
      return {
        classes: 'border-blue-200/80 bg-blue-50/70 text-blue-800',
        Icon: Info,
      };
    case 'fuzzy_name':
      return {
        classes: 'border-slate-200/90 bg-slate-100/80 text-slate-700',
        Icon: Sparkles,
      };
    default:
      return {
        classes: 'border-slate-200 bg-slate-50 text-slate-600',
        Icon: Info,
      };
  }
}

export const CompanyCard = memo(function CompanyCard({ result }: CompanyCardProps) {
  const {
    company,
    tier,
    matchReason,
    reasonLabel,
    matchedField,
    matchedSpans,
    matchedCinTerm,
  } = result;
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopyCin() {
    try {
      await navigator.clipboard.writeText(company.companyNumber);
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable (e.g. non-secure context) — ignore silently
    }
  }

  const statusStyle = STATUS_STYLES[company.status] ?? DEFAULT_STATUS_STYLE;
  const isNameMatch = matchedField === 'name';
  const isFormerMatch = matchedField === 'old_name';
  const isCinMatch = matchedField === 'company_number';
  const showMatchReason = tier > 0;
  const reasonVisual = showMatchReason ? getReasonStyle(matchReason) : null;

  const hasExactDuplicate = company.exactNameCount > 1;
  const hasNormalizedOnlyDuplicate =
    !hasExactDuplicate && company.normalizedNameCount > 1;

  return (
    <article className="group shadow-card hover:shadow-card-hover rounded-xl border border-slate-200/90 border-l-[3px] border-l-transparent bg-white p-4 transition-[border-color,box-shadow] duration-150 motion-reduce:transition-none hover:border-slate-300 hover:border-l-brand-blue sm:p-5">
      {/* Header row: Name + Status */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0 space-y-1.5">
          <h2 className="break-words text-[15.5px] font-semibold leading-snug tracking-[-0.015em] text-navy-900 transition-colors duration-150 motion-reduce:transition-none group-hover:text-navy-950 sm:text-[16.5px]">
            {isNameMatch ? (
              <HighlightedText text={company.name} spans={matchedSpans} tone="name" />
            ) : (
              company.name
            )}
          </h2>

          {/* Former name row */}
          {company.oldName && (
            <p
              className={`flex flex-nowrap items-start gap-1.5 break-words text-[12.5px] leading-snug ${
                isFormerMatch ? 'font-medium text-amber-900' : 'text-slate-500'
              }`}
            >
              <History
                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                  isFormerMatch ? 'text-amber-600' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="min-w-0">
                Formerly:{' '}
                <span className={isFormerMatch ? 'text-amber-950' : 'text-slate-700'}>
                  {isFormerMatch ? (
                    <HighlightedText
                      text={company.oldName}
                      spans={matchedSpans}
                      tone="former"
                    />
                  ) : (
                    company.oldName
                  )}
                </span>
              </span>
            </p>
          )}
        </div>

        <span
          className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${statusStyle.badge}`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ring-2 ${statusStyle.dot} ${statusStyle.ring}`}
            aria-hidden="true"
          />
          {company.status}
        </span>
      </div>

      {/* Indicators row: Match explanation & duplicate-entity badges */}
      {(showMatchReason || hasExactDuplicate || hasNormalizedOnlyDuplicate) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {showMatchReason && reasonVisual && (
            <span
              className={`inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-snug ${reasonVisual.classes}`}
            >
              <reasonVisual.Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words">{reasonLabel}</span>
            </span>
          )}

          {hasExactDuplicate && (
            <span
              className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md border border-slate-200/90 bg-slate-50 px-2 py-0.5 text-[11px] font-medium leading-snug text-slate-700"
              title={`${company.exactNameCount} separate registered entities share this exact name${
                company.sameStateExactNameCount > 1
                  ? `, including ${company.sameStateExactNameCount} in ${company.state}`
                  : ''
              }. Verify using CIN.`}
            >
              <GitCompareArrows
                className="h-3 w-3 shrink-0 text-slate-500"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words">
                Duplicate name · {company.exactNameCount} entities
                {company.sameStateExactNameCount > 1 && (
                  <span className="text-slate-500">
                    {' '}
                    ({company.sameStateExactNameCount} in {company.state})
                  </span>
                )}
              </span>
            </span>
          )}

          {hasNormalizedOnlyDuplicate && (
            <span
              className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md border border-slate-200/90 bg-slate-50 px-2 py-0.5 text-[11px] font-medium leading-snug text-slate-600"
              title={`${company.normalizedNameCount} entities match after punctuation/bracket normalization (e.g. "(India)" vs "India").`}
            >
              <GitCompareArrows
                className="h-3 w-3 shrink-0 text-slate-400"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words">
                Similar name · {company.normalizedNameCount} entities
              </span>
            </span>
          )}
        </div>
      )}

      {/* Structured metadata band */}
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-slate-100 bg-slate-50/75 px-3.5 py-3 sm:grid-cols-3 lg:grid-cols-[1.65fr_0.95fr_0.95fr_1fr_0.85fr]">
        <div className="col-span-2 min-w-0 sm:col-span-2 lg:col-span-1">
          <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            CIN / Company No.
          </dt>
          <dd className="mt-0.5 flex items-center gap-1.5">
            <span
              className={`truncate font-mono text-[12.5px] font-medium tracking-tight tabular-nums ${
                isCinMatch ? 'text-blue-950' : 'text-slate-800'
              }`}
            >
              {isCinMatch ? (
                <HighlightedCin
                  cin={company.companyNumber}
                  matchedCinTerm={matchedCinTerm}
                />
              ) : (
                company.companyNumber
              )}
            </span>
            <button
              type="button"
              onClick={handleCopyCin}
              aria-label={
                copied ? `Copied CIN ${company.companyNumber}` : `Copy CIN ${company.companyNumber}`
              }
              title={copied ? 'Copied!' : 'Copy CIN'}
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue sm:h-7 sm:w-7 ${
                copied
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:border-slate-200 hover:bg-white hover:text-navy-900'
              }`}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
            <span className="sr-only" aria-live="polite">
              {copied ? `CIN ${company.companyNumber} copied to clipboard` : ''}
            </span>
          </dd>
        </div>

        <div>
          <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            State
          </dt>
          <dd className="mt-0.5 text-[13px] font-medium text-slate-800">{company.state}</dd>
        </div>

        <div>
          <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Incorporated
          </dt>
          <dd
            className="mt-0.5 text-[13px] font-medium text-slate-800 tabular-nums"
            title={company.incorporated ?? undefined}
          >
            {formatIncorporationDate(company.incorporated)}
          </dd>
        </div>

        <div>
          <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Company Type
          </dt>
          <dd className="mt-0.5 text-[13px] font-medium text-slate-800">
            {company.companyType ?? 'Not available'}
          </dd>
        </div>

        <div>
          <dt className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Paid-up Capital
          </dt>
          <dd
            className="mt-0.5 text-[13px] font-semibold text-navy-900 tabular-nums"
            title={formatIndianCurrencyFull(company.paidUpCapitalInr)}
          >
            {formatIndianCurrency(company.paidUpCapitalInr)}
          </dd>
        </div>
      </dl>
    </article>
  );
});
