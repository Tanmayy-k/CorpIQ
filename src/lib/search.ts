import type {
  CompanyRecord,
  MatchReason,
  MatchTier,
  MatchedField,
  MatchedSpan,
  SearchFilters,
  SearchResponse,
  SearchResult,
  TypoCorrection,
} from '../types/company';
import { damerauLevenshtein, findBestTokenMatch, maxAllowedEditDistance } from './fuzzy';
import { cleanRaw, normalizeCin, normalizeName, prepareQuery, tokenize } from './normalize';

interface IndexedCompany {
  record: CompanyRecord;
  cinNorm: string;
  nameCleanLower: string;
  nameNorm: string;
  nameTokens: string[];
  oldNameCleanLower: string | null;
  oldNameNorm: string | null;
  oldNameTokens: string[];
}

export interface SearchEngine {
  search: (query: string, filters?: SearchFilters) => SearchResponse;
  getSuggestions: (query: string, limit?: number) => string[];
  getStates: () => string[];
  getStatuses: () => string[];
  size: number;
}

const LEGAL_SUFFIX_WORDS = new Set(['private', 'limited']);
const CIN_TYPE_CODES = new Set(['PTC', 'PLC']);

/**
 * Builds an in-memory search index over all company records.
 * Never mutates or merges duplicate records.
 */
