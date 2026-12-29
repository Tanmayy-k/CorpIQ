import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HighlightedText } from '../src/components/HighlightedText';
import {
  buildCinHighlightSegments,
  buildHighlightSegments,
} from '../src/lib/highlight';
import { createSearchEngine } from '../src/lib/search';
import type { CompanyDataset } from '../src/types/company';

const DATA_PATH = path.resolve(process.cwd(), 'public/data/companies.json');
const dataset = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8')) as CompanyDataset;
const engine = createSearchEngine(dataset.companies);

describe('Semantic Highlighting (buildHighlightSegments & buildCinHighlightSegments)', () => {
  it('returns plain unhighlighted text when spans are empty', () => {
    expect(buildHighlightSegments('Manthan Logistics Private Limited', [])).toEqual([
      { text: 'Manthan Logistics Private Limited', highlighted: false },
    ]);
    expect(buildCinHighlightSegments('U63241UP2023PTC100000', null)).toEqual([
      { text: 'U63241UP2023PTC100000', highlighted: false },
    ]);
  });

  it('highlights multiple exact matches while preserving casing and brackets', () => {
    const original = 'Aarohan Infra (India) Private Limited';
    const segments = buildHighlightSegments(original, [
      { token: 'aarohan', mode: 'exact' },
      { token: 'india', mode: 'exact' },
    ]);

    expect(segments.map((s) => s.text).join('')).toBe(original);
    expect(segments.filter((s) => s.highlighted).map((s) => s.text)).toEqual([
      'Aarohan',
      'India',
    ]);
  });

  it('maps normalized abbreviation metadata back to displayed Pvt Ltd without inferring extra tokens', () => {
    const original = 'Everline Foods Pvt Ltd';
    const segments = buildHighlightSegments(original, [
      { token: 'everline', mode: 'exact' },
      { token: 'foods', mode: 'exact' },
      { token: 'private', mode: 'exact' },
      { token: 'limited', mode: 'exact' },
    ]);

    expect(segments.map((s) => s.text).join('')).toBe(original);
    expect(segments.filter((s) => s.highlighted).map((s) => s.text)).toEqual([
      'Everline',
      'Foods',
      'Pvt',
      'Ltd',
    ]);
  });

  it('highlights prefix matches only across the matched prefix characters', () => {
    const original = 'Manthan Logistics Private Limited';
    const segments = buildHighlightSegments(original, [{ token: 'man', mode: 'prefix' }]);
    expect(segments.map((s) => s.text).join('')).toBe(original);
    expect(segments[0]).toEqual({ text: 'Man', highlighted: true, mode: 'prefix' });
    expect(segments[1].highlighted).toBe(false);
    expect(segments[1].text).toBe('than Logistics Private Limited');
  });

  it('preserves fuzzy typo-correction metadata on matched segments', () => {
    const original = 'Kaveriya Chemicals Private Limited';
    const segments = buildHighlightSegments(original, [
      { token: 'kaveriya', mode: 'fuzzy', queryToken: 'kavreiya', distance: 1 },
      { token: 'chemicals', mode: 'fuzzy', queryToken: 'chemcals', distance: 1 },
    ]);

    expect(segments.map((s) => s.text).join('')).toBe(original);
    const marks = segments.filter((s) => s.highlighted);
    expect(marks).toHaveLength(2);
    expect(marks[0]).toMatchObject({
      text: 'Kaveriya',
      mode: 'fuzzy',
      queryToken: 'kavreiya',
      distance: 1,
    });
    expect(marks[1]).toMatchObject({
      text: 'Chemicals',
      mode: 'fuzzy',
      queryToken: 'chemcals',
      distance: 1,
    });
  });

  it('handles overlapping exact + prefix spans without duplicating or dropping characters', () => {
    const original = 'Harbourly Electricals Private Limited';
    const segments = buildHighlightSegments(original, [
      { token: 'harb', mode: 'prefix' },
      { token: 'harbourly', mode: 'exact' },
    ]);

    expect(segments.map((s) => s.text).join('')).toBe(original);
    expect(segments.filter((s) => s.highlighted)).toEqual([
      { text: 'Harbourly', highlighted: true, mode: 'exact' },
    ]);
  });

  it('safely treats regex metacharacters and HTML/script payloads as plain text', () => {
    const tricky = 'Corp (India) [.*+?^${}|\\] <script>alert(1)</script>';
    // Mirrors normalized engine metadata: "Corp" normalizes to "corporation"
    const segments = buildHighlightSegments(tricky, [
      { token: 'corporation', mode: 'exact' },
      { token: '.*+?^${}()|[]\\', mode: 'exact' },
      { token: '<script>', mode: 'exact' },
    ]);

    expect(segments.map((s) => s.text).join('')).toBe(tricky);
    expect(segments.filter((s) => s.highlighted).map((s) => s.text)).toEqual(['Corp']);
  });

  it('highlights exact and partial CIN substrings case-insensitively and ignoring spaces', () => {
    const cin = 'U63241UP2023PTC100000';
    const full = buildCinHighlightSegments(cin, 'u63241up 2023-ptc100000');
    expect(full).toEqual([{ text: cin, highlighted: true, mode: 'exact' }]);

    const partial = buildCinHighlightSegments(cin, '100000');
    expect(partial).toEqual([
      { text: 'U63241UP2023PTC', highlighted: false },
      { text: '100000', highlighted: true, mode: 'exact' },
    ]);
  });

  it('integrates end-to-end with search engine metadata across all 6 tiers', () => {
    // Tier 1: Exact CIN
    const t1 = engine.search('U63241UP2023PTC100000').results[0];
    expect(t1.matchedCinTerm).toBe('U63241UP2023PTC100000');
    expect(buildCinHighlightSegments(t1.company.companyNumber, t1.matchedCinTerm)).toEqual([
      { text: 'U63241UP2023PTC100000', highlighted: true, mode: 'exact' },
    ]);

    // Tier 2: Exact current name
    const t2 = engine.search('Harbourly Electricals Private Limited').results[0];
    expect(t2.matchedField).toBe('name');
    expect(
      buildHighlightSegments(t2.company.name, t2.matchedSpans)
        .filter((s) => s.highlighted)
        .map((s) => s.text)
    ).toEqual(['Harbourly', 'Electricals', 'Private', 'Limited']);

    // Tier 3: Former name match
    const t3 = engine
      .search('Harbourly Electricals Private Limited')
      .results.find((r) => r.matchReason === 'exact_former_name');
    expect(t3?.matchedField).toBe('old_name');
    expect(t3?.company.oldName).toBeTruthy();
    expect(
      buildHighlightSegments(t3!.company.oldName!, t3!.matchedSpans)
        .map((s) => s.text)
        .join('')
    ).toBe(t3!.company.oldName);

    // Tier 4: Partial CIN
    const t4 = engine.search('U63241UP').results[0];
    expect(t4.matchedCinTerm).toBe('U63241UP');
    expect(
      buildCinHighlightSegments(t4.company.companyNumber, t4.matchedCinTerm)
        .filter((s) => s.highlighted)
        .map((s) => s.text)
    ).toEqual(['U63241UP']);

    // Tier 5: All-word match (order-independent)
    const t5 = engine.search('trading kaveriya').results[0];
    expect(t5.tier).toBe(5);
    expect(
      buildHighlightSegments(t5.company.name, t5.matchedSpans)
        .filter((s) => s.highlighted)
        .map((s) => s.text)
    ).toEqual(['Kaveriya', 'Trading']);

    // Tier 6: Fuzzy match with typo explanation
    const t6 = engine.search('Kavreiya Chemcals').results[0];
    expect(t6.tier).toBe(6);
    const t6Segs = buildHighlightSegments(t6.company.name, t6.matchedSpans);
    expect(t6Segs.map((s) => s.text).join('')).toBe(t6.company.name);
    expect(t6Segs.filter((s) => s.mode === 'fuzzy')).toHaveLength(2);
  });
});

