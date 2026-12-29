import type { MatchedSpan } from '../types/company';

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
  mode?: 'exact' | 'prefix' | 'fuzzy';
  queryToken?: string;
  distance?: number;
}

const DISPLAY_ABBREVIATION_MAP: Readonly<Record<string, string>> = {
  pvt: 'private',
  ltd: 'limited',
  co: 'company',
  corp: 'corporation',
  intl: 'international',
};

interface Range {
  start: number;
  end: number;
  mode: 'exact' | 'prefix' | 'fuzzy';
  queryToken?: string;
  distance?: number;
}

const MODE_PRIORITY: Record<'exact' | 'prefix' | 'fuzzy', number> = {
  exact: 3,
  fuzzy: 2,
  prefix: 1,
};

/**
 * Pure, regex-free highlighter driven strictly by SearchResult.matchedSpans.
 * Never infers matches independently and never mutates/drops characters
 * (joining all returned segments always equals the original display string).
 */
export function buildHighlightSegments(
  text: string,
  spans: MatchedSpan[]
): HighlightSegment[] {
  if (!text || spans.length === 0) {
    return text ? [{ text, highlighted: false }] : [];
  }

  // Build quick lookup maps strictly from search-engine-emitted spans
  const exactMap = new Map<string, MatchedSpan>();
  const prefixSpans: MatchedSpan[] = [];

  for (const span of spans) {
    const key = span.token.toLowerCase();
    if (!key) continue;

    if (span.mode === 'prefix') {
      prefixSpans.push({ ...span, token: key });
    } else {
      const prev = exactMap.get(key);
      if (!prev || MODE_PRIORITY[span.mode] > MODE_PRIORITY[prev.mode]) {
        exactMap.set(key, { ...span, token: key });
      }
    }
  }

  if (exactMap.size === 0 && prefixSpans.length === 0) {
    return [{ text, highlighted: false }];
  }

  // Scan word boundaries in original display text without regex injection risk
  const ranges: Range[] = [];
  let i = 0;

  while (i < text.length) {
    if (!isAlphaNum(text.charCodeAt(i))) {
      i++;
      continue;
    }

    const start = i;
    while (i < text.length && isAlphaNum(text.charCodeAt(i))) {
      i++;
    }
    const end = i;

    const rawWord = text.slice(start, end).toLowerCase();
    const canonical = DISPLAY_ABBREVIATION_MAP[rawWord] ?? rawWord;

    const exactHit = exactMap.get(canonical);
    if (exactHit) {
      ranges.push({
        start,
        end,
        mode: exactHit.mode,
        queryToken: exactHit.queryToken,
        distance: exactHit.distance,
      });
      continue;
    }

    // Check longest matching prefix span emitted by the engine
    let bestPrefix: MatchedSpan | null = null;
    for (const pSpan of prefixSpans) {
      if (canonical.startsWith(pSpan.token)) {
        if (!bestPrefix || pSpan.token.length > bestPrefix.token.length) {
          bestPrefix = pSpan;
        }
      }
    }

    if (bestPrefix) {
      const matchEnd =
        bestPrefix.token.length < end - start ? start + bestPrefix.token.length : end;
      ranges.push({
        start,
        end: matchEnd,
        mode: 'prefix',
      });
    }
  }

  if (ranges.length === 0) {
    return [{ text, highlighted: false }];
  }

  return sliceSegments(text, ranges);
}

/**
 * Pure, regex-free highlighter for CIN / company number substring matches
 * driven strictly by SearchResult.matchedCinTerm.
 */
export function buildCinHighlightSegments(
  cin: string,
  cinTerm: string | null
): HighlightSegment[] {
  if (!cin || !cinTerm) {
    return cin ? [{ text: cin, highlighted: false }] : [];
  }

  const normalizedTerm = cinTerm.replace(/[\s\-_]/g, '').toUpperCase();
  if (!normalizedTerm) {
    return [{ text: cin, highlighted: false }];
  }

  const upperCin = cin.toUpperCase();
  const idx = upperCin.indexOf(normalizedTerm);
  if (idx === -1) {
    return [{ text: cin, highlighted: false }];
  }

  return sliceSegments(cin, [
    { start: idx, end: idx + normalizedTerm.length, mode: 'exact' },
  ]);
}

function sliceSegments(text: string, ranges: Range[]): HighlightSegment[] {
  const sorted = [...ranges].sort((a, b) => a.start - b.start || b.end - a.end);

  // Merge any overlapping intervals cleanly without duplicating characters
  const merged: Range[] = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) {
      if (r.end > last.end) {
        last.end = r.end;
      }
      if (MODE_PRIORITY[r.mode] > MODE_PRIORITY[last.mode]) {
        last.mode = r.mode;
        last.queryToken = r.queryToken;
        last.distance = r.distance;
      }
    } else {
      merged.push({ ...r });
    }
  }

  const segments: HighlightSegment[] = [];
  let cursor = 0;

  for (const r of merged) {
    if (r.start > cursor) {
      segments.push({ text: text.slice(cursor, r.start), highlighted: false });
    }
    segments.push({
      text: text.slice(r.start, r.end),
      highlighted: true,
      mode: r.mode,
      queryToken: r.queryToken,
      distance: r.distance,
    });
    cursor = r.end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlighted: false });
  }

  return segments;
}

function isAlphaNum(code: number): boolean {
  return (
    (code >= 48 && code <= 57) || // 0-9
    (code >= 65 && code <= 90) || // A-Z
    (code >= 97 && code <= 122) // a-z
  );
}
