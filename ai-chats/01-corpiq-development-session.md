# CorpIQ — Complete Development Session Transcript

> Authentic export of the AI-assisted engineering session used to inspect the dataset, design the architecture, implement Phases 1–6, audit Componentry, and run testing/refinement.
> Machine-specific user-home absolute paths were redacted for privacy before committing to a public repository. Intermediate tool-call execution logs are omitted for readability.

**Messages exported:** 26  
**Scope:** Phase 1 (Dataset & Architecture) → Phase 2 (Search Engine) → Phase 3 (Main Interface) → Phase 4 (Advanced UX) → Componentry Evaluation → Phase 5 (Testing & Refinement) → Phase 6 (Deployment & Submission)

---

## 1. User — `2026-12-29 12:40:54 UTC`

# Project: CorpIQ — Intelligent Indian Company Search

Act as a senior full-stack engineer and product designer. We are building **CorpIQ**, a premium, production-ready Indian Company Search Platform for the FileSure take-home assignment.

The assignment provides a CSV containing approximately 600 fictional Indian companies. Users should be able to find companies using current names, previous names, company numbers and misspelled queries.

## 1. First: Inspect and Plan

Before writing code:

- Inspect the existing project directory and understand its structure.
- Locate and inspect the provided companies CSV.
- Identify all columns, data types, missing values, duplicate company names, previous-name formats, state values and company statuses.
- Identify deliberate edge cases in the dataset.
- Propose the architecture and implementation strategy.
- Divide the project into logical phases with clear deliverables.
- Identify potential technical risks.

Do not assume column names or data formats. Base all implementation decisions on the actual dataset.

## 2. Technology Stack

Use the following unless the existing project has a strong reason to differ:

- React
- TypeScript
- Vite
- Tailwind CSS
- Fuse.js or a custom lightweight fuzzy-search implementation
- CSV processing with a suitable lightweight parser
- Lucide icons
- Git and GitHub
- Vercel for deployment

Keep the application frontend-only. With approximately 600 records, client-side searching is sufficient. Avoid unnecessary backend infrastructure.

## 3. Core Search Engine

Build an intelligent search system with:

**Search capabilities:**
- Current company name.
- Previous/former company names.
- CIN/company registration number.
- Partial company number.
- Misspelled company names.
- Different word orders and abbreviations.

**Name normalisation:**
- Case-insensitive matching.
- Remove unnecessary punctuation and extra spaces.
- Normalise Pvt Ltd, Private Limited, Ltd and Limited.
- Handle brackets and common company-name variations.
- Prese
<truncated 4148 bytes>
rt failures and fixes.
- Identify remaining work.
- Wait for my approval before proceeding to the next phase.

## 11. Important Instructions

- Build a real, functional application, not a static mockup.
- Do not use fabricated company records.
- Do not silently discard CSV records.
- Do not overwrite existing work without inspecting it.
- Keep the code modular and maintainable.
- Do not introduce unnecessary dependencies.
- Prioritise search correctness and professional presentation.
- Keep the application lightweight and fast.
- Make reasonable implementation decisions independently, but explain major trade-offs.
- If you encounter ambiguity in the dataset, report it instead of guessing.

**Start with Phase 1 only. Inspect the project and dataset, report your findings, propose the architecture and wait for my approval before implementing Phase 2.** ### Dataset Location — Important

I have already downloaded the original `companies.csv` file and placed it inside the existing `CorpIQ` project root folder.

Expected location:

`CorpIQ/companies.csv`

Instructions:
- Use this existing CSV as the single source of truth.
- Do not download another copy or create a replacement dataset.
- Inspect the actual file and its columns before implementation.
- Read and process all company records.
- Do not modify or overwrite the original CSV.
- If preprocessing is required, generate a separate processed JSON file in the appropriate project directory.
- Ensure the application loads the processed data correctly in production after deployment.
- Keep the original CSV in the repository unless there is a strong technical reason not to.

---

## 2. Assistant — `2026-12-29 12:41:36 UTC`

## Phase 1 — Dataset & Architecture Report

**Objectives:** Inspect the existing workspace and `companies.csv`, audit schema/quality/edge cases, define the architecture and search-engine strategy, and surface risks before writing application code.

---

### 1. Workspace & Environment Inspection

