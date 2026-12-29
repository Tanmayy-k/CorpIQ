# CorpIQ

**Corporate intelligence. Simplified.**

CorpIQ is an enterprise-grade, frontend-only Indian company search platform built for the FileSure take-home assignment. It enables Chartered Accountants, lawyers, investors, and business owners to search and disambiguate 600 Indian company records using current names, former names, CINs (full or partial), abbreviations, reordered words, and misspelled queries.

> **Live Demo (Vercel):** *Pending deployment — update with verified Vercel URL after deploying*  
> **Repository (GitHub):** *Pending push — update with verified public GitHub URL after pushing*

---

## Screenshots

| Desktop Overview (`1440×900`) | Mobile Highlighting & Cards (`375×812`) |
| :---: | :---: |
| ![CorpIQ Desktop](./docs/screenshots/corpiq-desktop.png) | ![CorpIQ Mobile](./docs/screenshots/corpiq-mobile.png) |

---

## Key Features

- **Custom 6-tier deterministic search engine** — No black-box fuzzy library; strict ranking priority with zero status bias within identical relevance tiers.
- **Former-name & cross-company collision handling** — Current-name matches strictly outrank former-name matches even when one company's `old_name` equals another company's current `name` (53 such collisions exist in the dataset).
- **Typo & transposition tolerance** — Word-level restricted Damerau-Levenshtein (Optimal String Alignment) calibrated to the dataset vocabulary so typos (`Kavreiya Chemcals` → `Kaveriya Chemicals`, `Manhtan` → `Manthan`) match cleanly without pulling in unrelated brands (`Aarohan` vs `Manthan` distance `3`).
- **Explainable semantic highlighting** — Pure, regex-free `<mark>` highlights driven strictly by search-engine match metadata: soft blue for current names & CINs, soft amber for former names, dotted underlines with tooltips and screen-reader explanations for typo matches.
- **Duplicate entity disambiguation** — Duplicate companies are never merged. Cards surface `Duplicate name · N entities` (plus same-state counts), `Similar name · N entities` for bracket-normalized `(India)` pairs, monospace CIN with one-click copy, incorporation date, entity type (`Private Limited` / `Public Limited`), status badge, former name, and paid-up capital in Indian currency units (`₹1.42 Cr`, `₹49 L`).
- **Composable filters** — Accessible custom `FilterSelect` dropdowns (State & Company Status) populated dynamically from the dataset, with active chips and clear actions that preserve exact search ranking.
- **Shareable URL state & session history** — `?q=&state=&status=` synchronized cleanly with `replaceState` (typing) / `pushState` (commits & filters), full Back/Forward (`popstate`) support, invalid-parameter sanitization with user notice, and `sessionStorage`-backed recent searches (`max 6`, case-insensitive deduplication).
- **Keyboard & accessibility first** — `/` shortcut focuses search (without inserting `/`), `Escape` clears/dismisses, `ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter` on custom `FilterSelect` with `aria-activedescendant`, `Skip to search` link, `aria-live` count/copy/empty announcements, WCAG AA `text-slate-500` metadata labels, and `prefers-reduced-motion` support.
- **Resilient data loading** — Loading skeletons, explicit HTTP/network/schema error states with retry, and graceful handling of empty, malformed, punctuation-only, or over-long queries.

---

## Technology Stack

