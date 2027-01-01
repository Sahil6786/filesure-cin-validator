import {
  getCurrentYearIST,
  MCA_VERIFICATION_DISCLAIMER,
  parseIdentifier,
  type IdentifierKind,
  type MetadataConfidence,
  type ParserOptions,
  type ParseResult,
  type ValidationStatus,
} from './parser';

export type InputOrigin = 'user' | 'sample';

export interface SampleEntry {
  value: string;
  originLabel: 'Published example' | 'Synthetic test input';
  note: string;
}

/**
 * Curated sample entries for demonstration only.
 * Explicitly separates published examples from synthetic test inputs.
 */
export const SAMPLE_ENTRIES: readonly SampleEntry[] = [
  {
    value: 'L17110MH1973PLC019786',
    originLabel: 'Published example',
    note: 'Reliance Industries Ltd (published CIN; not live-MCA-verified)',
  },
  {
    value: 'L99999MH1863PLC000002',
    originLabel: 'Published example',
    note: 'Bombay Burmah Trading Corp (1863, NIC 99999 residual code)',
  },
  {
    value: 'L01631KA2010PTC096843',
    originLabel: 'Published example',
    note: 'Wikipedia example demonstrating unusual L + PTC pairing',
  },
  {
    value: 'U62011KA2024OPC123456',
    originLabel: 'Synthetic test input',
    note: 'Valid-structure One Person Company (not a real entity)',
  },
  {
    value: 'U74999ME2026PTC000001',
    originLabel: 'Synthetic test input',
    note: 'Ambiguous ME code (RoC Nagpur / Meghalaya legacy TIN)',
  },
  {
    value: 'U65923MH2005FLC123456',
    originLabel: 'Synthetic test input',
    note: 'Ambiguous FLC company-type description',
  },
  {
    value: 'U74999ZZ2022PTC123456',
    originLabel: 'Synthetic test input',
    note: 'Unknown alphabetic state code ZZ (warning, valid structure)',
  },
  {
    value: 'U74999MH2022XYZ123456',
    originLabel: 'Synthetic test input',
    note: 'Unknown alphabetic company type XYZ (warning, valid structure)',
  },
  {
    value: 'AAA-1234',
    originLabel: 'Synthetic test input',
    note: 'Canonical LLPIN format (no state/year encoded)',
  },
  {
    value: 'aab1234',
    originLabel: 'Synthetic test input',
    note: 'Lowercase unhyphenated LLPIN (normalized in relaxed mode)',
  },
  {
    value: 'U74999MH2022PTC123456',
    originLabel: 'Synthetic test input',
    note: 'Duplicate pair example (see line below)',
  },
  {
    value: '  u74999mh2022ptc123456  ',
    originLabel: 'Synthetic test input',
    note: 'Duplicate after trimming and uppercasing',
  },
  {
    value: 'X74999MH2022PTC12345A',
    originLabel: 'Synthetic test input',
    note: 'Multiple structural errors (invalid listing status & reg serial)',
  },
  {
    value: 'F04662',
    originLabel: 'Synthetic test input',
    note: 'Unsupported 6-character FCRN format',
  },
];

export const SAMPLE_INPUT_TEXT = SAMPLE_ENTRIES.map((e) => e.value).join('\n');

const SAMPLE_ENTRY_BY_NORMALIZED = new Map<string, SampleEntry>(
  SAMPLE_ENTRIES.map((entry) => {
    const trimmed = entry.value.trim().toUpperCase();
    const normalized = /^[A-Z]{3}[0-9]{4}$/.test(trimmed)
      ? `${trimmed.slice(0, 3)}-${trimmed.slice(3)}`
      : trimmed;
    return [normalized, entry];
  }),
);

export function getSampleEntryForNormalized(normalized: string): SampleEntry | undefined {
  return SAMPLE_ENTRY_BY_NORMALIZED.get(normalized);
}