- **Directory (`w:/Ayoo/CorpIQ`)**: Currently contains only [companies.csv](file:///./companies.csv) (`61,117` bytes). No source files, `package.json`, or Git repository exist yet.
- **Installed tooling**:
  - `git` `2.51.0.windows.2` — available
  - `python` `3.13.7` — available
  - **`node` / `npm` — not found on `PATH`** (nor in standard install paths such as `Program Files\nodejs`, `nvm`, `fnm`, `volta`, or `scoop`). `winget` is available. Node.js (LTS) will need to be installed before scaffolding Vite/React/TypeScript in Phase 2.

---

### 2. Dataset Profile (`companies.csv`)

- **File format**: UTF-8 (no BOM), LF line endings (601 newlines with trailing newline), 0 non-ASCII bytes, 0 ragged rows.
- **Dimensions**: `600` records × `7` columns (1 header row + 600 data rows).
- **Exact duplicate full rows**: `0`.
- **Single source of truth**: [companies.csv](file:///./companies.csv) was inspected read-only and remains untouched.

#### Columns & Data Quality

| Column | Type | Empty / Missing | Whitespace Issues | Notes / Range |
| :--- | :--- | :---: | :---: | :--- |
| `company_number` | `string` (21-char CIN) | 0 | 0 | 600 unique; 100% match `^[UL]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$`. All unlisted (`U`); `PTC`: 506, `PLC`: 94. Last 6 digits step by `+137` (`100000`–`182063`). |
| `name` | `string` | 0 | 0 | 424 unique exact names; 417 unique normalized. Always spells out `Private Limited` (506) or `Limited` (94). No `Pvt`, `Ltd`, `.`, `-`, or `&`. 20 names use `(India)` brackets. |
| `old_name` | `string` | 510 (85%) | 0 | 90 populated (15%). Single plain string per row; no delimiters (`;`, `|`, `/`, `,`), no brackets, no `fka`/`formerly`. Uses `Pvt Ltd` (35), `Private Limited` (42), 
<truncated 13747 bytes>
than` at edit distance 3). | Use Damerau-Levenshtein capped strictly at distance ≤ 2 for words of length ≥ 6 (≤ 1 for 3–5, exact for ≤ 2). |
| **Former name outranking current name** | 53/90 `old_name` entries collide with another company's current name. | Enforce strict integer rank tiers in `search.ts` so exact current name (tier 2) always precedes exact former name (tier 3), and current prefix/word/fuzzy matches always outrank former equivalents. |
| **Duplicate confusion in UI** | 51.3% of rows share an exact current name; 8 pairs share name + state + status. | Prominently show CIN, incorporation date, paid-up capital, `old_name` (when present), and an explicit duplicate-entity badge with count. |
| **Very long or adversarial queries** | Slow Levenshtein matrix or blank results. | Cap processed query length / token count cleanly, short-circuit non-matching lengths (`|len(a) - len(b)| > maxDist`), and escape all rendering safely. |
| **Data drift between CSV and JSON** | App could load stale records if CSV changes. | Wire `predev` and `prebuild` scripts to regenerate `public/data/companies.json` from `companies.csv`. |
| **Vercel SPA/static asset routing** | Direct links with query params or `/data/companies.json` failing. | Use relative-safe Vite base path `/`, test `vite preview` before deploy, keep JSON inside `public/data/`. |

---

### Ready for Approval

Please confirm if you'd like to proceed with **Phase 2 — Search Engine** with these defaults:
1. Install **Node.js LTS** (if you don't already have a preferred version/manager).
2. Display **`paid_up_capital_inr`** formatted in Indian units (`₹1.42 Cr` / `₹6.00 L`) on company cards to help distinguish the 8 identical `name + state + status` pairs.
3. Use a **custom lightweight TypeScript search engine** (with Damerau-Levenshtein) instead of Fuse.js for deterministic 6-tier ranking and explainability.
4. Keep `companies.csv` untouched in the root and generate `public/data/companies.json` via `scripts/build-data.mjs` on `predev`/`prebuild`.

---

## 3. User — `2026-12-29 12:43:44 UTC`

Phase 1 is reviewed and approved. Proceed with Phase 2 — Search Engine.

I approve the following decisions:

1. Install Node.js LTS and verify Node/npm availability before scaffolding.
2. Display paid-up capital, formatted in Indian currency units, in the company results.
3. Implement a custom TypeScript search engine using Damerau-Levenshtein distance instead of relying entirely on Fuse.js.
4. Keep the original companies.csv untouched in the project root.
5. Generate public/data/companies.json through scripts/build-data.mjs, automatically during development and production builds.

Additional requirements:

- Preserve all 600 original company records.
- Implement the six-tier deterministic ranking described in Phase 1.
- Ensure exact current-name matches outrank former-name matches.
- Never allow fuzzy matches to outrank exact or stronger matches.
- Handle transposed characters and word-order variations.
- Use deterministic tie-breaking within each ranking tier. Do not let company status override search relevance.
- Preserve duplicate company entities instead of merging them.
- Include match explanations in the search engine response.
- Write initial automated tests using the actual dataset.

Complete Phase 2 only. Run the relevant tests, verify the search engine against the identified dataset edge cases, report all files created or modified, and explain any failures or limitations.

Do not start Phase 3 until I review and approve Phase 2.

---

## 4. Assistant — `2026-12-29 12:45:37 UTC`

Node.js LTS (`v26.15.1`, npm `11.21.3`) is installed and verified. All Phase 2 config, data-build, search-engine, formatter, and test files have been written, and `npm install` is currently running in the background. I'll proceed with generating `public/data/companies.json` and running verification as soon as it finishes.

---

## 5. Assistant — `2026-12-29 12:46:40 UTC`

## Phase 2 — Search Engine Complete

**Objectives delivered:** Installed Node.js LTS, scaffolded the Vite + React + TypeScript + Tailwind + Vitest workspace, built the automated CSV-to-JSON pipeline keeping `companies.csv` untouched, implemented the custom 6-tier deterministic search engine with Damerau-Levenshtein matching and explainability, and verified it with automated tests against the actual 600-company dataset.

---

### 1. Environment & Verification

- **Node.js LTS**: Installed `v26.15.1` (`npm 11.21.3`) via `winget`. (The current shell needed `C:\Program Files\nodejs` prepended to `PATH`; new terminals pick it up automatically.)
- **Source CSV intact**: [companies.csv](file:///./companies.csv) remains untouched (`61,117` bytes, original timestamp).
- **Commands executed & results**:
  - `node scripts/build-data.mjs` (runs automatically on `predev`, `prebuild`, `pretest`): generated `public/data/companies.json` with **600 companies**, **90 with former names**, **132 exact duplicate name groups** (**138 normalized**).
  - `npm test` (`vitest run`): **21 / 21 passed** (`37ms`).
  - `npm run typecheck` (`tsc --noEmit`): **passed** with 0 errors.
  - `npm run build` (`tsc -b && vite build`): **passed** in `533ms` (`dist/` built cleanly).

---

### 2. Files Created

| File | Purpose |
| :--- | :--- |
| [package.json](file:///./package.json) | Vite, React 19, TypeScript, Tailwind CSS v4, Lucide icons, Vitest, and `predev`/`prebuild`/`pretest` data hooks. |
| [tsconfig.json](file:///./tsconfig.json) | Strict TypeScript config covering `src` and `tests`. |
| [vite.config.ts](file:///./vite.config.ts) | Vite + React + Tailwind v4 + Vitest (`node` env) configuration. |
| [index.html](file:///./index.html) | Base HTML shell with CorpIQ title. |
| [src/index.css](file:///./src/index.css) | Tailwind CSS v4 entry point. |
| [src/main.tsx](file:///./src/main.tsx) | React mount point. |
| [src/App.tsx](file:///./sr
<truncated 3312 bytes>
er caps edit distance at `≤ 2`, unrelated brands never bleed into each other.

---

### 4. Issues Caught & Fixed During Testing

The initial test run had **4 failures (17/21 passed)**; all were resolved and re-verified to **21/21 passing**:

1. **Spaced CIN input (`"u63241up2023 ptc-100000"`)**: `prepareQuery` previously cleared `cinCandidate` whenever whitespace was present, breaking exact/partial lookup on pasted CINs with accidental spaces. Updated [normalize.ts](file:///./src/lib/normalize.ts) to allow spaces/hyphens inside CIN-safe inputs containing digits (while still blocking word queries like `"man than"` from matching CIN substrings).
2. **Test expectation on non-adjacent swaps**: `mahntan` ↔ `manthan` and `devrgii` ↔ `devgiri` are 2-step moves (`distance = 2`), whereas true adjacent transpositions `manhtan` ↔ `manthan`, `kavreiya` ↔ `kaveriya`, and `devigri` ↔ `devgiri` are `distance = 1`. Updated assertions to test both true adjacent (`1`) and multi-step (`2`) transpositions.
3. **Deterministic tie-break fixture**: Switched the status-neutrality assertion from `Chandika Textiles Private Limited` (whose lowest CIN happened to be `Active`) to `Parvatiya Trading Private Limited` (whose lowest CIN is `Strike Off`, proving non-Active stays first).

---

### 5. Known Limitations & Remaining Work

- `npm install` reported **3 vulnerabilities** (1 moderate, 2 critical) and an npm notice that `esbuild@0.25.12` postinstall isn't covered by `allowScripts`; builds and tests both pass, and we should review `npm audit` before Phase 6 deployment.
- Restricted Damerau-Levenshtein (Optimal String Alignment) is used instead of full unconstrained Damerau-Levenshtein; at `maxDistance ≤ 2` on corporate names, this has no practical impact on recall.
- No UI components, filters, URL sync, or recent searches have been built yet — those belong to **Phase 3 (Main Interface)** and **Phase 4 (Advanced UX)**.

---

**Phase 2 is ready for your review.** Shall I proceed to **Phase 3 — Main Interface**?

---

## 6. User — `2026-12-29 12:47:41 UTC`

Phase 2 is reviewed and approved. Proceed to **Phase 3 — Main Interface**.

Build the main CorpIQ search experience using the existing architecture, search engine, types, formatting utilities, and generated dataset. Do not rewrite or replace the Phase 2 search implementation unless a genuine bug requires it.

### Product and visual direction

CorpIQ — *Corporate intelligence. Simplified.*

Create a premium, enterprise-grade company search portal. It should feel like a polished commercial product, not a generic student dashboard.

- Clean white/light background.
- Deep navy typography with restrained blue and green accents.
- Refined typography, generous spacing, subtle borders and shadows.
- Consistent Lucide icons.
- Responsive desktop and mobile layouts.
- Avoid excessive gradients, animations, unnecessary decoration, and oversized dashboard cards.

### Main interface requirements

1. **Header**
   - CorpIQ brand and tagline.
   - Simple, professional navigation or supporting information where useful.

2. **Search area**
   - Prominent search input.
   - Search by current company name, former name, or CIN.
   - Clear search control.
   - Helpful placeholder and concise guidance.
   - Keyboard-friendly interaction.

3. **Filters**
   - State filter populated from actual dataset values.
   - Company status filter populated from actual dataset values.
   - Clear filters action.
   - Show active filters clearly.

4. **Results**
   Each company result should display:
   - Current company name.
   - CIN/company number.
   - State.
   - Company status.
   - Incorporation date or year.
   - Company type (Private/Public).
   - Paid-up capital in Indian currency format.
   - Former name, when available.
   - Duplicate-name indicator/count when applicable.
   - Search match explanation where relevant.

   Duplicate companies must remain separate results. Make similar companies easy to distinguish.

5. **Result states**
   - Initial/empty search state.
   - Loading state while data is being fetched.
   - Search results with result count.
   - No-results state with useful suggestions and a clear-filters action.
   - Data-loading error state with retry.

6. **Quality**
   - Preserve search ranking from Phase 2.
   - Filters must not change relevance ordering.
   - Avoid unnecessary rerenders and expensive calculations.
   - Ensure all controls are accessible and usable on mobile.
   - Do not invent company information absent from the CSV.

### Implementation instructions

- Reuse the existing `useCompanies`/search architecture if already present; otherwise implement a clean data-loading layer.
- Keep components modular and maintainable.
- Do not add unnecessary dependencies.
- Keep the original `companies.csv` untouched.
- Do not start Phase 4 features yet.

### Verification and handoff

After implementation:
- Run tests, typecheck, and production build.
- Test searches for current names, former names, CINs, spelling mistakes, and duplicate company names.
- Verify state/status filters and their interaction with search.
- Check desktop and mobile layouts.
- Report files created/modified, tests performed, and any remaining issues.
- Provide a concise explanation of the component structure and key design decisions.

**Complete Phase 3 only. Do not begin Phase 4 until I review and approve the result.**

---

## 7. Assistant — `2026-12-29 12:49:03 UTC`

The Phase 3 interface is built, passes all 21 tests, typechecks cleanly, and builds into `dist/`. I've launched a browser verification pass on the preview server (`http://127.0.0.1:4173/`) to test searches, ranking, duplicates, filters, empty/suggestion states, and desktop/mobile layouts. I'll share the results once it completes.

---

## 8. Assistant — `2026-12-29 12:50:51 UTC`

I've polished the filter `<select>` styling (custom Lucide chevron and centered alignment), tightened the mobile header spacing, and adjusted search-input padding, then rebuilt and re-verified (`21/21` tests passing, clean typecheck and build). Running a quick reload check on mobile before wrapping up Phase 3.

---

## 9. Assistant — `2026-12-29 12:51:54 UTC`

I replaced the native `<select>` elements with a custom accessible `FilterSelect` listbox component (`src/components/FilterSelect.tsx`) to eliminate the cross-browser double-arrow and vertical-alignment quirk. The rebuild and tests pass (`21/21`), and I'm verifying the updated dropdowns on mobile and desktop.

---

## 10. Assistant — `2026-12-29 12:52:52 UTC`

## Phase 3 — Main Interface Complete

**Objectives delivered:** Built the enterprise CorpIQ search interface using the untouched Phase 2 search engine, types, formatters, and generated dataset (`public/data/companies.json`). No Phase 4 features (URL persistence, session recent searches) were started, no new dependencies were added, and [companies.csv](file:///./companies.csv) remains untouched (`61,117` bytes).

---

### 1. Files Created & Modified

| File | Action | Purpose |
| :--- | :---: | :--- |
| [index.html](file:///./index.html) | Modified | Loaded `Inter` + `JetBrains Mono` fonts, SVG favicon, and meta description. |
| [src/index.css](file:///./src/index.css) | Modified | Defined CorpIQ deep-navy `@theme` tokens (`#0B1F3A`–`#1C3F6E`), base typography, pointer states, and `tabular-nums`. |
| [src/hooks/useCompanies.ts](file:///./src/hooks/useCompanies.ts) | Created | Async loader for `/data/companies.json` with `AbortController`, shape validation, loading/error states, and `retry()`. |
| [src/components/Header.tsx](file:///./src/components/Header.tsx) | Created | Sticky enterprise header with CorpIQ brand mark, tagline (*Corporate intelligence. Simplified.*), and live entity/state pill. |
| [src/components/SearchBar.tsx](file:///./src/components/SearchBar.tsx) | Created | Prominent accessible search input with clear (`×`) button, `/` focus shortcut, `Esc` clear shortcut, and truncation notice. |
| [src/components/FilterSelect.tsx](file:///./src/components/FilterSelect.tsx) | Created | Accessible custom dropdown (`aria-haspopup="listbox"`, keyboard nav, click-outside close) replacing native `<select>`. |
| [src/components/FilterBar.tsx](file:///./src/components/FilterBar.tsx) | Created | Live result count, State & Status filters populated from dataset metadata, Clear button, and removable active filter chips. |
| [src/components/CompanyCard.tsx](file:///./src/components/CompanyCard.tsx)
<truncated 3034 bytes>
atch`).
  - **Duplicates** (`Manthan Logistics Private Limited`): All 5 exact duplicate entities rendered separately with `Duplicate name · 5 entities` (and `(2 in Telangana)`), distinct CINs, incorporation dates, and formatted capital (`₹4.29 Cr`, `₹6 L`, etc.).
  - **Exact CIN** (`U63241UP2023PTC100000`): 1 result (`Exact company number match`, `Strike Off`, `Private Limited`, `₹1.42 Cr`).
  - **Typo tolerance** (`Kavreiya Chemcals`): 5 `Kaveriya Chemicals` entities with `Similar name match (kavreiya → kaveriya, chemcals → chemicals)` plus 1 former-name match.
  - **Filters & empty filtered state**: `U63241UP2023PTC100000` + `Kerala` showed `No results match your active filters` with `Clear filters`; clearing restored the match. `Manthan Logistics Private Limited` + `Active` narrowed to `4 of 6 matching entities`. Mobile dropdown selection (`Karnataka`) updated count to `62 of 600 registered companies` with active chip `State: Karnataka`.
  - **Unmatched query & suggestions** (`Manthannnn`): Rendered `Did you mean: Manthan`; clicking updated the search and displayed results.
  - **Clear search** (`×`): Returned to `600 registered companies`.
  - **Mobile (`390×844`)**: Verified full tagline without truncation, zero horizontal overflow, clean 2-column card metadata stacking, and properly centered `FilterSelect` dropdowns with a single chevron.
- **Note**: The preview server started for QA has been stopped cleanly.

---

### 4. Remaining Work (for Phase 4+)

- **Phase 4 — Advanced UX**: URL query-parameter sync (`?q=...&state=...&status=...`), session-scoped recent searches, enhanced empty/suggestion interactions, and any keyboard navigation polish.
- **Phase 5 — Testing & Refinement**: Expand automated tests for `useCompanies`, `FilterSelect`/UI interactions, and additional edge cases.
- **Phase 6 — Deployment & Submission**: Review `npm audit`, initialize Git/GitHub, deploy to Vercel, and write README.

---

**Phase 3 is ready for your review.** Shall I proceed to **Phase 4 — Advanced UX**?

---

## 11. User — `2026-12-29 12:56:12 UTC`

Phase 3 has been reviewed and approved. Proceed to **Phase 4 — Advanced UX**.

Build on the existing CorpIQ interface. Preserve the current visual design, search engine, ranking behaviour, dataset, and responsive layout. Do not rewrite working Phase 2 or Phase 3 functionality.

### 1. URL query-parameter synchronisation

Implement shareable and refresh-persistent search URLs.

Support:
- `q` — search query
- `state` — selected state
- `status` — selected company status

Expected behaviour:
- Updating search or filters updates the URL without a full page reload.
- Opening a URL with parameters restores the corresponding search and filters.
- Refreshing the page preserves the current search.
- Clearing search and filters removes the relevant parameters.
- Browser Back and Forward restore previous search/filter states.
- Handle invalid or unknown parameter values gracefully.

Example:
`/?q=manthan&state=Telangana&status=Active`

### 2. Recent searches

Implement session-scoped recent searches.

Requirements:
- Store recent search queries in `sessionStorage`.
- Show recent searches in an appropriate location near the search area.
- Clicking a recent search restores that query.
- Avoid duplicate entries.
- Keep a sensible limit (maximum 5–8).
- Provide a clear recent searches action.
- Do not store sensitive or unnecessary company data.

### 3. Search experience improvements

Improve the experience without adding unnecessary complexity:
- Make example searches useful and ensure they work against the actual dataset.
- Improve the interaction between recent searches, suggestions, and the search input.
- Ensure the no-results state gives useful next steps.
- Preserve the existing typo correction and search explanation behaviour.
- Ensure clearing search and filters behaves consistently.

### 4. Keyboard and accessibility polish

Review and improve:
- `/` focuses the search input when the user is not typing in another input.
- `Escape` clears or dismisses the appropriate UI.
- Filter dropdowns support keyboard navigation, Enter, Escape, and correct focus handling.
- Visible focus indicators.
- Appropriate ARIA roles, labels, and screen-reader announcements for changing result counts.
- Logical tab order and usable touch targets.

### 5. Performance and implementation quality

- Avoid unnecessary dependencies.
- Avoid unnecessary state duplication.
- Keep URL and application state synchronised without update loops.
- Handle malformed URL parameters and unavailable browser storage safely.
- Preserve existing ranking and filter behaviour.

### Verification and handoff

After implementation:
1. Run all existing tests, typecheck, and production build.
2. Add tests for URL synchronisation, browser history, session recent searches, and invalid parameters.
3. Verify refresh, Back, Forward, and direct URL access.
4. Verify keyboard interactions on desktop and touch interactions on mobile.
5. Report files created/modified, tests performed, and known limitations.

**Complete Phase 4 only. Do not start Phase 5 until I review and approve the result.**

---

## 12. Assistant — `2026-12-29 12:57:27 UTC`

Phase 4 is implemented and passes `31/31` automated tests (`search.test.ts` + new `ux.test.ts`), typecheck, and production build. I'm running live browser QA on `http://127.0.0.1:4173/` to verify direct URL access, refresh persistence, invalid-parameter sanitization, Back/Forward history, session recent searches, keyboard navigation, and mobile layout.

---

## 13. Assistant — `2026-12-29 12:59:53 UTC`

Browser QA passed URL access, refresh persistence, invalid-parameter sanitization, canonicalization, Back/Forward history, session recent searches, and mobile layout, and surfaced two keyboard edge cases (`/` shortcut insertion and `FilterSelect` `Enter` close). I've patched both, rebuilt (`31/31` tests passing), and am re-verifying those two keyboard flows live.

---

## 14. Assistant — `2026-12-29 13:00:59 UTC`

I've rebuilt (`index-DXVmIUtb.js`) with explicit keyboard guards (`justFocusedBySlashRef` for the `/` focus shortcut, plus `onKeyUp` `preventDefault` and `e.detail === 0` suppression for synthetic `Enter`/`Space` clicks on `FilterSelect`). Re-verifying both keyboard flows live now.

---

## 15. Assistant — `2026-12-29 13:01:24 UTC`

## Phase 4 — Advanced UX Complete

**Objectives delivered:** Added shareable/refresh-persistent URL query-parameter sync (`?q=&state=&status=`) with browser Back/Forward history support, session-scoped recent searches in `sessionStorage`, keyboard/accessibility polish, and automated Phase 4 tests—while preserving the Phase 2 search engine, ranking, Phase 3 visual design, and untouched [companies.csv](file:///./companies.csv) (`61,117` bytes).

---

### 1. Files Created & Modified

| File | Action | Purpose |
| :--- | :---: | :--- |
| [src/lib/urlState.ts](file:///./src/lib/urlState.ts) | Created | Pure URL parsing, case-insensitive canonicalization against dataset values, invalid parameter reporting, clean serialization, and loop-free `pushState`/`replaceState` sync. |
| [src/lib/recentSearches.ts](file:///./src/lib/recentSearches.ts) | Created | Pure `sessionStorage`-safe helpers (`MAX_RECENT_SEARCHES = 6`, case-insensitive deduplication, move-to-front, length/punctuation sanitization, corrupt-JSON & unavailable-storage safety). |
| [src/hooks/useRecentSearches.ts](file:///./src/hooks/useRecentSearches.ts) | Created | Thin React hook managing session-scoped recent query strings (no company records stored). |
| [src/components/RecentSearches.tsx](file:///./src/components/RecentSearches.tsx) | Created | Compact `Recent:` chip bar below the search box with active-query highlight and `Clear` button. |
| [src/components/SearchBar.tsx](file:///./src/components/SearchBar.tsx) | Modified | Added `Enter` commit (`onCommit`), `Escape` clear-or-blur behavior, capture-phase `/` shortcut listener, and `justFocusedBySlashRef` guard preventing `/` from being inserted on focus. |
| [src/components/FilterSelect.tsx](file:///./src/components/FilterSelect.tsx) | Modified | Added `Home`/`End` keyboard navigation, `scrollIntoView` on highlighted option, `onKeyUp` `preventDefault`, and `e.detail === 0` synthetic-click suppression so `Enter`
<truncated 2064 bytes>
 parameters** (`?q=kaveriya&state=Atlantis&status=Dormant`): Displayed dismissible amber notice (`Ignored unrecognized URL filters: state="Atlantis", status="Dormant".`), sanitized URL to `/?q=kaveriya`, and rendered results cleanly.
  - **Canonicalization** (`?q=bluepeak&state=karnataka&status=active`): Canonicalized URL to `/?q=bluepeak&state=Karnataka&status=Active` and updated dropdowns/results.
  - **Browser Back / Forward**: Stepped cleanly through `Rangoliya Steels Pvt Ltd` → `state=Gujarat` → `state=Gujarat&status=Active`, back twice, and forward once without loops.
  - **Recent searches (`sessionStorage`)**: Verified deduplication, persistence across `reload()`, click-to-restore, and `Clear` button removal.
  - **Keyboard navigation (re-verified after fixing 2 QA findings)**:
    1. Pressing `/` when unfocused focuses `#corpiq-search` with `value === ""` (no stray `/` inserted).
    2. `Escape` inside `#corpiq-search` clears the query cleanly.
    3. `FilterSelect`: `ArrowDown` → `End` → `Home` → `ArrowDown` → `Enter` selects `"Delhi"` and immediately closes the listbox (`aria-expanded="false"`, listbox count `0`); a subsequent mouse click reopens it cleanly.
  - **Mobile (`390×844`)**: Verified `Recent:` bar, active filter chip, custom dropdowns, and cards with zero horizontal overflow.
- Preview server started for QA has been stopped cleanly.

---

### 3. Known Limitations

- `npm audit` findings from the initial `npm install` (3 notices: 1 moderate, 2 critical) have not yet been audited/addressed — scheduled for review before Phase 6 deployment.
- `tests/ux.test.ts` tests the pure URL and recent-search helpers in Node; React component integration tests (jsdom/Testing Library) can be evaluated in Phase 5 if desired.
- One harmless unused state-tracking ref (`skipNextAutoUrlSyncRef`) remains in [src/App.tsx](file:///./src/App.tsx) and can be tidied during Phase 5 refinement.

---

**Phase 4 is ready for your review.** Shall I proceed to **Phase 5 — Testing and Refinement**?

---

## 16. User — `2026-12-29 13:02:24 UTC`

Review Componentry (https://componentry.dev/) for potential UI enhancements to CorpIQ.

Do not redesign the existing interface.

Evaluate these three ideas:

1. Annotated Text for highlighting matched company-name words and typo corrections.
2. Hover Transition for subtle company-card interactions.
3. Restrained text transitions, only if they genuinely improve the search experience.

Inspect the actual component source, dependencies, accessibility, licensing, reduced-motion support, and compatibility with our existing React + TypeScript + Tailwind CSS v4 setup.

Prefer copying and adapting only the necessary source code rather than installing unnecessary dependencies.

Maintain CorpIQ's premium enterprise visual identity: white surfaces, deep navy typography, restrained blue/green accents, and subtle interactions.

Do not add decorative animations, WebGL effects, or components that distract from searching companies.

First report which components are genuinely worth using and why. Wait for approval before implementing anything.

---

## 17. Assistant — `2026-12-29 13:03:20 UTC`

## Componentry (`componentry.dev`) Evaluation for CorpIQ

I inspected the actual source code in [`harshjdhv/componentry`](https://github.com/harshjdhv/componentry) (MIT License, Copyright 2026 Harsh Jadhav) and its registry manifests. No files in CorpIQ were modified.

---

### Compatibility & Licensing Baseline

- **License**: `MIT` — safe for personal and commercial use.
- **Stack compatibility**: React 19 + TypeScript + Tailwind CSS v4 compatible, though each component ships with Next.js `"use client"` and imports `cn` from `@workspace/ui/lib/utils` (requiring light adaptation if copied so we don't install `clsx`/`tailwind-merge`).
- **Overall fit**: Componentry is primarily designed for expressive landing pages and showcase portfolios. Its motion language is heavier and more decorative than an enterprise CA/legal search tool warrants.

---

### Evaluation of the Three Ideas

#### 1. `AnnotatedText` (`packages/ui/src/components/annotated-text.tsx`, 561 lines)
- **Dependencies**: Zero external packages (uses Web Animations API + `IntersectionObserver`).
- **Accessibility & reduced motion**: Properly marks SVG/span decorations `aria-hidden="true"`, checks `prefers-reduced-motion: reduce`, and listens for live `'change'` events to cancel active animations.
- **Why *not* to use it for search results**:
  - **Line-wrap caveat (confirmed in source)**: The component explicitly documents *"Kept on a single line so the drawing lines up."* Long Indian company names wrap onto 2+ lines at mobile widths (`390px`), causing stretched or misaligned SVG strokes.
  - **Visual tone mismatch**: Generates wobbly, hand-drawn strokes via a seeded random walk — appropriate for editorial landing pages, informal for legal/corporate entity verification.
  - **Live-search churn**: Spawning `IntersectionObserver` instances and Web Animations across 25+ re-rendered cards on every keystroke adds avoidable overhead.
- **Verdict**: **Skip for result cards.** (Only defensible as a one-off static accent in a marketing hero, which CorpIQ doe
<truncated 1593 bytes>
 dependency and animates text up from a hidden state, delaying instant reading during rapid search.
- **`TextRepel`** (`framer-motion` required): Cursor-avoiding letter physics — playful showcase effect with no search utility.
- **Verdict**: **Skip all three.**

---

### Summary Recommendation

| Idea / Component | Recommendation | Reason |
| :--- | :---: | :--- |
| `AnnotatedText` (Componentry) | **Do not adopt on cards** | Wobbly hand-drawn aesthetic, single-line constraint breaks on mobile wraps, observer overhead during live typing. |
| `HoverTransition` (Componentry) | **Do not adopt** | 3D tilt/blur/glare dual-layer swapper, DOM cloning, extra Tab stops, `min-h-64` bloat. |
| `TextMorph` / `KineticTextReveal` / `TextRepel` | **Do not adopt** | Gooey blur filters or require `framer-motion`; no UX benefit for search. |

#### What *IS* worth implementing instead (zero dependencies, pure CorpIQ fit)

1. **Crisp semantic `<HighlightedText>` (`<mark>` highlights)** — directly delivers the *utility* behind Idea #1 without Componentry's SVG caveats:
   - Highlights matched query words inside the **current name** (soft blue `#DBEAFE`, navy `#0B1F3A`), **former name** (soft amber `#FEF3C7` when matched via `old_name`), and **partial CIN** substrings (soft blue).
   - Marks **typo-corrected tokens** with a subtle dotted underline and tooltip (e.g., `Matched "kavreiya" → "kaveriya"`).
   - Wraps naturally across multiple lines on mobile, zero JS animation/observer overhead, full screen-reader clarity.
2. **Subtle pure-CSS card hover refinement** — a crisp hairline border/accent shift on `CompanyCard` with `motion-reduce:transition-none` (no tilt, no blur, no scaling).

---

### Waiting for Approval

Would you like me to:
1. **Proceed without adding any Componentry code**, and instead add the lightweight semantic `<HighlightedText>` + subtle pure-CSS card hover refinement during **Phase 5 — Testing and Refinement**?
2. Or skip highlighting entirely and move straight into **Phase 5 — Testing and Refinement**?

---

## 18. User — `2026-12-29 13:04:47 UTC`

Approved — proceed with Option 1.

Do not copy or install any Componentry components.

Implement the following lightweight improvements as part of Phase 5:

1. Create a reusable, semantic `HighlightedText` component using HTML `<mark>` elements.
2. Highlight actual matched current-company-name terms in soft blue.
3. Highlight former-name matches in soft amber.
4. Show typo corrections with a subtle dotted underline and an accessible explanation.
5. Support natural text wrapping, including long Indian company names on mobile.
6. Use actual `SearchResult` match metadata from the existing search engine. Do not independently infer matches.
7. Refine CompanyCard hover states using pure CSS only.
8. Respect `prefers-reduced-motion`.
9. Add tests for highlighting, escaping, multiple matches, and mobile-friendly wrapping behaviour where testable.
10. Add no new dependencies and preserve the existing design system.

After implementing these refinements, continue with the remaining Phase 5 security, search accuracy, accessibility, performance, and resilience checks.

Do not begin Phase 6. Provide the complete Phase 5 report for review.

---

## 19. Assistant — `2026-12-29 13:06:33 UTC`

Phase 5 highlighting, pure-CSS card hover, reduced-motion support, cleanup, tests (`44/44` passing), typecheck, build, and `npm audit` (`0` production vulnerabilities) are complete. I'm now running the live desktop and mobile browser QA pass on `http://127.0.0.1:4173/`.

---

## 20. Assistant — `2026-12-29 13:07:57 UTC`

Live QA confirmed current/former/CIN `<mark>` highlights and hover styling work cleanly, and caught a mobile badge overflow bug on long reason labels (`max-w-[300px]` pushed the card width past `390px`). I've fixed the badge wrapping (`max-w-full min-w-0 break-words`), added an SSR assertion verifying the `.sr-only` typo explanation inside `HighlightedText`, rebuilt (`44/44` tests passing), and am re-verifying mobile wrapping now.

---

## 21. Assistant — `2026-12-29 13:08:33 UTC`

## Phase 5 — Testing & Refinement Complete

**Objectives delivered:** Implemented lightweight semantic `<mark>` highlighting driven strictly by search-engine match metadata (zero Componentry code, zero new dependencies), refined pure-CSS card hover and `prefers-reduced-motion` support, cleaned up an unused ref in `App.tsx`, completed security/performance/audit checks, expanded automated tests to **44/44 passing**, and verified desktop & mobile rendering live (including fixing a mobile badge overflow bug). [companies.csv](file:///./companies.csv) remains untouched (`61,117` bytes).

---

### 1. Files Created & Modified

| File | Action | Purpose |
| :--- | :---: | :--- |
| [src/types/company.ts](file:///./src/types/company.ts) | Modified | Added `MatchedSpan` (`token`, `mode: 'exact' \| 'prefix' \| 'fuzzy'`, optional `queryToken`/`distance`) and `matchedCinTerm` directly to `SearchResult`. |
| [src/lib/search.ts](file:///./src/lib/search.ts) | Modified | Emits exact `matchedSpans` and `matchedCinTerm` across all 6 ranking tiers inside `evaluateCompany` and `matchAllTokensFuzzy` (UI never infers matches independently). |
| [src/lib/highlight.ts](file:///./src/lib/highlight.ts) | Created | Pure, regex-free character-range highlighter (`buildHighlightSegments`, `buildCinHighlightSegments`) with abbreviation mapping (`Pvt`/`Ltd`/`Corp`/`Co`/`Intl`), overlap merging, and verbatim character preservation. |
| [src/components/HighlightedText.tsx](file:///./src/components/HighlightedText.tsx) | Created | Memoized semantic `<mark>` components (`HighlightedText`, `HighlightedCin`): soft blue (`bg-blue-100/80`) for current names & CINs, soft amber (`bg-amber-100/90`) for former names, subtle dotted underline + `title` + `.sr-only` explanation for typo matches, and `box-decoration-clone` for natural mobile wrapping. |
| [src/components/CompanyCard.tsx](file:///./src/components/CompanyCard.tsx) | Modified | Wired `<HighlightedText>` / `<HighlightedC
<truncated 2259 bytes>
to the deployed app. Upgrading Vitest to a patched major version can be done optionally before/after Phase 6.

---

### 3. Live Browser QA & Fixes

Verified at `http://127.0.0.1:4173/` (`index-CN8HfN3V.js`, HTTP `200`, **zero console errors**):

- **Current, former & CIN `<mark>` highlights (`1280×800`)**: Confirmed soft-blue `<mark>` tokens on `Harbourly Electricals Private Limited`, soft-amber `<mark>` tokens on `Formerly:` matches (`Private`/`Pvt`, `Limited`/`Ltd`), soft-blue partial CIN highlight strictly on `U63241UP`, and dotted-underline typo highlights with `title` explanations on `Kavreiya Chemcals`.
- **Pure-CSS hover**: Confirmed left-edge navy accent (`hover:border-l-navy-800`) and whisper shadow with `motion-reduce:transition-none` (no tilt, blur, or scaling).
- **Screen-reader typo explanation**: Confirmed via `renderToStaticMarkup` in `tests/highlight.test.ts` that fuzzy `<mark>` renders `<span class="sr-only"> (matched from typo “kavreiya”)</span>` alongside the `title` attribute.
- **Mobile overflow bug caught & fixed (`390×844`)**:
  - Long explanation badges (`max-w-[300px] truncate`) initially pushed card width to `392.8px` on a `390px` viewport.
  - Replaced with `max-w-full min-w-0 break-words leading-snug` on both match-reason and duplicate-name badges in [CompanyCard.tsx](file:///./src/components/CompanyCard.tsx).
  - **Re-verified**: All 6 cards on `?q=Kavreiya+Chemcals` and all 4 cards on `?q=Harbourly+Electricals+Private+Limited` measure **`width = 343.2px` (right edge `359.2px` ≤ `390px`)** with badges wrapping cleanly across 2 lines and zero clipping.
- Preview server stopped cleanly.

---

### 4. Known Notes for Phase 6

- `npm audit` reports 3 dev-only advisories in `vitest` 3.2.7 (`0` production vulnerabilities).
- Git repository, GitHub remote, Vercel deployment config, and `README.md` are ready to be completed in **Phase 6 — Deployment and Submission**.

---

**Phase 5 is ready for your review.** Shall I proceed to **Phase 6 — Deployment and Submission**?

---

## 22. User — `2026-12-29 13:05:04 UTC`

Phase 4 is reviewed and approved. Proceed to **Phase 5 — Testing & Refinement**.

This phase is focused on quality, reliability, security, accessibility, and performance. Do not introduce new product features or redesign the existing CorpIQ interface.

Preserve all working functionality from Phases 2–4.

### 1. Dependency and security audit

- Run `npm audit` and inspect all reported vulnerabilities.
- Identify the exact affected packages, dependency paths, severity, and available fixes.
- Prefer safe, targeted upgrades.
- Do not blindly run `npm audit fix --force`.
- Avoid breaking changes unless justified.
- Re-run tests, typecheck, and build after changes.
- Document any vulnerability that cannot safely be resolved.

### 2. Search engine robustness

Test the actual 600-company dataset against:

- Exact current names and former names.
- CIN searches, including spaces and hyphens.
- Adjacent character transpositions.
- Missing, extra, and substituted characters.
- Word-order variations.
- Current-name versus former-name collisions.
- Duplicate names across different states.
- Similar but unrelated company names.
- Very short queries and long/malformed queries.

Check for false positives and ensure exact matches always outrank weaker matches.

Do not change the established six-tier ranking unless you identify a reproducible defect. Add regression tests for any fixes.

### 3. Accessibility

Review the full application for:

- Keyboard-only usability.
- Logical tab order and visible focus indicators.
- Correct ARIA labels and roles.
- FilterSelect focus management and keyboard behaviour.
- Screen-reader announcements for result counts, loading, errors, and empty states.
- Adequate touch targets.
- Colour contrast.
- Reduced-motion support.

Fix any genuine accessibility issues.

### 4. Performance

Evaluate:
- Initial application load.
- Dataset loading and parsing.
- Search responsiveness.
- Rendering and pagination with the complete 600-company dataset.
- Mobile layout and performance.

Avoid unnecessary dependencies and premature optimization.

### 5. Error handling and resilience

Test:
- Missing or malformed `companies.json`.
- Failed network fetches.
- Retry behaviour.
- Invalid URL parameters.
- Unavailable or throwing sessionStorage.
- Empty search and filter combinations.

Ensure errors produce understandable user-facing messages rather than broken UI.

### 6. Code quality

- Remove the unused `skipNextAutoUrlSyncRef` if it is genuinely unnecessary.
- Check for dead code, duplicate logic, and unnecessary state.
- Add component-level tests if they provide meaningful coverage.
- Keep the architecture understandable and maintainable.
- Do not refactor working code merely for stylistic preferences.

### 7. Final verification

Run:
- `npm test`
- `npm run typecheck`
- `npm run build`
- `npm audit`

Perform another live browser QA pass on desktop and mobile.

### Handoff report

Provide:
1. Security audit findings and fixes.
2. Search edge cases tested and results.
3. Accessibility improvements.
4. Performance observations.
5. Files changed.
6. Final test/typecheck/build results.
7. Remaining issues and deployment risks.

**Complete Phase 5 only. Do not start Phase 6 or deploy until I review and approve this phase.**

---

## 23. Assistant — `2026-12-29 13:09:44 UTC`

Upgraded `vitest` to `5.1.2`, applied the accessibility contrast & ARIA fixes, extracted `fetchCompanyDataset`, and added 11 new resilience/regression tests (`55/55` tests passing, clean typecheck and build). Waiting for the final `npm audit` output to complete.

---

## 24. Assistant — `2026-12-29 13:10:03 UTC`

`npm audit` now reports **`found 0 vulnerabilities`** (22 unused transitive packages also removed after upgrading `vitest` to `5.1.2`), and all **55/55 tests**, typecheck, and build pass cleanly. Running the final desktop/mobile accessibility & resilience QA pass on `http://127.0.0.1:4173/`.

---

## 25. Assistant — `2026-12-29 13:10:46 UTC`

## Phase 5 — Testing & Refinement Final Report

Completed the full Phase 5 audit, security remediation, search-engine regression expansion, accessibility polish, resilience extraction, and live browser QA. All Phases 2–4 features and the untouched [companies.csv](file:///./companies.csv) (`61,117` bytes) are preserved. No Phase 6 deployment steps have been started.

---

### 1. Security & Dependency Audit

- **Initial `npm audit` findings** (all dev-only; production `--omit=dev` was already `0`):
  - `vitest` (`0.0.95 - 4.1.10`, direct devDependency) — `critical`
  - `tinypool` (`<= 2.1.1`, transitive via `vitest`) — `critical`
  - `@vitest/mocker` (`<= 4.1.11`, transitive via `vitest`) — `moderate`
- **Targeted fix (no `--force`)**: Verified `vitest@5.1.2` peer dependencies match our existing `vite@6.4.6`, `@types/node@22.13.4`, and `node@26.15.1`, then ran `npm install -D vitest@5.1.2` (also removed 22 redundant transitive packages).
- **Result**: `npm audit` now reports **`found 0 vulnerabilities`** across both production and development dependencies.
- **Source security scan** (automated in [tests/highlight.test.ts](file:///./tests/highlight.test.ts)): Confirmed zero `dangerouslySetInnerHTML`, `.innerHTML`, `eval(`, or `new Function(` anywhere in `src/`.

---

### 2. Search Engine Robustness & Regressions

No defects were found in the six-tier deterministic ranking; all existing behavior was preserved and expanded with new automated regressions in [tests/resilience.test.ts](file:///./tests/resilience.test.ts):

- **All cross-company collisions (`> 40` colliding `old_name` strings)**: Programmatically verified that current-name holders (Tier 2) strictly outrank former-name holders (Tier 3) for **every** colliding name in the dataset.
- **Typo classes**: Verified missing chars (`Manthn`, `Textles`), extra chars (`Mannthan`, `Bluuepeak`), substituted chars (`Manthon`, `Chondika`), and adjacent transpositions (`Manhtan`, `Devigri`, `Bulepeak`).
- **False-positive s
<truncated 4743 bytes>
Text.tsx](file:///./src/components/HighlightedText.tsx), [src/index.css](file:///./src/index.css), and [tests/highlight.test.ts](file:///./tests/highlight.test.ts).)*

---

### 6. Final Verification Results

- **`npm test` (`vitest run` v5.1.2)**: **4 / 4 test files, 55 / 55 tests passed** (`781ms`).
  - `tests/ux.test.ts`: 10 passed
  - `tests/search.test.ts`: 21 passed
  - `tests/highlight.test.ts`: 13 passed
  - `tests/resilience.test.ts`: 11 passed
- **`npm run typecheck` (`tsc --noEmit`)**: **0 errors**.
- **`npm run build` (`tsc -b && vite build`)**: **passed** in `1.39s`.
- **`npm audit`**: **`found 0 vulnerabilities`**.
- **Live browser QA (`http://127.0.0.1:4173/`, `index-VVFYf90Z.js`, zero console errors)**:
  - Desktop (`1280×800`): `FilterSelect` `aria-activedescendant` verified, `Escape` closes cleanly, `Copy CIN` verified at `28×28px`, `<dt>` labels legible.
  - Mobile (`390×844`, `?q=Kavreiya+Chemcals`): Zero horizontal overflow (`article` width `343.2px`, right edge `359.2px`), clean wrapped typo badges and dotted-underline `<mark>` highlights, crisp label contrast.
  - Preview server stopped cleanly.

---

### 7. Remaining Issues & Deployment Notes

- **Live HTTP 500 error-state interception**: The built-in webview browser does not expose `page.route()`, so HTTP 404/500/503, network-error, bad-JSON, invalid-schema, and retry recovery flows are verified by unit tests in [tests/resilience.test.ts](file:///./tests/resilience.test.ts) rather than live route mocking.
- **No production vulnerabilities** remain; keep `npm run build` running `prebuild` (`node scripts/build-data.mjs`) on Vercel so `public/data/companies.json` is always generated directly from `companies.csv`.
- **Minor non-blocking note**: `npm install` displays a harmless notice that `esbuild@0.25.12` postinstall is not covered by `allowScripts`; Vite and Vitest both run cleanly.

---

**Phase 5 is ready for your review.** Shall I proceed to **Phase 6 — Deployment and Submission**?

---

## 26. User — `2026-12-29 13:12:32 UTC`

Phase 5 is reviewed and approved. Proceed to **Phase 6 — Deployment and Submission**.

This is the final phase. Focus on preparing CorpIQ for public evaluation and completing every assignment deliverable.

### 1. GitHub repository
- Initialize Git if not already initialized.
- Create a clean public GitHub repository named `CorpIQ`.
- Use `main` as the primary branch.
- Add a proper `.gitignore`.
- Include source code, tests, configuration, package-lock.json, scripts and the original supplied dataset.
- Never commit `.env` files, API keys, credentials, personal information or machine-specific files.
- Inspect the complete staged changes before committing.
- Push the verified project to GitHub.

### 2. README
Create a professional README containing:
- CorpIQ name, tagline and project overview.
- Key features.
- Screenshots or GIFs where useful.
- Technology stack.
- Search architecture and six-tier ranking explanation.
- Dataset structure and data-processing pipeline.
- Local installation and setup instructions.
- Development, test and build commands.
- Project architecture/file structure.
- Deployment link once available.
- Known limitations and attribution where applicable.

### 3. Vercel deployment
- Deploy the application to Vercel.
- Configure the correct project root, build command (`npm run build`) and output directory (`dist`).
- Ensure the `prebuild` script generates `public/data/companies.json` from the original `companies.csv`.
- Verify the generated JSON is included in the deployed output.
- Test the live website, direct search URLs, refresh, browser Back/Forward, filters and recent searches.
- Verify the application works on desktop and mobile.
- Resolve any deployment or runtime errors.

### 4. Final repository verification
- Run `npm test`.
- Run `npm run typecheck`.
- Run `npm run build`.
- Run `npm audit`.
- Confirm the repository contains no secrets, temporary files, unnecessary dependencies or broken links.
- Verify the public GitHub repository is accessible.

### 5. AI conversation documentation
Create an `ai-chats/` directory.

Include authentic Markdown exports of the AI conversations used during development, covering planning, architecture, implementation, debugging and refinement.

Do not fabricate conversation history or invent share links. If an export or share link requires manual action from the user, clearly identify it.

### 6. Submission checklist
Prepare a final checklist containing:
- Public live Vercel URL.
- Public GitHub repository URL.
- AI conversation share links.
- Markdown conversation exports in `ai-chats/`.
- 5–10 minute demonstration video.
- Final test/build/security results.

Do not claim a deployment, repository publication, or submission is successful until it has actually been verified.

Provide the final URLs, deployment verification, files changed and outstanding manual tasks.

The assignment is due **31 December 2026, 11:59 PM IST**. Prioritize completing and verifying all deliverables over cosmetic additions.

---