describe('Component Hygiene, Security & Wrapping Guarantees', () => {
  it('uses semantic <mark>, allows line wrapping, and avoids unsafe HTML APIs in HighlightedText', () => {
    const source = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/HighlightedText.tsx'),
      'utf8'
    );
    expect(source).toContain('<mark');
    expect(source).toContain('box-decoration-clone');
    expect(source).not.toContain('whitespace-nowrap');
    expect(source).not.toContain('dangerouslySetInnerHTML');

    // Render fuzzy HighlightedText to static markup and verify semantic <mark>, dotted underline, title, and sr-only explanation
    const html = renderToStaticMarkup(
      createElement(HighlightedText, {
        text: 'Kaveriya Chemicals Private Limited',
        spans: [
          { token: 'kaveriya', mode: 'fuzzy', queryToken: 'kavreiya', distance: 1 },
          { token: 'chemicals', mode: 'fuzzy', queryToken: 'chemcals', distance: 1 },
        ],
        tone: 'name',
      })
    );
    expect(html).toContain('<mark ');
    expect(html).toContain('decoration-dotted');
    expect(html).toContain('title="Matched from typo &quot;kavreiya&quot; → &quot;Kaveriya&quot;"');
    expect(html).toContain('class="sr-only"> (matched from typo “kavreiya”)</span>');
  });

  it('keeps CompanyCard hover pure-CSS and respects prefers-reduced-motion', () => {
    const cardSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/CompanyCard.tsx'),
      'utf8'
    );
    const cssSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );
    expect(cardSource).toContain('motion-reduce:transition-none');
    expect(cardSource).toContain('break-words');
    expect(cardSource).not.toContain('perspective(');
    expect(cardSource).not.toContain('rotateX');
    expect(cssSource).toContain('prefers-reduced-motion: reduce');
  });

  it('contains no unsafe DOM injection or dynamic code execution in src/', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
      }
    };
    walk(srcDir);

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toContain('dangerouslySetInnerHTML');
      expect(content).not.toContain('.innerHTML');
      expect(content).not.toMatch(/\beval\s*\(/);
      expect(content).not.toMatch(/\bnew\s+Function\s*\(/);
    }
  });

  it('keeps search latency fast across representative queries on all 600 companies', () => {
    const queries = [
      '',
      'U63241UP2023PTC100000',
      'Harbourly Electricals Private Limited',
      'Rangoliya Steels Pvt Ltd',
      'U63241UP',
      'trading kaveriya',
      'Kavreiya Chemcals',
      'Manhtan Logistics',
      'Zyxxqvort',
      'Manthan Logistics '.repeat(50),
    ];

    const start = performance.now();
    for (let round = 0; round < 10; round++) {
      for (const q of queries) {
        engine.search(q);
      }
    }
    const totalMs = performance.now() - start;
    // 100 full searches across 600 companies should finish comfortably under 1 second
    expect(totalMs).toBeLessThan(1000);
  });
});
