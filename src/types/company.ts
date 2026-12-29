export type CompanyStatus =
  | 'Active'
  | 'Amalgamated'
  | 'Strike Off'
  | 'Under Liquidation'
  | string;

export interface CompanyRecord {
  companyNumber: string;
  name: string;
  oldName: string | null;
  state: string;
  incorporated: string | null;
  incorporationYear: number | null;
  status: CompanyStatus;
  companyType: string | null;
  paidUpCapitalInr: number | null;
  exactNameCount: number;
  normalizedNameCount: number;
  sameStateExactNameCount: number;
}

export interface DatasetMeta {
  source: string;
  totalRecords: number;
  withFormerName: number;
  uniqueExactNames: number;
  uniqueNormalizedNames: number;
  duplicateExactGroups: number;
  duplicateNormalizedGroups: number;
  states: string[];
  statuses: string[];
}

export interface CompanyDataset {
  meta: DatasetMeta;
  companies: CompanyRecord[];
}

/**
 * Strict 6-tier ranking priority:
 * 1. Exact company number (CIN)
 * 2. Exact current company name
 * 3. Exact previous/former company name
 * 4. Prefix / partial CIN match
 * 5. All-word match (order-independent)
 * 6. Fuzzy / typo match (Damerau-Levenshtein)
 */
export type MatchTier = 1 | 2 | 3 | 4 | 5 | 6;

export type MatchReason =
  | 'exact_cin'
  | 'exact_name'
  | 'exact_former_name'
  | 'partial_cin'
  | 'prefix_name'
  | 'prefix_former_name'
  | 'all_words_name'
  | 'all_words_former_name'
  | 'fuzzy_name'
  | 'fuzzy_former_name'
  | 'browse';

export type MatchedField = 'company_number' | 'name' | 'old_name' | 'none';

export interface TypoCorrection {
  queryToken: string;
  matchedToken: string;
  distance: number;
}

export interface MatchedSpan {
  /** Normalized token or prefix emitted directly by the search engine. */
  token: string;
  mode: 'exact' | 'prefix' | 'fuzzy';
  queryToken?: string;
  distance?: number;
}

export interface SearchResult {
  company: CompanyRecord;
  tier: MatchTier | 0; // 0 represents unfiltered browse mode (empty query)
  subRank: number; // Lower is better within the same tier
  distance: number; // Total edit distance (0 for exact/prefix/all-words)
  matchReason: MatchReason;
  reasonLabel: string;
  matchedField: MatchedField;
  matchedValue: string | null;
  matchedSpans: MatchedSpan[];
  matchedCinTerm: string | null;
  typoCorrections: TypoCorrection[];
}

export interface SearchFilters {
  states?: string[];
  statuses?: string[];
}

export interface SearchResponse {
  query: string;
  normalizedQuery: string;
  results: SearchResult[];
  totalBeforeFilters: number;
  totalAfterFilters: number;
  filtersApplied: boolean;
  wasTruncated: boolean;
  suggestions: string[];
}
