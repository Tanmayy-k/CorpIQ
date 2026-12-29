import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatIncorporationDate, formatIndianCurrency, formatIndianCurrencyFull } from '../src/lib/format';
import { damerauLevenshtein, maxAllowedEditDistance } from '../src/lib/fuzzy';
import { MAX_QUERY_LENGTH, normalizeCin, normalizeName } from '../src/lib/normalize';
import { createSearchEngine } from '../src/lib/search';
import type { CompanyDataset } from '../src/types/company';

const DATA_PATH = path.resolve(process.cwd(), 'public/data/companies.json');
const dataset = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8')) as CompanyDataset;
const engine = createSearchEngine(dataset.companies);

describe('Dataset Integrity (companies.csv -> companies.json)', () => {
  it('preserves all 600 unique company records without merging duplicates', () => {
    expect(dataset.companies).toHaveLength(600);
    expect(dataset.meta.totalRecords).toBe(600);
    expect(dataset.meta.withFormerName).toBe(90);
    expect(dataset.meta.uniqueExactNames).toBe(424);
    expect(dataset.meta.uniqueNormalizedNames).toBe(417);
    expect(dataset.meta.duplicateExactGroups).toBe(132);
    expect(dataset.meta.duplicateNormalizedGroups).toBe(138);

    const cins = new Set(dataset.companies.map((c) => c.companyNumber));
    expect(cins.size).toBe(600);
  });

  it('derives company type and incorporation year accurately', () => {
    const first = dataset.companies.find((c) => c.companyNumber === 'U63241UP2023PTC100000');
    expect(first).toBeDefined();
    expect(first?.companyType).toBe('Private Limited');
    expect(first?.incorporationYear).toBe(2023);
    expect(first?.paidUpCapitalInr).toBe(14200000);

    const plc = dataset.companies.find((c) => c.companyNumber === 'U26441RJ1988PLC100137');
    expect(plc?.companyType).toBe('Public Limited');
    expect(plc?.incorporationYear).toBe(1988);
  });

  it('populates exact and normalized duplicate counts', () => {
    const manthan = dataset.companies.filter(
      (c) => c.name === 'Manthan Logistics Private Limited'
    );
    expect(manthan).toHaveLength(5);
    for (const c of manthan) {
      expect(c.exactNameCount).toBe(5);
    }

    const bracketed = dataset.companies.find(
      (c) => c.name === 'Aarohan Infra (India) Private Limited'
    );
    const plain = dataset.companies.find(
      (c) => c.name === 'Aarohan Infra India Private Limited'
    );
    expect(bracketed?.exactNameCount).toBe(1);
    expect(bracketed?.normalizedNameCount).toBe(2);
    expect(plain?.exactNameCount).toBe(1);
    expect(plain?.normalizedNameCount).toBe(2);
  });
});

describe('Normalization & Distance Helpers', () => {
  it('normalizes abbreviations, brackets, punctuation, and extra spaces', () => {
    expect(normalizeName('Everline Foods Pvt Ltd')).toBe('everline foods private limited');
    expect(normalizeName('Everline Foods Pvt. Ltd.')).toBe('everline foods private limited');
    expect(normalizeName('Aarohan Infra (India) Private Limited')).toBe(
      'aarohan infra india private limited'
    );
    expect(normalizeName('  Bluepeak   Infra  India   Ltd. ')).toBe(
      'bluepeak infra india limited'
    );
    expect(normalizeCin(' u63241 up 2023-ptc100000 ')).toBe('U63241UP2023PTC100000');
  });

  it('treats adjacent transpositions as distance 1 in Damerau-Levenshtein', () => {
    expect(damerauLevenshtein('manthan', 'manhtan')).toBe(1);
    expect(damerauLevenshtein('manthan', 'mahntan')).toBe(2);
    expect(damerauLevenshtein('kaveriya', 'kavreiya')).toBe(1);
    expect(damerauLevenshtein('devgiri', 'devigri')).toBe(1);
    expect(damerauLevenshtein('devgiri', 'devrgii')).toBe(2);
    expect(damerauLevenshtein('chemicals', 'chemcals')).toBe(1);
    expect(damerauLevenshtein('healthcare', 'helathcre')).toBe(2);
  });

  it('prevents unrelated close brand pair Aarohan vs Manthan from fuzzy-matching', () => {
    const dist = damerauLevenshtein('aarohan', 'manthan');
    expect(dist).toBe(3);
    expect(dist).toBeGreaterThan(maxAllowedEditDistance('aarohan'.length, 'manthan'.length));
  });
});