export interface BatchRow extends ParseResult {
  /** Unique stable row id within the batch. */
  id: string;
  /** True if this normalized identifier appears more than once in the batch. */
  isDuplicate: boolean;
  /** True if this row is the 2nd+ occurrence of a duplicate normalized identifier. */
  isSubsequentDuplicate: boolean;
  /** Total occurrences of this normalized identifier across the batch. */
  duplicateCount: number;
  /** First 1-based line number where this normalized identifier appeared. */
  firstSeenLineNumber: number;
  /** Whether the batch originated from sample data or user-entered input. */
  origin: InputOrigin;
}

export interface BatchSummary {
  totalLines: number;
  totalIdentifiers: number;
  validCount: number;
  warningCount: number;
  invalidCount: number;
  emptyCount: number;
  duplicateRowCount: number;
  uniqueIdentifierCount: number;
  cinCount: number;
  llpinCount: number;
  unsupportedCount: number;
}

export interface BatchValidationOutput {
  rows: BatchRow[];
  summary: BatchSummary;
  origin: InputOrigin;
  currentYear: number;
  strictLlpinHyphen: boolean;
  validatedAtIso: string;
}

export interface RawToken {
  lineNumber: number;
  value: string;
}

/**
 * Splits multi-line input supporting newlines (CRLF/LF/CR), commas, and spaces.
 * - Preserves blank lines so empty-line counts remain accurate.
 * - When a single line has no commas and no internal whitespace, passes the raw
 *   untrimmed line to parseIdentifier so INPUT_TRIMMED notices are preserved.
 */
export function tokenizeInput(input: string): RawToken[] {
  if (input.length === 0) {
    return [];
  }

  const lines = input.split(/\r\n|\n|\r/);
  const tokens: RawToken[] = [];

  lines.forEach((line, idx) => {
    const lineNumber = idx + 1;
    const trimmed = line.trim();

    if (trimmed.length === 0) {
      tokens.push({ lineNumber, value: line });
      return;
    }

    const hasDelimiter = trimmed.includes(',') || /\s/.test(trimmed);
    if (!hasDelimiter) {
      tokens.push({ lineNumber, value: line });
      return;
    }

    const parts = trimmed
      .split(/[,\s]+/)
      .map((part) => part.trim())
      .filter((part) => part.length > 0);

    if (parts.length === 0) {
      tokens.push({ lineNumber, value: line });
      return;
    }

    for (const part of parts) {
      tokens.push({ lineNumber, value: part });
    }
  });

  return tokens;
}

