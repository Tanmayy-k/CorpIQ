/**
 * Maximum query length processed by the search engine.
 * Longer inputs are truncated gracefully to keep search instantaneous.
 */
export const MAX_QUERY_LENGTH = 200;

/**
 * Maximum unique normalized tokens evaluated per query.
 */
export const MAX_QUERY_TOKENS = 16;

const ABBREVIATION_MAP: Readonly<Record<string, string>> = {
  pvt: 'private',
  ltd: 'limited',
  co: 'company',
  corp: 'corporation',
  intl: 'international',
};

/**
 * Basic punctuation-preserving cleanup for raw exact tie-breaking
 * (lowercases, trims, collapses internal whitespace).
 */
export function cleanRaw(input: string): string {
  return input.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Normalizes a company name or query string for matching:
 * - Case-insensitive
 * - Expands common legal abbreviations (Pvt Ltd, Pvt, Ltd, Co, Corp, Intl)
 * - Strips brackets and punctuation without concatenating adjacent words
 * - Collapses extra whitespace
 */
export function normalizeName(input: string): string {
  if (!input) return '';

  const cleaned = input
    .toLowerCase()
    .replace(/\bpvt\.?\s*ltd\.?\b/g, 'private limited')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .map((token) => ABBREVIATION_MAP[token] ?? token)
    .join(' ');
}

/**
 * Normalizes a CIN / company number or query for registration-number matching:
 * removes whitespace and hyphens and uppercases.
 */
export function normalizeCin(input: string): string {
  if (!input) return '';
  return input.replace(/[\s\-_]/g, '').toUpperCase();
}

/**
 * Tokenizes a normalized string into non-empty tokens.
 */
export function tokenize(normalized: string): string[] {
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean);
}

/**
 * Prepares a user query with length and token guardrails.
 */
export function prepareQuery(rawQuery: string): {
  trimmed: string;
  wasTruncated: boolean;
  cleanLower: string;
  normalized: string;
  tokens: string[];
  cinCandidate: string;
  hasWhitespace: boolean;
} {
  const trimmedFull = (rawQuery ?? '').trim();
  const wasTruncated = trimmedFull.length > MAX_QUERY_LENGTH;
  const trimmed = wasTruncated ? trimmedFull.slice(0, MAX_QUERY_LENGTH).trim() : trimmedFull;
  const cleanLower = cleanRaw(trimmed);
  const normalized = normalizeName(trimmed);
  const allTokens = tokenize(normalized);

  // Deduplicate tokens while preserving order, capped at MAX_QUERY_TOKENS
  const uniqueTokens: string[] = [];
  const seen = new Set<string>();
  for (const token of allTokens) {
    if (!seen.has(token)) {
      seen.add(token);
      uniqueTokens.push(token);
      if (uniqueTokens.length >= MAX_QUERY_TOKENS) break;
    }
  }

  // Allow spaces/hyphens inside pasted CIN queries when input contains only CIN-safe chars
  const hasWhitespace = /\s/.test(trimmed);
  const cinSafe = /^[A-Za-z0-9\s\-_]+$/.test(trimmed);
  const compactCin = cinSafe ? normalizeCin(trimmed) : '';
  const cinCandidate = !hasWhitespace
    ? compactCin
    : /\d/.test(compactCin)
      ? compactCin
      : '';

  return {
    trimmed,
    wasTruncated,
    cleanLower,
    normalized,
    tokens: uniqueTokens,
    cinCandidate,
    hasWhitespace,
  };
}