export function createSearchEngine(companies: CompanyRecord[]): SearchEngine {
  const indexed: IndexedCompany[] = companies.map((record) => {
    const nameNorm = normalizeName(record.name);
    const oldNameNorm = record.oldName ? normalizeName(record.oldName) : null;

    return {
      record,
      cinNorm: normalizeCin(record.companyNumber),
      nameCleanLower: cleanRaw(record.name),
      nameNorm,
      nameTokens: tokenize(nameNorm),
      oldNameCleanLower: record.oldName ? cleanRaw(record.oldName) : null,
      oldNameNorm,
      oldNameTokens: oldNameNorm ? tokenize(oldNameNorm) : [],
    };
  });

  // Build vocabulary for "did you mean" suggestions
  const vocabFreq = new Map<string, number>();
  const statesSet = new Set<string>();
  const statusesSet = new Set<string>();
  const displayTokenMap = new Map<string, string>();

  for (const item of indexed) {
    if (item.record.state) statesSet.add(item.record.state);
    if (item.record.status) statusesSet.add(item.record.status);

    for (const token of item.nameTokens) {
      vocabFreq.set(token, (vocabFreq.get(token) ?? 0) + 1);
    }
    for (const token of item.oldNameTokens) {
      vocabFreq.set(token, (vocabFreq.get(token) ?? 0) + 1);
    }

    // Track readable display casing for vocabulary tokens
    for (const rawWord of item.record.name.replace(/[()]/g, ' ').split(/\s+/)) {
      const lower = rawWord.toLowerCase();
      if (lower && !displayTokenMap.has(lower)) {
        displayTokenMap.set(lower, rawWord);
      }
    }
  }

  const vocabTokens = [...vocabFreq.keys()].sort((a, b) => a.localeCompare(b, 'en'));
  const states = [...statesSet].sort((a, b) => a.localeCompare(b, 'en'));
  const statuses = [...statusesSet].sort((a, b) => a.localeCompare(b, 'en'));

  function getSuggestions(rawQuery: string, limit = 5): string[] {
    const prepared = prepareQuery(rawQuery);
    if (!prepared.normalized) return [];

    // Try correcting each unrecognized query token against the dataset vocabulary
    const correctedTokens: string[] = [];
    let anyChanged = false;
    let hadUnknown = false;

    for (const token of prepared.tokens) {
      if (vocabFreq.has(token)) {
        correctedTokens.push(displayTokenMap.get(token) ?? token);
        continue;
      }
      hadUnknown = true;

      let bestToken: string | null = null;
      let bestDist = Infinity;
      let bestFreq = -1;

      for (const candidate of vocabTokens) {
        if (LEGAL_SUFFIX_WORDS.has(candidate)) continue;
        // Slightly looser cap for suggestions (up to 3 for long words)
        const minLen = Math.min(token.length, candidate.length);
        const maxDist = minLen <= 2 ? 0 : minLen <= 5 ? 1 : minLen <= 7 ? 2 : 3;
        if (maxDist === 0) continue;

        const dist = damerauLevenshtein(token, candidate, maxDist);
        if (dist <= maxDist) {
          const freq = vocabFreq.get(candidate) ?? 0;
          if (dist < bestDist || (dist === bestDist && freq > bestFreq)) {
            bestDist = dist;
            bestToken = candidate;
            bestFreq = freq;
          }
        }
      }

      if (bestToken) {
        correctedTokens.push(displayTokenMap.get(bestToken) ?? bestToken);
        anyChanged = true;
      } else {
        correctedTokens.push(token);
      }
    }

    const suggestions: string[] = [];
    const seen = new Set<string>();

    const addSuggestion = (s: string) => {
      const key = s.toLowerCase();
      if (!seen.has(key) && key !== prepared.cleanLower) {
        seen.add(key);
        suggestions.push(s);
      }
    };

    if (anyChanged) {
      addSuggestion(correctedTokens.join(' '));
    }

    // If a single unknown token didn't match closely, suggest top brand/sector matches
    if (suggestions.length < limit && hadUnknown && prepared.tokens.length === 1) {
      const token = prepared.tokens[0];
      const ranked = vocabTokens
        .filter((v) => !LEGAL_SUFFIX_WORDS.has(v))
        .map((v) => ({
          word: displayTokenMap.get(v) ?? v,
          dist: damerauLevenshtein(token, v, 4),
          starts: v.startsWith(token.slice(0, 2)),
          freq: vocabFreq.get(v) ?? 0,
        }))
        .filter((x) => x.dist <= 3)
        .sort((a, b) => a.dist - b.dist || Number(b.starts) - Number(a.starts) || b.freq - a.freq);

      for (const item of ranked) {
        if (suggestions.length >= limit) break;
        addSuggestion(item.word);
      }
    }

    // If all tokens exist in vocab but didn't match together, suggest individual non-suffix tokens
    if (suggestions.length < limit && !hadUnknown && prepared.tokens.length > 1) {
      for (const token of prepared.tokens) {
        if (LEGAL_SUFFIX_WORDS.has(token)) continue;
        if (suggestions.length >= limit) break;
        addSuggestion(displayTokenMap.get(token) ?? token);
      }
    }

    return suggestions.slice(0, limit);
  }

  function applyFilters(items: SearchResult[], filters?: SearchFilters): SearchResult[] {
    const stateFilter = filters?.states?.length
      ? new Set(filters.states.map((s) => s.toLowerCase()))
      : null;
    const statusFilter = filters?.statuses?.length
      ? new Set(filters.statuses.map((s) => s.toLowerCase()))
      : null;

    if (!stateFilter && !statusFilter) return items;

    return items.filter((item) => {
      if (stateFilter && !stateFilter.has(item.company.state.toLowerCase())) {
        return false;
      }
      if (statusFilter && !statusFilter.has(item.company.status.toLowerCase())) {
        return false;
      }
      return true;
    });
  }

  function search(rawQuery: string, filters?: SearchFilters): SearchResponse {
    const prepared = prepareQuery(rawQuery);
    const filtersApplied = Boolean(
      (filters?.states && filters.states.length > 0) ||
        (filters?.statuses && filters.statuses.length > 0)
    );

    // Empty or punctuation-only query
    if (!prepared.trimmed) {
      const browseResults: SearchResult[] = indexed
        .map((item) => ({
          company: item.record,
          tier: 0 as const,
          subRank: 0,
          distance: 0,
          matchReason: 'browse' as const,
          reasonLabel: 'All registered entities',
          matchedField: 'none' as const,
          matchedValue: null,
          matchedSpans: [],
          matchedCinTerm: null,
          typoCorrections: [],
        }))
        .sort(compareBrowseResults);

      const filtered = applyFilters(browseResults, filters);
      return {
        query: rawQuery,
        normalizedQuery: '',
        results: filtered,
        totalBeforeFilters: browseResults.length,
        totalAfterFilters: filtered.length,
        filtersApplied,
        wasTruncated: prepared.wasTruncated,
        suggestions: [],
      };
    }

    // Punctuation-only query (e.g., "@@@" or "!!!")
    if (!prepared.normalized && !prepared.cinCandidate) {
      return {
        query: rawQuery,
        normalizedQuery: '',
        results: [],
        totalBeforeFilters: 0,
        totalAfterFilters: 0,
        filtersApplied,
        wasTruncated: prepared.wasTruncated,
        suggestions: [],
      };
    }

    const cinCandidate = prepared.cinCandidate;
    const isValidPartialCinPrefix = cinCandidate.length >= 3;
    const hasDigit = /\d/.test(cinCandidate);
    const isCinSubstringQuery =
      cinCandidate.length >= 3 && (hasDigit || CIN_TYPE_CODES.has(cinCandidate));

    const matched: SearchResult[] = [];

    for (const item of indexed) {
      const match = evaluateCompany(
        item,
        prepared.cleanLower,
        prepared.normalized,
        prepared.tokens,
        cinCandidate,
        isValidPartialCinPrefix,
        isCinSubstringQuery
      );
      if (match) matched.push(match);
    }

    matched.sort(compareSearchResults);

    const filtered = applyFilters(matched, filters);
    const suggestions = filtered.length === 0 ? getSuggestions(prepared.trimmed, 5) : [];

    return {
      query: rawQuery,
      normalizedQuery: prepared.normalized,
      results: filtered,
      totalBeforeFilters: matched.length,
      totalAfterFilters: filtered.length,
      filtersApplied,
      wasTruncated: prepared.wasTruncated,
      suggestions,
    };
  }

  return {
    search,
    getSuggestions,
    getStates: () => [...states],
    getStatuses: () => [...statuses],
    size: indexed.length,
  };
}

