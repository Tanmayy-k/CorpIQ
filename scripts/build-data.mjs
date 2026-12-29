import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const CSV_PATH = path.join(ROOT_DIR, 'companies.csv');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'data');
const OUT_PATH = path.join(OUT_DIR, 'companies.json');

const REQUIRED_HEADERS = [
  'company_number',
  'name',
  'old_name',
  'state',
  'incorporated',
  'status',
  'paid_up_capital_inr',
];

const CIN_REGEX = /^([UL])(\d{5})([A-Z]{2})(\d{4})([A-Z]{3})(\d{6})$/;

/**
 * Lightweight RFC-4180 compliant CSV parser.
 * Handles quoted fields, escaped quotes (""), CRLF/LF line endings, and UTF-8 BOM.
 */
function parseCsv(text) {
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      if (input[i + 1] === '\n') i++;
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Drop trailing blank lines
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

const ABBREVIATION_MAP = new Map([
  ['pvt', 'private'],
  ['ltd', 'limited'],
  ['co', 'company'],
  ['corp', 'corporation'],
  ['intl', 'international'],
]);

function normalizeName(raw) {
  if (!raw) return '';
  const cleaned = raw
    .toLowerCase()
    .replace(/\bpvt\.?\s*ltd\.?\b/g, 'private limited')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .map((token) => ABBREVIATION_MAP.get(token) ?? token)
    .join(' ');
}

function deriveCompanyType(cin, name) {
  const match = CIN_REGEX.exec(cin);
  if (match) {
    const code = match[5];
    if (code === 'PTC') return 'Private Limited';
    if (code === 'PLC') return 'Public Limited';
    return code;
  }
  const lower = name.toLowerCase();
  if (/\b(private|pvt)\b/.test(lower)) return 'Private Limited';
  if (/\b(limited|ltd)\b/.test(lower)) return 'Public Limited';
  return null;
}

function deriveIncorporationYear(incorporated) {
  if (!incorporated) return null;
  const match = /^(\d{4})-\d{2}-\d{2}$/.exec(incorporated);
  return match ? Number.parseInt(match[1], 10) : null;
}

function buildDataset() {
  if (!fs.existsSync(CSV_PATH)) {
    throw new Error(`Source CSV not found at ${CSV_PATH}`);
  }

  const csvContent = fs.readFileSync(CSV_PATH, 'utf8');
  const parsed = parseCsv(csvContent);

  if (parsed.length < 2) {
    throw new Error('Source CSV contains no data rows.');
  }

  const headers = parsed[0].map((h) => h.trim());
  for (const required of REQUIRED_HEADERS) {
    if (!headers.includes(required)) {
      throw new Error(`Missing required CSV column: "${required}"`);
    }
  }

  const colIndex = Object.fromEntries(headers.map((h, idx) => [h, idx]));
  const seenCins = new Set();

  const records = [];
  for (let i = 1; i < parsed.length; i++) {
    const row = parsed[i];
    if (row.length !== headers.length) {
      throw new Error(
        `Malformed row ${i + 1}: expected ${headers.length} columns, got ${row.length}`
      );
    }

    const get = (col) => (row[colIndex[col]] ?? '').trim();
    const companyNumber = get('company_number');
    const name = get('name');
    const oldNameRaw = get('old_name');
    const state = get('state');
    const incorporated = get('incorporated');
    const status = get('status');
    const capitalRaw = get('paid_up_capital_inr');

    if (!companyNumber || !name) {
      throw new Error(`Row ${i + 1} missing required company_number or name.`);
    }
    if (seenCins.has(companyNumber)) {
      throw new Error(`Duplicate company_number found: ${companyNumber}`);
    }
    seenCins.add(companyNumber);

    let paidUpCapitalInr = null;
    if (capitalRaw !== '') {
      const parsedCap = Number.parseInt(capitalRaw, 10);
      if (!Number.isFinite(parsedCap) || parsedCap < 0) {
        throw new Error(`Invalid paid_up_capital_inr on ${companyNumber}: ${capitalRaw}`);
      }
      paidUpCapitalInr = parsedCap;
    }

    records.push({
      companyNumber,
      name,
      oldName: oldNameRaw === '' ? null : oldNameRaw,
      state,
      incorporated: incorporated === '' ? null : incorporated,
      incorporationYear: deriveIncorporationYear(incorporated),
      status,
      companyType: deriveCompanyType(companyNumber, name),
      paidUpCapitalInr,
      // Precomputed duplicate metadata (filled below)
      exactNameCount: 1,
      normalizedNameCount: 1,
      sameStateExactNameCount: 1,
    });
  }

  // Count duplicate entities across all records without merging any row
  const exactCounts = new Map();
  const normalizedCounts = new Map();
  const sameStateExactCounts = new Map();
  const statesSet = new Set();
  const statusesSet = new Set();

  for (const rec of records) {
    const exactKey = rec.name.toLowerCase();
    const normKey = normalizeName(rec.name);
    const stateKey = `${exactKey}::${rec.state.toLowerCase()}`;

    exactCounts.set(exactKey, (exactCounts.get(exactKey) ?? 0) + 1);
    normalizedCounts.set(normKey, (normalizedCounts.get(normKey) ?? 0) + 1);
    sameStateExactCounts.set(stateKey, (sameStateExactCounts.get(stateKey) ?? 0) + 1);
    if (rec.state) statesSet.add(rec.state);
    if (rec.status) statusesSet.add(rec.status);
  }

  for (const rec of records) {
    const exactKey = rec.name.toLowerCase();
    const normKey = normalizeName(rec.name);
    const stateKey = `${exactKey}::${rec.state.toLowerCase()}`;

    rec.exactNameCount = exactCounts.get(exactKey) ?? 1;
    rec.normalizedNameCount = normalizedCounts.get(normKey) ?? 1;
    rec.sameStateExactNameCount = sameStateExactCounts.get(stateKey) ?? 1;
  }

  const output = {
    meta: {
      source: 'companies.csv',
      totalRecords: records.length,
      withFormerName: records.filter((r) => r.oldName !== null).length,
      uniqueExactNames: exactCounts.size,
      uniqueNormalizedNames: normalizedCounts.size,
      duplicateExactGroups: [...exactCounts.values()].filter((c) => c > 1).length,
      duplicateNormalizedGroups: [...normalizedCounts.values()].filter((c) => c > 1).length,
      states: [...statesSet].sort((a, b) => a.localeCompare(b, 'en')),
      statuses: [...statusesSet].sort((a, b) => a.localeCompare(b, 'en')),
    },
    companies: records,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');

  console.log(
    `[build-data] Generated ${path.relative(ROOT_DIR, OUT_PATH)} (${records.length} companies, ` +
      `${output.meta.withFormerName} with former names, ` +
      `${output.meta.duplicateExactGroups} exact duplicate name groups).`
  );
}

buildDataset();
