import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CompanyCard } from '../src/components/CompanyCard';
import { NoResultsState } from '../src/components/StatusStates';
import { fetchCompanyDataset } from '../src/lib/loadDataset';
import { normalizeName } from '../src/lib/normalize';
import { createSearchEngine } from '../src/lib/search';
import type { CompanyDataset, CompanyRecord, SearchResult } from '../src/types/company';

const DATA_PATH = path.resolve(process.cwd(), 'public/data/companies.json');
const dataset = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8')) as CompanyDataset;
const engine = createSearchEngine(dataset.companies);

describe('Dataset Loading & Error Resilience', () => {
  it('loads valid dataset cleanly and fails gracefully on HTTP 404/500', async () => {
    const okFetch = async () =>
      new Response(JSON.stringify(dataset), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    const loaded = await fetchCompanyDataset('/data/companies.json', {
      fetchImpl: okFetch as typeof fetch,
    });
    expect(loaded.companies).toHaveLength(600);

    const notFoundFetch = async () => new Response('missing', { status: 404 });
    await expect(
      fetchCompanyDataset('/data/companies.json', {
        fetchImpl: notFoundFetch as typeof fetch,
      })
    ).rejects.toThrow('HTTP 404');

    const serverErrFetch = async () => new Response('boom', { status: 500 });
    await expect(
      fetchCompanyDataset('/data/companies.json', {
        fetchImpl: serverErrFetch as typeof fetch,
      })
    ).rejects.toThrow('HTTP 500');
  });

  it('handles network rejection, malformed JSON, and invalid schema', async () => {
    const networkFail = async () => {
      throw new TypeError('Failed to fetch');
    };
    await expect(
      fetchCompanyDataset('/data/companies.json', {
        fetchImpl: networkFail as typeof fetch,
      })
    ).rejects.toThrow('Unable to reach the company registry');

    const badJson = async () => new Response('{not valid json', { status: 200 });
    await expect(
      fetchCompanyDataset('/data/companies.json', {
        fetchImpl: badJson as typeof fetch,
      })
    ).rejects.toThrow('valid JSON');

    const badShape = async () => new Response(JSON.stringify({ wrong: [] }), { status: 200 });
    await expect(
      fetchCompanyDataset('/data/companies.json', {
        fetchImpl: badShape as typeof fetch,
      })
    ).rejects.toThrow('invalid');
  });

  it('recovers cleanly on retry after an initial failure', async () => {
    let calls = 0;
    const flakyFetch = async () => {
      calls++;
      if (calls === 1) return new Response('down', { status: 503 });
      return new Response(JSON.stringify(dataset), { status: 200 });
    };

    await expect(
      fetchCompanyDataset('/data/companies.json', {
        fetchImpl: flakyFetch as typeof fetch,
      })
    ).rejects.toThrow('HTTP 503');

    const recovered = await fetchCompanyDataset('/data/companies.json', {
      fetchImpl: flakyFetch as typeof fetch,
    });
    expect(recovered.companies).toHaveLength(600);
    expect(calls).toBe(2);
  });

  it('handles an empty dataset without crashing', () => {
    const emptyEngine = createSearchEngine([]);
    expect(emptyEngine.search('').results).toEqual([]);
    expect(emptyEngine.search('Manthan').results).toEqual([]);
    expect(emptyEngine.getSuggestions('Manthan')).toEqual([]);
    expect(emptyEngine.getStates()).toEqual([]);
    expect(emptyEngine.getStatuses()).toEqual([]);
  });
});

describe('Exhaustive Search Edge-Case Regressions', () => {
  it('guarantees current-name holders outrank former-name holders across ALL cross-company collisions', () => {
    const currNormSet = new Set(dataset.companies.map((c) => normalizeName(c.name)));
    const collidingOldNames = new Set<string>();

    for (const c of dataset.companies) {
      if (c.oldName && currNormSet.has(normalizeName(c.oldName))) {
        collidingOldNames.add(c.oldName);
      }
    }

    expect(collidingOldNames.size).toBeGreaterThan(40);

    for (const oldName of collidingOldNames) {
      const res = engine.search(oldName);
      const exactCurrent = res.results.filter((r) => r.tier === 2);
      const exactFormer = res.results.filter((r) => r.tier === 3);

      expect(exactCurrent.length).toBeGreaterThan(0);
      expect(exactFormer.length).toBeGreaterThan(0);

      const lastCurrentIdx = Math.max(...exactCurrent.map((r) => res.results.indexOf(r)));
      const firstFormerIdx = Math.min(...exactFormer.map((r) => res.results.indexOf(r)));
      expect(lastCurrentIdx).toBeLessThan(firstFormerIdx);
    }
  });

  it('handles missing, extra, substituted, and transposed characters', () => {
    // Missing character
    expect(engine.search('Manthn').results[0]?.company.name).toContain('Manthan');
    expect(engine.search('Textles').results[0]?.company.name).toContain('Textiles');

    // Extra character
    expect(engine.search('Mannthan').results[0]?.company.name).toContain('Manthan');
    expect(engine.search('Bluuepeak').results[0]?.company.name).toContain('Bluepeak');

    // Substituted character
    expect(engine.search('Manthon').results[0]?.company.name).toContain('Manthan');
    expect(engine.search('Chondika').results[0]?.company.name).toContain('Chandika');

    // Adjacent transpositions
    expect(engine.search('Manhtan').results[0]?.company.name).toContain('Manthan');
    expect(engine.search('Devigri').results[0]?.company.name).toContain('Devgiri');
    expect(engine.search('Bulepeak').results[0]?.company.name).toContain('Bluepeak');
  });

  it('keeps similar-but-unrelated brands cleanly separated', () => {
    const aarohan = engine.search('Aarohan');
    expect(aarohan.results.some((r) => r.company.name.startsWith('Manthan'))).toBe(false);

    const girnar = engine.search('Girnar');
    expect(girnar.results.some((r) => r.company.name.startsWith('Nilgirica'))).toBe(false);
  });

  it('keeps very short and malformed queries safe without false CIN or fuzzy noise', () => {
    expect(engine.search('a').results.every((r) => r.tier === 5)).toBe(true);
    expect(engine.search('ka').results.every((r) => r.matchReason !== 'partial_cin')).toBe(true);
    expect(engine.search("' OR 1=1 --").results).toHaveLength(0);
    expect(engine.search('\u0000\u200B').results).toHaveLength(0);

    const huge = 'Z'.repeat(2000);
    const res = engine.search(huge);
    expect(res.wasTruncated).toBe(true);
    expect(res.results).toHaveLength(0);
  });

  it('keeps all 5 cross-state Devgiri Chemicals duplicate entities separate', () => {
    const res = engine.search('Devgiri Chemicals Private Limited');
    const exact = res.results.filter((r) => r.tier === 2);
    expect(exact).toHaveLength(5);
    const uniqueCins = new Set(exact.map((r) => r.company.companyNumber));
    expect(uniqueCins.size).toBe(5);
  });
});

describe('Component SSR Smoke & Missing-Field Safety', () => {
  it('renders CompanyCard cleanly without fabricating missing optional fields', () => {
    const sparseCompany: CompanyRecord = {
      companyNumber: 'U12345MH2020PTC000001',
      name: 'Sparse Example Private Limited',
      oldName: null,
      state: 'Maharashtra',
      incorporated: null,
      incorporationYear: null,
      status: 'Active',
      companyType: null,
      paidUpCapitalInr: null,
      exactNameCount: 1,
      normalizedNameCount: 1,
      sameStateExactNameCount: 1,
    };

    const result: SearchResult = {
      company: sparseCompany,
      tier: 0,
      subRank: 0,
      distance: 0,
      matchReason: 'browse',
      reasonLabel: 'All registered entities',
      matchedField: 'none',
      matchedValue: null,
      matchedSpans: [],
      matchedCinTerm: null,
      typoCorrections: [],
    };

    const html = renderToStaticMarkup(createElement(CompanyCard, { result }));
    expect(html).toContain('Sparse Example Private Limited');
    expect(html).toContain('Not available');
    expect(html).not.toContain('Formerly:');
    expect(html).toContain('aria-label="Copy CIN U12345MH2020PTC000001"');
  });

  it('renders accessible NoResultsState for both filtered-out and zero-match states', () => {
    const filteredHtml = renderToStaticMarkup(
      createElement(NoResultsState, {
        query: 'Manthan',
        filtersApplied: true,
        totalBeforeFilters: 5,
        suggestions: [],
        onApplySuggestion: () => {},
        onClearFilters: () => {},
        onClearSearch: () => {},
      })
    );
    expect(filteredHtml).toContain('role="status"');
    expect(filteredHtml).toContain('No results match your active filters');
    expect(filteredHtml).toContain('Clear filters');

    const emptyHtml = renderToStaticMarkup(
      createElement(NoResultsState, {
        query: 'Manthannnn',
        filtersApplied: false,
        totalBeforeFilters: 0,
        suggestions: ['Manthan'],
        onApplySuggestion: () => {},
        onClearFilters: () => {},
        onClearSearch: () => {},
      })
    );
    expect(emptyHtml).toContain('Did you mean:');
    expect(emptyHtml).toContain('Manthan');
  });
});