function makeResult(
  company: CompanyRecord,
  tier: MatchTier,
  subRank: number,
  distance: number,
  matchReason: MatchReason,
  reasonLabel: string,
  matchedField: MatchedField,
  matchedValue: string | null,
  matchedSpans: MatchedSpan[] = [],
  matchedCinTerm: string | null = null,
  typoCorrections: TypoCorrection[] = []
): SearchResult {
  return {
    company,
    tier,
    subRank,
    distance,
    matchReason,
    reasonLabel,
    matchedField,
    matchedValue,
    matchedSpans,
    matchedCinTerm,
    typoCorrections,
  };
}

function buildPrefixSpans(queryTokens: string[], targetTokens: string[]): MatchedSpan[] {
  const spans: MatchedSpan[] = [];
  for (let i = 0; i < queryTokens.length; i++) {
    const qToken = queryTokens[i];
    const targetToken = targetTokens[i];
    if (targetToken && targetToken === qToken) {
      spans.push({ token: qToken, mode: 'exact' });
    } else {
      spans.push({ token: qToken, mode: 'prefix' });
    }
  }
  return spans;
}

function evaluateCompany(
  item: IndexedCompany,
  cleanLower: string,
  normQuery: string,
  queryTokens: string[],
  cinCandidate: string,
  isValidPartialCinPrefix: boolean,
  isCinSubstringQuery: boolean
): SearchResult | null {
  const { record } = item;

  // --- Tier 1: Exact company number (CIN) ---
  if (cinCandidate && item.cinNorm === cinCandidate) {
    return makeResult(
      record,
      1,
      0,
      0,
      'exact_cin',
      'Exact company number match',
      'company_number',
      record.companyNumber,
      [],
      item.cinNorm
    );
  }

  // --- Tier 2: Exact current company name ---
  if (normQuery && item.nameNorm === normQuery) {
    const rawExact = item.nameCleanLower === cleanLower;
    return makeResult(
      record,
      2,
      rawExact ? 0 : 1,
      0,
      'exact_name',
      rawExact ? 'Exact name match' : 'Exact name match (normalized)',
      'name',
      record.name,
      item.nameTokens.map((token) => ({ token, mode: 'exact' as const }))
    );
  }

  // --- Tier 3: Exact previous/former company name ---
  if (normQuery && item.oldNameNorm && item.oldNameNorm === normQuery && record.oldName) {
    const rawExact = item.oldNameCleanLower === cleanLower;
    return makeResult(
      record,
      3,
      rawExact ? 0 : 1,
      0,
      'exact_former_name',
      `Former name match (${record.oldName})`,
      'old_name',
      record.oldName,
      item.oldNameTokens.map((token) => ({ token, mode: 'exact' as const }))
    );
  }

  // --- Tier 4: Prefix match (CIN prefix, current name prefix, CIN substring, former name prefix) ---
  if (isValidPartialCinPrefix && item.cinNorm.startsWith(cinCandidate)) {
    return makeResult(
      record,
      4,
      0,
      0,
      'partial_cin',
      'Partial company number match',
      'company_number',
      record.companyNumber,
      [],
      cinCandidate
    );
  }

  if (normQuery.length >= 2 && item.nameNorm.startsWith(normQuery)) {
    return makeResult(
      record,
      4,
      1,
      0,
      'prefix_name',
      'Name prefix match',
      'name',
      record.name,
      buildPrefixSpans(queryTokens, item.nameTokens)
    );
  }

  if (isCinSubstringQuery && item.cinNorm.includes(cinCandidate)) {
    return makeResult(
      record,
      4,
      2,
      0,
      'partial_cin',
      'Partial company number match',
      'company_number',
      record.companyNumber,
      [],
      cinCandidate
    );
  }

  if (
    normQuery.length >= 2 &&
    item.oldNameNorm &&
    item.oldNameNorm.startsWith(normQuery) &&
    record.oldName
  ) {
    return makeResult(
      record,
      4,
      3,
      0,
      'prefix_former_name',
      `Former name prefix match (${record.oldName})`,
      'old_name',
      record.oldName,
      buildPrefixSpans(queryTokens, item.oldNameTokens)
    );
  }

  if (queryTokens.length === 0) return null;

  // --- Tier 5: All-word match (order-independent, exact normalized tokens) ---
  if (allTokensMatchExact(queryTokens, item.nameTokens)) {
    return makeResult(
      record,
      5,
      0,
      0,
      'all_words_name',
      'All-word match',
      'name',
      record.name,
      queryTokens.map((token) => ({ token, mode: 'exact' as const }))
    );
  }

  if (
    item.oldNameTokens.length > 0 &&
    record.oldName &&
    allTokensMatchExact(queryTokens, item.oldNameTokens)
  ) {
    return makeResult(
      record,
      5,
      1,
      0,
      'all_words_former_name',
      `Former name match (${record.oldName})`,
      'old_name',
      record.oldName,
      queryTokens.map((token) => ({ token, mode: 'exact' as const }))
    );
  }

  // --- Tier 6: Fuzzy / typo match (word-level Damerau-Levenshtein) ---
  const nameFuzzy = matchAllTokensFuzzy(queryTokens, item.nameTokens);
  if (nameFuzzy) {
    const label =
      nameFuzzy.corrections.length > 0
        ? `Similar name match (${nameFuzzy.corrections
            .map((c) => `${c.queryToken} → ${c.matchedToken}`)
            .join(', ')})`
        : 'Similar name match';
    return makeResult(
      record,
      6,
      0,
      nameFuzzy.totalDistance,
      'fuzzy_name',
      label,
      'name',
      record.name,
      nameFuzzy.spans,
      null,
      nameFuzzy.corrections
    );
  }

  if (item.oldNameTokens.length > 0 && record.oldName) {
    const oldFuzzy = matchAllTokensFuzzy(queryTokens, item.oldNameTokens);
    if (oldFuzzy) {
      const label =
        oldFuzzy.corrections.length > 0
          ? `Similar former name match (${record.oldName})`
          : `Former name match (${record.oldName})`;
      return makeResult(
        record,
        6,
        1,
        oldFuzzy.totalDistance,
        'fuzzy_former_name',
        label,
        'old_name',
        record.oldName,
        oldFuzzy.spans,
        null,
        oldFuzzy.corrections
      );
    }
  }

  return null;
}

