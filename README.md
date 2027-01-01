# FileSure CIN & LLPIN Checker

A deterministic, offline-first web application for validating and explaining the structure of Indian **Corporate Identification Numbers (CINs)** and **Limited Liability Partnership Identification Numbers (LLPINs)**.

Built with React, TypeScript, Vite, and Tailwind CSS, the application executes 100% locally in the browser with zero backend dependencies, zero external API calls, and zero AI-based guessing.

---

## Disclaimer: No Live MCA Verification

> **Important:** This application performs **structural format validation and code-mapping explanation only**.
>
> - It **does not** query the Ministry of Corporate Affairs (MCA) V3 portal or any external registry.
> - It **does not** verify whether an identifier exists in the MCA database, whether an entity is currently active, struck off, or under liquidation, or whether a company is actively listed on a stock exchange.
> - Decoded `metadataConfidence` badges indicate the source reliability of the static code mapping only — **never** whether an identifier is genuine or officially verified by the MCA.
> - Built-in sample fixtures are explicitly labeled to distinguish **Published examples** from **Synthetic test inputs**.

---

## Features

- **Single & Batch Input:** Validate one identifier or paste hundreds of CINs/LLPINs separated by **new lines**, **commas**, or **spaces** (`Ctrl+Enter` / `Cmd+Enter` shortcut supported).
- **Deterministic Offline Parser:** Pure TypeScript engine (`src/lib/parser/`) that evaluates all segments independently so multiple structural errors on a single line are reported simultaneously.
- **Three-Axis Validation Model:** Every result explicitly separates:
  1. **Structural Format Validity** (`isStructurallyValid`)
  2. **Decoded Metadata Confidence** (`metadataConfidence`)
  3. **Live MCA Verification** (`mcaVerificationStatus: "not_performed"`)
- **Honest Ambiguity & Unknown-Code Handling:**
  - Unknown alphabetic state (`[A-Z]{2}`) or company-type (`[A-Z]{3}`) codes emit **warnings**, keeping the structure valid (`VALID_WITH_WARNINGS`) rather than falsely marking them invalid.
  - Conflicting or ambiguous codes such as `ME` (secondary-reported RoC Nagpur vs legacy Meghalaya VAT/TIN) and `FLC` preserve all candidate interpretations without silent resolution.
  - 5-digit NIC industry codes are structurally validated without inventing descriptions or projecting NIC-2008 onto historical CINs.
  - LLPIN parsing exposes strictly the encoded sequential prefix, hyphen separator, and 4-digit serial number.
- **Interactive Results Dashboard & Table:**
  - Summary KPI cards with click-to-filter support (`Total`, `Structurally Valid`, `With Warnings`, `Invalid`, plus empty-line and duplicate counters).
  - Real-time search across identifiers, state/RoC names, entity types, years, NIC codes, serial numbers, and diagnostic codes.
  - Identifier-type filter (`CIN`, `LLPIN`, `Unsupported`), `Hide duplicates` toggle, and responsive desktop table + mobile card views.
  - Smooth large-batch rendering (100-row initial viewport cap with on-demand expansion).
- **Export & Clipboard Actions:**
  - Copy individual normalized identifiers, individual full row breakdowns, or formatted batch summaries.
  - Export filtered results as RFC 4180 CSV with spreadsheet formula-injection neutralization.
  - `Clear Input`, `Clear Results`, `Run Another`, and `Load Sample Data`.

---

## Technology Stack

- **Frontend:** React 19, TypeScript 5.7 (strict mode)
- **Build Tooling:** Vite 6
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Icons:** Lucide React
- **Testing:** Vitest 3, jsdom, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`

---

## Project Structure

```text
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
└── src/
    ├── App.tsx                             # Main application state & layout
    ├── main.tsx                            # React entrypoint
    ├── index.css                           # Tailwind CSS v4 theme & base styles
    ├── vite-env.d.ts                       # Vite client types
    ├── test/
    │   └── setup.ts                        # Vitest / Testing Library setup
    ├── __tests__/
    │   └── App.test.tsx                    # UI & integration tests
    ├── components/
    │   ├── Header.tsx                      # Sticky brand header & offline badge
    │   ├── DisclaimerBanner.tsx            # Persistent MCA disclaimer banner
    │   ├── InputSection.tsx                # Multi-line input, options & actions
    │   ├── SummaryDashboard.tsx            # Interactive KPI cards & batch counts
    │   ├── ResultsTable.tsx                # Responsive table, mobile cards, search/filter & CSV
    │   ├── ResultDetailPanel.tsx           # Segment-by-segment anatomy & diagnostics
    │   └── StatusBadges.tsx                # Status, kind, confidence, duplicate & origin badges
    └── lib/
        ├── batch.ts                        # Tokenizer, duplicate detection, CSV/text formatters & samples
        ├── clipboard.ts                    # Clipboard API wrapper with error handling
        ├── __tests__/
        │   └── batch.test.ts               # Batch, duplicate, CSV & large-batch tests
        └── parser/
            ├── index.ts                    # Public parser exports
            ├── types.ts                    # Three-axis result & segment types
            ├── mappings.ts                 # Verified/secondary/unverified code tables
            ├── parser.ts                   # Pure deterministic CIN/LLPIN parser
            └── __tests__/
                └── parser.test.ts          # 57 parser & invariant tests