export function validateBatchInput(
  input: string,
  origin: InputOrigin,
  options?: Partial<ParserOptions>,
): BatchValidationOutput {
  const currentYear = options?.currentYear ?? getCurrentYearIST();
  const strictLlpinHyphen = options?.strictLlpinHyphen ?? false;
  const resolvedOptions: ParserOptions = { currentYear, strictLlpinHyphen };

  const tokens = tokenizeInput(input);
  const parsedList = tokens.map((token) =>
    parseIdentifier(token.value, token.lineNumber, resolvedOptions),
  );

  const countByNormalized = new Map<string, number>();
  const firstSeenByNormalized = new Map<string, number>();

  for (const res of parsedList) {
    if (res.detectedKind === 'EMPTY') {
      continue;
    }
    const key = res.normalizedInput;
    countByNormalized.set(key, (countByNormalized.get(key) ?? 0) + 1);
    if (!firstSeenByNormalized.has(key)) {
      firstSeenByNormalized.set(key, res.lineNumber);
    }
  }

  const seenSoFar = new Set<string>();
  const rows: BatchRow[] = parsedList.map((res, index) => {
    if (res.detectedKind === 'EMPTY') {
      return {
        ...res,
        id: `row-${index + 1}`,
        isDuplicate: false,
        isSubsequentDuplicate: false,
        duplicateCount: 0,
        firstSeenLineNumber: res.lineNumber,
        origin,
      };
    }

    const key = res.normalizedInput;
    const total = countByNormalized.get(key) ?? 1;
    const isSubsequent = seenSoFar.has(key);
    seenSoFar.add(key);

    return {
      ...res,
      id: `row-${index + 1}`,
      isDuplicate: total > 1,
      isSubsequentDuplicate: isSubsequent,
      duplicateCount: total,
      firstSeenLineNumber: firstSeenByNormalized.get(key) ?? res.lineNumber,
      origin,
    };
  });

  const nonEmptyRows = rows.filter((r) => r.detectedKind !== 'EMPTY');
  const summary: BatchSummary = {
    totalLines: input.length === 0 ? 0 : input.split(/\r\n|\n|\r/).length,
    totalIdentifiers: nonEmptyRows.length,
    validCount: nonEmptyRows.filter((r) => r.status === 'VALID').length,
    warningCount: nonEmptyRows.filter((r) => r.status === 'VALID_WITH_WARNINGS').length,
    invalidCount: nonEmptyRows.filter((r) => r.status === 'INVALID').length,
    emptyCount: rows.filter((r) => r.detectedKind === 'EMPTY').length,
    duplicateRowCount: nonEmptyRows.filter((r) => r.isSubsequentDuplicate).length,
    uniqueIdentifierCount: countByNormalized.size,
    cinCount: nonEmptyRows.filter((r) => r.detectedKind === 'CIN').length,
    llpinCount: nonEmptyRows.filter((r) => r.detectedKind === 'LLPIN').length,
    unsupportedCount: nonEmptyRows.filter((r) => r.detectedKind === 'UNSUPPORTED').length,
  };

  return {
    rows,
    summary,
    origin,
    currentYear,
    strictLlpinHyphen,
    validatedAtIso: new Date().toISOString(),
  };
}

export const METADATA_CONFIDENCE_LABELS: Readonly<Record<MetadataConfidence, string>> = {
  secondary_established: 'Established Secondary',
  secondary_reported: 'Secondary-Reported',
  ambiguous: 'Ambiguous Mapping',
  unverified: 'Unverified Alias',
  unknown: 'Unknown Code',
  format_only: 'Format Only',
  not_applicable: 'N/A',
};

export const STATUS_LABELS: Readonly<Record<ValidationStatus, string>> = {
  VALID: 'Valid',
  VALID_WITH_WARNINGS: 'Warning',
  INVALID: 'Invalid',
  EMPTY: 'Empty',
};

export const KIND_LABELS: Readonly<Record<IdentifierKind, string>> = {
  CIN: 'CIN',
  LLPIN: 'LLPIN',
  UNSUPPORTED: 'Unsupported',
  EMPTY: 'Empty Line',
};

/**
 * RFC 4180 CSV escaping with formula-injection neutralization for spreadsheet safety.
 */
export function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function getRowEntityType(row: BatchRow): string {
  if (row.detectedKind === 'LLPIN') {
    return 'Limited Liability Partnership (not further sub-typed in LLPIN)';
  }
  if (row.cin?.companyType.entry) {
    return `${row.cin.companyType.raw} — ${row.cin.companyType.entry.label}`;
  }
  if (row.cin) {
    return row.cin.companyType.isValidFormat
      ? `${row.cin.companyType.raw} (Unrecognized code)`
      : `${row.cin.companyType.raw} (Invalid format)`;
  }
  return '';
}

export function getRowStateName(row: BatchRow): string {
  if (!row.cin) return '';
  if (row.cin.stateCode.hasConflict && row.cin.stateCode.possibleMappings) {
    return row.cin.stateCode.possibleMappings.map((m) => m.label).join(' OR ');
  }
  if (row.cin.stateCode.entry) {
    return row.cin.stateCode.entry.name;
  }
  return row.cin.stateCode.isValidFormat ? 'Unrecognized code' : 'Invalid format';
}