- **Framework**: React 19 + TypeScript 5.7 (strict mode)
- **Build tool**: Vite 6
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`)
- **Icons**: Lucide React (`lucide-react`)
- **Search Engine**: Custom TypeScript module (zero runtime search dependencies)
- **Data Pipeline**: Zero-dependency Node.js RFC-4180 CSV preprocessor (`scripts/build-data.mjs`)
- **Testing**: Vitest 5
- **Hosting**: Vercel (static SPA with `vercel.json` headers & rewrites)

---

## Search Architecture & Six-Tier Ranking

Every query runs through a pure TypeScript pipeline (`src/lib/normalize.ts` → `src/lib/fuzzy.ts` → `src/lib/search.ts`).

### Name & CIN Normalization
- Case-insensitive, punctuation/bracket removal without concatenating words (`Aarohan Infra (India)` → `aarohan infra india`).
- Expands legal abbreviations (`Pvt Ltd`, `Pvt`, `Ltd`, `Co`, `Corp`, `Intl`).
- Strips spaces/hyphens and uppercases CIN candidates when safe (`u63241up2023 ptc-100000` → `U63241UP2023PTC100000`).
- Preserves original raw strings from `companies.csv` for display.
- Enforces query guardrails (`MAX_QUERY_LENGTH = 200`, `MAX_QUERY_TOKENS = 16`).

### Strict Six-Tier Priority

| Tier | Match Type | Sub-priority / Notes |
| :---: | :--- | :--- |
| **1** | **Exact CIN** | Exact `company_number` match (case-insensitive, space/hyphen tolerant). |
| **2** | **Exact Current Name** | Raw exact lowercase match (`subRank 0`) ahead of normalized/bracketed match (`subRank 1`). |
| **3** | **Exact Former Name** | Matches `old_name`; raw exact ahead of abbreviation-normalized (`Pvt Ltd` vs `Private Limited`). |
| **4** | **Prefix / Partial CIN** | CIN prefix → current-name prefix → CIN substring → former-name prefix. |
| **5** | **All-Word Match** | Order-independent exact normalized tokens; current name ahead of former name. |
| **6** | **Fuzzy / Typo Match** | Word-level Damerau-Levenshtein (transposition cost `1`), capped strictly at `0` (len ≤ 2), `1` (len 3–5), `2` (len 6+) using `min(lenA, lenB)`. Current name ahead of former name, ordered by total edit distance ascending. |

**Deterministic tie-breaking:** Within identical `(tier, subRank, distance)`, results sort strictly by lowercase `name` ascending, then unique `companyNumber` ascending. **Company status (`Active` vs `Strike Off`) never overrides search relevance.**

---

## Dataset Structure & Processing Pipeline

The original [companies.csv](./companies.csv) (kept unmodified in the repository root as the single source of truth) contains **600 fictional Indian companies** across **7 columns**:

`company_number`, `name`, `old_name`, `state`, `incorporated`, `status`, `paid_up_capital_inr`

### Key Dataset Characteristics Found During Phase 1 Audit
- **600 unique 21-char CINs** (506 `PTC` Private Limited, 94 `PLC` Public Limited; all unlisted `U`).
- **90 records (15%)** contain a single `old_name` string (35 use `Pvt Ltd`, 42 use `Private Limited`, 13 use `Limited`).
- **132 exact duplicate current-name groups** (308 of 600 rows, 51.3%), including **28 same-state groups** and **8 identical `name + state + status` groups**.
- **20 names use `(India)` brackets**, creating **7 normalized collisions** (`138` normalized duplicate groups).
- **53 of 90 `old_name` entries** collide with another company's current `name`.
- **5 duplicate `old_name` groups** (e.g., 3 companies previously named `Rangoliya Steels Private Limited`).
- **10 states**, **4 statuses** (`Active`: 339, `Amalgamated`: 91, `Strike Off`: 85, `Under Liquidation`: 85), incorporation dates `1985-01-05` to `2024-12-17`, paid-up capital `₹2 L` to `₹4.99 Cr`.

### Automated Preprocessing (`scripts/build-data.mjs`)
Runs automatically on `predev`, `prebuild`, and `pretest` (and manually via `npm run data`):
1. Parses `companies.csv` using an RFC-4180 parser (handles quotes, escaped quotes, CRLF/LF, UTF-8 BOM).
2. Validates required columns, unique CINs, and numeric paid-up capital.
3. Derives `companyType` (`Private Limited` / `Public Limited`), `incorporationYear`, and duplicate counts (`exactNameCount`, `normalizedNameCount`, `sameStateExactNameCount`) without merging or discarding any row.
4. Outputs `public/data/companies.json`, served statically by Vite and Vercel.

---

## Local Setup & Commands

### Prerequisites
- **Node.js** `>= 22.12` (tested on `v26.15.1` LTS)
- **npm** `>= 10` (tested on `11.21.3`)

### Installation
```bash
git clone <your-github-repo-url>
cd CorpIQ
npm install
```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run data` | Regenerates `public/data/companies.json` from `companies.csv`. |
| `npm run dev` | Runs `predev` data generation and starts Vite dev server. |
| `npm test` | Runs `pretest` data generation and executes the Vitest suite (55 tests). |
| `npm run typecheck` | Runs strict TypeScript check (`tsc --noEmit`). |
| `npm run build` | Runs `prebuild` data generation, `tsc -b`, and Vite production build into `dist/`. |
| `npm run preview` | Serves the production `dist/` build locally for verification. |
| `npm audit` | Audits dependencies for known vulnerabilities. |

---

## Project Structure

