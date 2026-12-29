import { memo } from 'react';
import {
  buildCinHighlightSegments,
  buildHighlightSegments,
  type HighlightSegment,
} from '../lib/highlight';
import type { MatchedSpan } from '../types/company';

export type HighlightTone = 'name' | 'former' | 'cin';

interface HighlightedTextProps {
  text: string;
  spans: MatchedSpan[];
  tone: Exclude<HighlightTone, 'cin'>;
}

interface HighlightedCinProps {
  cin: string;
  matchedCinTerm: string | null;
}

function getMarkClass(tone: HighlightTone, isFuzzy: boolean): string {
  const base = 'rounded-[3px] px-0.5 py-px box-decoration-clone';

  if (tone === 'former') {
    const color = 'bg-amber-100/90 text-amber-950 font-medium';
    return isFuzzy
      ? `${base} ${color} underline decoration-dotted decoration-amber-600 decoration-[1.5px] underline-offset-[3px]`
      : `${base} ${color}`;
  }

  if (tone === 'cin') {
    return `${base} bg-blue-100/85 text-blue-950`;
  }

  const color = 'bg-blue-100/80 text-navy-950';
  return isFuzzy
    ? `${base} ${color} underline decoration-dotted decoration-blue-600 decoration-[1.5px] underline-offset-[3px]`
    : `${base} ${color}`;
}

function renderSegments(segments: HighlightSegment[], tone: HighlightTone) {
  return segments.map((seg, idx) => {
    if (!seg.highlighted) {
      return <span key={idx}>{seg.text}</span>;
    }

    const isFuzzy = seg.mode === 'fuzzy' && Boolean(seg.queryToken);
    const title = isFuzzy
      ? `Matched from typo "${seg.queryToken}" → "${seg.text}"`
      : undefined;

    return (
      <mark key={idx} className={getMarkClass(tone, isFuzzy)} title={title}>
        {seg.text}
        {isFuzzy && (
          <span className="sr-only"> (matched from typo “{seg.queryToken}”)</span>
        )}
      </mark>
    );
  });
}

/**
 * Semantic inline highlighter using HTML <mark> elements.
 * Uses only search-engine-emitted MatchedSpan metadata and wraps naturally on mobile.
 */
export const HighlightedText = memo(function HighlightedText({
  text,
  spans,
  tone,
}: HighlightedTextProps) {
  if (spans.length === 0) return <>{text}</>;
  const segments = buildHighlightSegments(text, spans);
  return <>{renderSegments(segments, tone)}</>;
});

/**
 * Semantic inline highlighter for CIN / company number matches.
 */
export const HighlightedCin = memo(function HighlightedCin({
  cin,
  matchedCinTerm,
}: HighlightedCinProps) {
  if (!matchedCinTerm) return <>{cin}</>;
  const segments = buildCinHighlightSegments(cin, matchedCinTerm);
  return <>{renderSegments(segments, 'cin')}</>;
});