describe('Indian Currency & Date Formatting', () => {
  it('formats paid-up capital in Indian currency units', () => {
    expect(formatIndianCurrency(14200000)).toBe('₹1.42 Cr');
    expect(formatIndianCurrency(4900000)).toBe('₹49 L');
    expect(formatIndianCurrency(600000)).toBe('₹6 L');
    expect(formatIndianCurrency(200000)).toBe('₹2 L');
    expect(formatIndianCurrency(10500000)).toBe('₹1.05 Cr');
    expect(formatIndianCurrency(75000)).toBe('₹75,000');
    expect(formatIndianCurrency(null)).toBe('Not available');
    expect(formatIndianCurrencyFull(14200000)).toBe('₹1,42,00,000');
  });

  it('formats incorporation dates cleanly', () => {
    expect(formatIncorporationDate('2023-07-22')).toContain('2023');
    expect(formatIncorporationDate(null)).toBe('Not available');
  });
});

describe('6-Tier Deterministic Search Engine', () => {
  it('Tier 1: finds exact CIN match case-insensitively with spaces/hyphens', () => {
    const res = engine.search('u63241up2023 ptc-100000');
    expect(res.results).toHaveLength(1);
    expect(res.results[0].company.companyNumber).toBe('U63241UP2023PTC100000');
    expect(res.results[0].tier).toBe(1);
    expect(res.results[0].matchReason).toBe('exact_cin');
    expect(res.results[0].matchedField).toBe('company_number');
  });

  it('Tier 2 & Tier 3: ranks exact current name strictly above exact former name', () => {
    const res = engine.search('Harbourly Electricals Private Limited');
    const current = res.results.find(
      (r) => r.company.companyNumber === 'U78609RJ2019PTC145210'
    );
    const former1 = res.results.find(
      (r) => r.company.companyNumber === 'U16488TG1997PTC100685'
    );
    const former2 = res.results.find(
      (r) => r.company.companyNumber === 'U80635KL2019PTC169733'
    );

    expect(current?.tier).toBe(2);
    expect(current?.matchReason).toBe('exact_name');
    expect(former1?.tier).toBe(3);
    expect(former1?.matchReason).toBe('exact_former_name');
    expect(former2?.tier).toBe(3);
    expect(former2?.matchReason).toBe('exact_former_name');

    expect(res.results[0].company.companyNumber).toBe('U78609RJ2019PTC145210');
    // Raw exact former match ranks before Pvt Ltd normalized former match inside Tier 3
    expect(res.results.indexOf(former1!)).toBeLessThan(res.results.indexOf(former2!));
  });

  it('Tier 2: handles Pvt Ltd abbreviation and bracketed (India) collisions with sub-ranking', () => {
    const res = engine.search('Aarohan Infra (India) Pvt Ltd');
    expect(res.results.length).toBeGreaterThanOrEqual(2);
    expect(res.results[0].tier).toBe(2);
    expect(res.results[1].tier).toBe(2);

    // Exact raw query with brackets ranks bracketed entity ahead of unbracketed
    const rawRes = engine.search('Aarohan Infra (India) Private Limited');
    expect(rawRes.results[0].company.name).toBe('Aarohan Infra (India) Private Limited');
    expect(rawRes.results[1].company.name).toBe('Aarohan Infra India Private Limited');
    expect(rawRes.results[0].subRank).toBe(0);
    expect(rawRes.results[1].subRank).toBe(1);
  });

  it('Tier 3: finds all companies sharing a duplicate former name', () => {
    const res = engine.search('Rangoliya Steels Pvt Ltd');
    const formerHits = res.results.filter((r) => r.matchReason === 'exact_former_name');
    expect(formerHits.length).toBe(3);
    const cins = formerHits.map((r) => r.company.companyNumber).sort();
    expect(cins).toEqual([
      'U15726GJ2024PTC157266',
      'U36548UP1993PTC155348',
      'U49853GJ1988PTC142196',
    ]);
  });

  it('preserves all duplicate entities in deterministic CIN order without status override', () => {
    const res = engine.search('Parvatiya Trading Private Limited');
    const exact = res.results.filter((r) => r.tier === 2);
    expect(exact).toHaveLength(4);

    // Ensure Strike Off does NOT get pushed below Active within the exact same tier/subRank
    const sortedCins = exact.map((r) => r.company.companyNumber);
    expect(sortedCins).toEqual([
      'U32060KA1993PTC130414',
      'U42326GJ1987PTC107946',
      'U77445KL2011PTC134935',
      'U77625KA1992PTC100548',
    ]);
    expect(exact[0].company.status).toBe('Strike Off');
    expect(exact[1].company.status).toBe('Active');
    expect(exact[2].company.status).toBe('Amalgamated');
    expect(exact[3].company.status).toBe('Active');
  });

  it('Tier 4: supports partial CIN prefix, spaced partial CIN, and substring queries', () => {
    const prefixRes = engine.search('U63241UP');
    expect(prefixRes.results.length).toBeGreaterThanOrEqual(1);
    expect(prefixRes.results[0].company.companyNumber).toBe('U63241UP2023PTC100000');
    expect(prefixRes.results[0].tier).toBe(4);
    expect(prefixRes.results[0].matchReason).toBe('partial_cin');

    const spacedRes = engine.search('U63241 UP');
    expect(spacedRes.results[0].company.companyNumber).toBe('U63241UP2023PTC100000');
    expect(spacedRes.results[0].matchReason).toBe('partial_cin');

    const subRes = engine.search('100137');
    expect(subRes.results).toHaveLength(1);
    expect(subRes.results[0].company.companyNumber).toBe('U26441RJ1988PLC100137');
    expect(subRes.results[0].matchReason).toBe('partial_cin');
  });

  it('Tier 4: ranks current-name prefix above former-name prefix', () => {
    const res = engine.search('Everline Foods');
    const currentPrefix = res.results.filter((r) => r.matchReason === 'prefix_name');
    const formerPrefix = res.results.filter((r) => r.matchReason === 'prefix_former_name');

    expect(formerPrefix.some((r) => r.company.companyNumber === 'U91543WB1991PTC100411')).toBe(
      true
    );
    if (currentPrefix.length > 0) {
      const lastCurrentIdx = res.results.indexOf(currentPrefix[currentPrefix.length - 1]);
      const firstFormerIdx = res.results.indexOf(formerPrefix[0]);
      expect(lastCurrentIdx).toBeLessThan(firstFormerIdx);
    }
  });

  it('Tier 5: matches order-independent words and ranks current above former', () => {
    const res = engine.search('trading kaveriya');
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results.every((r) => r.tier === 5)).toBe(true);
    expect(res.results[0].matchReason).toBe('all_words_name');
    expect(res.results[0].company.name).toContain('Kaveriya');
    expect(res.results[0].company.name).toContain('Trading');

    const foodsRes = engine.search('foods everline');
    const currIdx = foodsRes.results.findIndex((r) => r.matchReason === 'all_words_name');
    const oldIdx = foodsRes.results.findIndex((r) => r.matchReason === 'all_words_former_name');
    expect(oldIdx).toBeGreaterThan(-1);
    if (currIdx !== -1) {
      expect(currIdx).toBeLessThan(oldIdx);
    }
  });

  it('Tier 6: tolerates spelling mistakes and transposed characters with explanations', () => {
    const transposed = engine.search('Manhtan Logistics');
    expect(transposed.results.length).toBeGreaterThan(0);
    expect(transposed.results[0].tier).toBe(6);
    expect(transposed.results[0].company.name).toContain('Manthan Logistics');
    expect(transposed.results[0].typoCorrections).toEqual([
      { queryToken: 'manhtan', matchedToken: 'manthan', distance: 1 },
    ]);

    const doubleTransposed = engine.search('Mahntan Logistics');
    expect(doubleTransposed.results.length).toBeGreaterThan(0);
    expect(doubleTransposed.results[0].company.name).toContain('Manthan Logistics');
    expect(doubleTransposed.results[0].typoCorrections).toEqual([
      { queryToken: 'mahntan', matchedToken: 'manthan', distance: 2 },
    ]);

    const typo = engine.search('Kavreiya Chemcals');
    expect(typo.results.length).toBeGreaterThan(0);
    expect(typo.results[0].company.name).toContain('Kaveriya Chemicals');
    expect(typo.results[0].distance).toBe(2);

    const doubleTypo = engine.search('Helathcre');
    expect(doubleTypo.results.length).toBeGreaterThan(0);
    expect(doubleTypo.results[0].company.name).toContain('Healthcare');
  });

  it('never lets fuzzy matches pollute unrelated brand queries', () => {
    const aarohan = engine.search('Aarohan');
    expect(aarohan.results.some((r) => r.company.name.startsWith('Manthan'))).toBe(false);

    const nonsense = engine.search('Zyxxqvort');
    expect(nonsense.results).toHaveLength(0);
  });

  it('preserves ranking order when applying state and status filters', () => {
    const unfiltered = engine.search('Harbourly Electricals Private Limited');
    const filtered = engine.search('Harbourly Electricals Private Limited', {
      states: ['Telangana'],
      statuses: ['Active'],
    });
    expect(filtered.filtersApplied).toBe(true);
    expect(filtered.totalBeforeFilters).toBe(unfiltered.totalAfterFilters);
    expect(filtered.results.every((r) => r.company.state === 'Telangana')).toBe(true);
    expect(filtered.results.every((r) => r.company.status === 'Active')).toBe(true);

    // Filter combination that eliminates all results
    const emptyFiltered = engine.search('U63241UP2023PTC100000', {
      states: ['Kerala'],
    });
    expect(emptyFiltered.results).toHaveLength(0);
    expect(emptyFiltered.totalBeforeFilters).toBe(1);
    expect(emptyFiltered.totalAfterFilters).toBe(0);
    expect(emptyFiltered.filtersApplied).toBe(true);
  });

  it('handles empty, punctuation-only, and extremely long queries safely', () => {
    const empty = engine.search('   ');
    expect(empty.results).toHaveLength(600);
    expect(empty.results[0].tier).toBe(0);

    const punct = engine.search('@@@ ### !!!');
    expect(punct.results).toHaveLength(0);

    const longQuery = 'Manthan Logistics '.repeat(40);
    expect(longQuery.length).toBeGreaterThan(MAX_QUERY_LENGTH);
    const start = performance.now();
    const longRes = engine.search(longQuery);
    const elapsedMs = performance.now() - start;
    expect(longRes.wasTruncated).toBe(true);
    expect(elapsedMs).toBeLessThan(200);
  });

  it('provides useful suggestions when no results are found', () => {
    const suggestions = engine.getSuggestions('Manthannnn');
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.some((s) => s.toLowerCase().includes('manthan'))).toBe(true);
  });
});