function allTokensMatchExact(queryTokens: string[], targetTokens: string[]): boolean {
  const targetSet = new Set(targetTokens);
  for (const token of queryTokens) {
    if (!targetSet.has(token)) return false;
  }
  return true;
}

function matchAllTokensFuzzy(
  queryTokens: string[],
  targetTokens: string[]
): { totalDistance: number; corrections: TypoCorrection[]; spans: MatchedSpan[] } | null {
  let totalDistance = 0;
  let fuzzyMatches = 0;
  let nonSuffixExactMatches = 0;
  const corrections: TypoCorrection[] = [];
  const spans: MatchedSpan[] = [];

  for (const qToken of queryTokens) {
    // Allow fuzzy matching only when token length supports a bounded edit distance
    const canFuzzy = maxAllowedEditDistance(qToken.length, qToken.length) > 0;
    const match = findBestTokenMatch(qToken, targetTokens, canFuzzy);
    if (!match) return null;

    if (match.distance > 0) {
      fuzzyMatches++;
      totalDistance += match.distance;
      corrections.push({
        queryToken: qToken,
        matchedToken: match.matchedToken,
        distance: match.distance,
      });
      spans.push({
        token: match.matchedToken,
        mode: 'fuzzy',
        queryToken: qToken,
        distance: match.distance,
      });
    } else {
      spans.push({
        token: match.matchedToken,
        mode: 'exact',
      });
      if (!LEGAL_SUFFIX_WORDS.has(qToken)) {
        nonSuffixExactMatches++;
      }
    }
  }

  // Must actually have a fuzzy match (exact-all-words is handled in Tier 5)
  if (fuzzyMatches === 0) return null;

  // Prevent overly permissive matches when a query contains mostly typos across many tokens
  const maxAllowedFuzzyRatio = queryTokens.length >= 4 ? 0.5 : 1;
  if (fuzzyMatches / queryTokens.length > maxAllowedFuzzyRatio && nonSuffixExactMatches === 0 && queryTokens.length >= 4) {
    return null;
  }

  return { totalDistance, corrections, spans };
}

/**
 * Deterministic comparator for search results.
 * Company status NEVER overrides search relevance or tie-breaking order.
 */
function compareSearchResults(a: SearchResult, b: SearchResult): number {
  if (a.tier !== b.tier) return a.tier - b.tier;
  if (a.subRank !== b.subRank) return a.subRank - b.subRank;
  if (a.distance !== b.distance) return a.distance - b.distance;

  const nameCmp = a.company.name
    .toLowerCase()
    .localeCompare(b.company.name.toLowerCase(), 'en');
  if (nameCmp !== 0) return nameCmp;

  // Guaranteed unique across all records -> strictly deterministic total order
  return a.company.companyNumber.localeCompare(b.company.companyNumber, 'en');
}

/**
 * Deterministic comparator for empty-query browse mode:
 * alphabetical by company name, then unique company number.
 */
function compareBrowseResults(a: SearchResult, b: SearchResult): number {
  const nameCmp = a.company.name
    .toLowerCase()
    .localeCompare(b.company.name.toLowerCase(), 'en');
  if (nameCmp !== 0) return nameCmp;
  return a.company.companyNumber.localeCompare(b.company.companyNumber, 'en');
}