export function formatRowsAsCsv(rows: readonly BatchRow[]): string {
  const headers = [
    'Line Number',
    'Input Origin',
    'Original Input',
    'Normalized Identifier',
    'Identifier Type',
    'Validation Status',
    'Structurally Valid',
    'Metadata Confidence (Source Only)',
    'MCA Verification Status',
    'Duplicate',
    'Duplicate Count',
    'Listing Status',
    'Industry Code (NIC)',
    'Industry Description',
    'State / RoC Code',
    'State / RoC Name',
    'Incorporation Year',
    'Company Type Code',
    'Entity Type',
    'Registration / Serial Number',
    'Issues',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    const listing = row.cin?.listingStatus.entry
      ? `${row.cin.listingStatus.raw} (${row.cin.listingStatus.entry.label})`
      : row.cin?.listingStatus.raw ?? '';
    const nicCode = row.cin?.industryCode.raw ?? '';
    const nicDesc = row.cin ? 'Not decoded (NIC revision not encoded in CIN)' : '';
    const serial = row.cin
      ? row.cin.registrationNumber.raw
      : row.llpin
        ? row.llpin.serialNumber.raw
        : '';
    const issuesText = row.issues
      .map((i) => `[${i.severity.toUpperCase()}] ${i.code}: ${i.message}`)
      .join(' | ');

    const cells = [
      row.lineNumber,
      row.origin === 'sample' ? 'Sample' : 'User',
      row.rawInput,
      row.normalizedInput,
      KIND_LABELS[row.detectedKind],
      STATUS_LABELS[row.status],
      row.detectedKind === 'EMPTY' ? '' : row.isStructurallyValid ? 'Yes' : 'No',
      METADATA_CONFIDENCE_LABELS[row.metadataConfidence],
      'Not performed (offline structural check only)',
      row.isSubsequentDuplicate ? `Yes (dup of line ${row.firstSeenLineNumber})` : 'No',
      row.detectedKind === 'EMPTY' ? '' : row.duplicateCount,
      listing,
      nicCode,
      nicDesc,
      row.cin?.stateCode.raw ?? '',
      getRowStateName(row),
      row.cin?.incorporationYear.value ?? '',
      row.cin?.companyType.raw ?? '',
      getRowEntityType(row),
      serial,
      issuesText,
    ];

    lines.push(cells.map(escapeCsvCell).join(','));
  }

  return lines.join('\r\n');
}

export function formatRowsAsText(rows: readonly BatchRow[]): string {
  const header = [
    'FileSure CIN & LLPIN Structural Validation Results',
    `Note: ${MCA_VERIFICATION_DISCLAIMER}`,
    '',
    'Line | Identifier | Kind | Status | Metadata Confidence | MCA Verification | Details',
  ];

  const body = rows.map((row) => {
    const id = row.normalizedInput || '(empty)';
    const details: string[] = [];
    if (row.cin) {
      if (row.cin.listingStatus.entry) {
        details.push(`Listing: ${row.cin.listingStatus.raw} (${row.cin.listingStatus.entry.label})`);
      }
      details.push(`NIC: ${row.cin.industryCode.raw} (description not decoded)`);
      details.push(`State/RoC: ${row.cin.stateCode.raw} (${getRowStateName(row)})`);
      details.push(`Year: ${row.cin.incorporationYear.raw}`);
      details.push(`Type: ${getRowEntityType(row)}`);
      details.push(`Reg#: ${row.cin.registrationNumber.raw}`);
    } else if (row.llpin) {
      details.push(`Prefix: ${row.llpin.prefix.raw}`);
      details.push(`Serial: ${row.llpin.serialNumber.raw}`);
    }
    if (row.isSubsequentDuplicate) {
      details.push(`Duplicate of line ${row.firstSeenLineNumber}`);
    }
    if (row.issues.length > 0) {
      details.push(
        `Issues: ${row.issues.map((i) => `${i.code} (${i.severity})`).join(', ')}`,
      );
    }

    return [
      row.lineNumber,
      id,
      KIND_LABELS[row.detectedKind],
      STATUS_LABELS[row.status],
      METADATA_CONFIDENCE_LABELS[row.metadataConfidence],
      'Not performed',
      details.join('; ') || '—',
    ].join(' | ');
  });

  return [...header, ...body].join('\n');
}