```

---

## Installation & Running Locally

### Prerequisites
- Node.js `>= 20` (tested on Node `v22.13.1`)
- npm `>= 10` (tested on npm `11.6.0`)

### Install Dependencies
```bash
npm install
```

### Start Development Server
```bash
npm run dev
```

### Type-Check & Production Build
```bash
npx tsc -b
npm run build
```

### Preview Production Build Locally
```bash
npm run preview
```

---

## Testing Instructions

Run the complete automated test suite (parser unit tests, batch/CSV tests, and React UI integration tests):

```bash
npm test
```

Run Vitest in watch mode during development:

```bash
npm run test:watch
```

---

## CIN / LLPIN Validation Methodology

### 1. CIN (21-Character Structure)
```text
[Pos 1]   [Pos 2–6]   [Pos 7–8]     [Pos 9–12]   [Pos 13–15]    [Pos 16–21]
[L|U]     [0-9]{5}    [A-Z]{2}      [0-9]{4}     [A-Z]{3}       [0-9]{6}
Listing   NIC Code    State / RoC   Year         Company Type   Registration #
```
- **Listing Status (`Pos 1`):** `L` (Listed) or `U` (Unlisted). Any other character is a structural error.
- **Industry / NIC Code (`Pos 2–6`):** Must be 5 ASCII digits (`[0-9]{5}`). Descriptions are intentionally not decoded because CINs do not encode which NIC revision (e.g., NIC-2004 vs NIC-2008) was active at incorporation.
- **State / RoC Code (`Pos 7–8`):** Must be 2 uppercase ASCII letters (`[A-Z]{2}`). Mapped across established state/UT codes, secondary-reported sub-RoC / Feb 2026 codes (`PN`, `TZ`, `MR`, `DC`, `UW`, `WR`, `OD`), ambiguous `ME`, and unverified aliases (`LA`, `CG`, `UK`, `DH`, `BH`, `MI`). Unknown alphabetic codes emit a `warning` rather than a structural error.
- **Incorporation Year (`Pos 9–12`):** Must be 4 ASCII digits, non-zero (`0000` rejected), and `<= currentYear` evaluated in `Asia/Kolkata` (IST). No arbitrary minimum year is enforced (pre-1956 companies such as 1863 exist); years `< 1850` emit a historical warning only.
- **Company Type (`Pos 13–15`):** Must be 3 uppercase ASCII letters (`[A-Z]{3}`). Unknown alphabetic codes emit a `warning` (non-exhaustive list).
- **Registration Number (`Pos 16–21`):** Must be 6 ASCII digits (`[0-9]{6}`).
- **Unusual Pairings:** Only `L` + `PTC` and `L` + `OPC` emit an unusual-pairing warning while staying structurally valid.

### 2. LLPIN (`AAA-1234` Canonical Format)
```text
[Pos 1–3]   [Pos 4]   [Pos 5–8]
[A-Z]{3}       -      [0-9]{4}
Prefix      Hyphen    Serial #
```
- **Default (Relaxed) Mode:** Accepts unhyphenated `AAA1234` and normalizes it to `AAA-1234` with an informational notice (`LLPIN_HYPHEN_INSERTED`).
- **Strict Hyphen Mode:** Requires the hyphen (`AAA-1234`) and rejects `AAA1234` with `LLPIN_MISSING_HYPHEN`.
- **No Inferred Metadata:** LLPINs are purely sequential identifiers; the parser never invents state, year, industry, listing status, or entity sub-type fields.

---

## Known Limitations

1. **No Live MCA Lookup:** Cannot confirm entity existence, active/struck-off status, directors, or capital.
2. **No Checksum Digit:** Neither CIN nor LLPIN contains a check digit; single-character typos that preserve format remain structurally valid.
3. **NIC Descriptions Omitted:** Without a version-tagged MCA/NIC dataset, displaying NIC-2008 descriptions for legacy CINs would misclassify historical entities.
4. **Secondary-Reported Sub-RoC Codes:** Post–Feb 16, 2026 RoC office splits are officially gazetted, while exact 2-letter CIN prefixes (`MR`, `ME`, `DC`, `UW`, `WR`, plus `PN`, `TZ`) rely on secondary corporate-data sources.
5. **Unsupported Identifiers:** Foreign Company Registration Numbers (`F0xxxx` — detected as `UNSUPPORTED_FORMAT_FCRN`), Foreign LLPINs (FLLPIN), PAN, TAN, GSTIN, and statutory corporations without CINs are out of scope.

## Deployment

Live Application: https://filesure-cin-validator.vercel.app/

GitHub Repository: https://github.com/Sahil6786/filesure-cin-validator