```text
CorpIQ/
├── companies.csv                  # Original supplied dataset (untouched)
├── scripts/
│   └── build-data.mjs             # RFC-4180 CSV validator & JSON generator
├── public/
│   └── data/
│       └── companies.json         # Generated 600-record dataset
├── src/
│   ├── types/company.ts           # Core domain & search result types
│   ├── lib/
│   │   ├── normalize.ts           # Name/CIN normalization & query guardrails
│   │   ├── fuzzy.ts               # Restricted Damerau-Levenshtein distance
│   │   ├── search.ts              # 6-tier ranked search engine + metadata + suggestions
│   │   ├── highlight.ts           # Pure regex-free <mark> segment builder
│   │   ├── format.ts              # INR Cr/L formatting & date helpers
│   │   ├── loadDataset.ts         # Fetch + schema validator for companies.json
│   │   ├── urlState.ts            # URL param parsing, canonicalization & history sync
│   │   └── recentSearches.ts      # sessionStorage-safe recent search helpers
│   ├── hooks/
│   │   ├── useCompanies.ts        # Async loading, error, and retry hook
│   │   └── useRecentSearches.ts   # Session recent search state hook
│   ├── components/
│   │   ├── Header.tsx             # CorpIQ brand mark, tagline, entity stats
│   │   ├── SearchBar.tsx          # Keyboard-friendly search ('/', Enter, Esc)
│   │   ├── RecentSearches.tsx     # Session recent query chips + clear
│   │   ├── FilterBar.tsx          # Live count, State/Status filters, active chips
│   │   ├── FilterSelect.tsx       # Accessible custom listbox dropdown
│   │   ├── HighlightedText.tsx    # Semantic <mark> & typo-underline renderer
│   │   ├── CompanyCard.tsx        # Disambiguated company card + CIN copy
│   │   ├── CompanyList.tsx        # Paginated list (25 per page)
│   │   └── StatusStates.tsx       # Loading, Error/Retry, Initial hints, No results
│   ├── App.tsx                    # Main composition & URL/history orchestration
│   ├── main.tsx
│   └── index.css                  # Tailwind v4 tokens & reduced-motion rules
├── tests/
│   ├── search.test.ts             # 6-tier ranking, fuzzy, normalization, filters (21)
│   ├── ux.test.ts                 # URL sync, Back/Forward, sessionStorage (10)
│   ├── highlight.test.ts          # <mark>, XSS/regex safety, SSR, perf (13)
│   └── resilience.test.ts         # HTTP/JSON/retry, 53 collisions, sparse cards (11)
├── ai-chats/                      # Authentic AI development conversation exports
├── docs/screenshots/              # Verified desktop & mobile screenshots
├── vercel.json                    # Vercel Vite build, headers & SPA rewrites
└── package.json
```

---

## Quality & Security Snapshot

- **Tests**: `55 / 55` passing across `4` Vitest test files (`search`, `ux`, `highlight`, `resilience`).
- **TypeScript**: `tsc --noEmit` — `0` errors (`strict: true`).
- **Dependencies**: `npm audit` — **`0 vulnerabilities`** across production and dev dependencies.
- **Security**: Zero `dangerouslySetInnerHTML`, `.innerHTML`, `eval()`, or dynamic regex creation from user input; `vercel.json` sets `nosniff`, `DENY`, and `strict-origin-when-cross-origin`.
- **Performance**: Production JS bundle `282.91 kB` (`85.81 kB` gzip); 100 full searches across 600 companies complete in `~100ms` total.

---

## Known Limitations

- **Frontend-only fictional dataset**: All 600 records come solely from the supplied `companies.csv` (no live MCA API integration, no backend).
- **Single former name**: The CSV stores at most one `old_name` per entity with no effective rename date or multi-hop history.
- **No address/director metadata**: Columns absent from `companies.csv` are never fabricated.
- **Restricted Damerau-Levenshtein**: Uses Optimal String Alignment (sufficient at `maxDistance ≤ 2` on corporate names).
- **Client-side dataset fetch**: Live HTTP 500 error/retry behavior is verified via automated unit tests (`tests/resilience.test.ts`); automated browser webview QA tested all other interactive flows.

---

## Attribution & License

- Built for the **FileSure take-home assignment** using the supplied fictional `companies.csv`.
- No third-party animated UI component libraries (such as Componentry or Framer Motion) were copied or installed; all UI components were written cleanly for CorpIQ.
- Icons provided by [Lucide](https://lucide.dev/). Fonts: [Inter](https://fonts.google.com/specimen/Inter) and [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono).


## 🚀 Live Demo
https://corpiq-platform.vercel.app/