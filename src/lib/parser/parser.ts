import {
  COMPANY_TYPE_MAP,
  LISTING_STATUS_MAP,
  PLACEHOLDER_NIC_CODES,
  STATE_CODE_MAP,
  UNUSUAL_LISTING_TYPE_PAIRS,
  UNVERIFIED_STATE_ALIASES,
} from './mappings';
import type {
  MetadataConfidence,
  ParsedCinSegments,
  ParsedLlpinSegments,
  ParseResult,
  ParserOptions,
  SegmentVerificationTier,
  ValidationIssue,
  ValidationStatus,
} from './types';

// Explicit ASCII-only patterns to reject fullwidth digits, Cyrillic homoglyphs, etc.
const RE_ASCII_DIGITS_5 = /^[0-9]{5}$/;
const RE_ASCII_DIGITS_4 = /^[0-9]{4}$/;
const RE_ASCII_DIGITS_6 = /^[0-9]{6}$/;
const RE_ASCII_UPPER_2 = /^[A-Z]{2}$/;
const RE_ASCII_UPPER_3 = /^[A-Z]{3}$/;
const RE_UNHYPHENATED_LLPIN = /^[A-Z]{3}[0-9]{4}$/;
const RE_FCRN = /^F0[0-9]{4}$/;
const RE_STARTS_WITH_ASCII_UPPER = /^[A-Z]/;

const CONFIDENCE_RANK: Readonly<Record<MetadataConfidence, number>> = {
  unknown: 0,
  unverified: 1,
  ambiguous: 2,
  secondary_reported: 3,
  secondary_established: 4,
  format_only: 5,
  not_applicable: -1,
};

/**
 * Computes the current calendar year in India Standard Time (Asia/Kolkata).
 * Deterministic and network-free; accepts an injectable Date for testing.
 */
export function getCurrentYearIST(now: Date = new Date()): number {
  const yearPart = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
  })
    .formatToParts(now)
    .find((part) => part.type === 'year')?.value;

  if (!yearPart || !RE_ASCII_DIGITS_4.test(yearPart)) {
    throw new Error('Unable to determine current year in Asia/Kolkata timezone.');
  }
  return Number.parseInt(yearPart, 10);
}

function deriveStatus(issues: readonly ValidationIssue[]): ValidationStatus {
  if (issues.some((issue) => issue.severity === 'error')) {
    return 'INVALID';
  }
  if (issues.some((issue) => issue.severity === 'warning')) {
    return 'VALID_WITH_WARNINGS';
  }
  return 'VALID';
}

function minConfidence(
  a: SegmentVerificationTier | 'unknown',
  b: SegmentVerificationTier | 'unknown',
): MetadataConfidence {
  return CONFIDENCE_RANK[a] <= CONFIDENCE_RANK[b] ? a : b;
}

function baseResult(
  lineNumber: number,
  rawInput: string,
  normalizedInput: string,
): Omit<
  ParseResult,
  'detectedKind' | 'status' | 'isStructurallyValid' | 'metadataConfidence' | 'issues'
> {
  return {
    lineNumber,
    rawInput,
    normalizedInput,
    mcaVerificationStatus: 'not_performed',
    mcaDatabaseVerified: false,
    activeStatusVerified: false,
  };
}

function parseCin(
  normalized: string,
  options: ParserOptions,
  issues: ValidationIssue[],
): { cin: ParsedCinSegments; metadataConfidence: MetadataConfidence } {
  const rawListing = normalized.slice(0, 1);
  const rawIndustry = normalized.slice(1, 6);
  const rawState = normalized.slice(6, 8);
  const rawYear = normalized.slice(8, 12);
  const rawCompanyType = normalized.slice(12, 15);
  const rawRegNumber = normalized.slice(15, 21);

  // 1. Listing status (position 1)
  const listingEntry =
    rawListing === 'L' || rawListing === 'U' ? LISTING_STATUS_MAP[rawListing] : undefined;
  const isListingValid = listingEntry !== undefined;
  if (!isListingValid) {
    issues.push({
      code: 'CIN_INVALID_LISTING_STATUS',
      severity: 'error',
      field: 'listingStatus',
      rawValue: rawListing,
      message: `Invalid listing status "${rawListing}". Position 1 must be "L" (Listed) or "U" (Unlisted).`,
    });
  }

  // 2. Industry / NIC code (positions 2–6)
  const isIndustryValid = RE_ASCII_DIGITS_5.test(rawIndustry);
  if (!isIndustryValid) {
    issues.push({
      code: 'CIN_INVALID_INDUSTRY_CODE',
      severity: 'error',
      field: 'industryCode',
      rawValue: rawIndustry,
      message: `Invalid industry code "${rawIndustry}". Positions 2–6 must be 5 ASCII digits.`,
    });
  } else if (PLACEHOLDER_NIC_CODES.has(rawIndustry)) {
    issues.push({
      code: 'CIN_PLACEHOLDER_NIC_CODE',
      severity: 'info',
      field: 'industryCode',
      rawValue: rawIndustry,
      message:
        rawIndustry === '99999'
          ? 'NIC code "99999" is a residual/placeholder code observed in some legacy CINs (e.g., L99999MH1863PLC000002).'
          : 'NIC code "00000" may be a legacy/placeholder code; issuance by MCA is unverified.',
    });
  }

  // 3. State / RoC code (positions 7–8)
  const isStateFormatValid = RE_ASCII_UPPER_2.test(rawState);
  let stateEntry = isStateFormatValid ? STATE_CODE_MAP[rawState] : undefined;
  let stateConfidence: SegmentVerificationTier | 'unknown' = 'unknown';

  if (!isStateFormatValid) {
    issues.push({
      code: 'CIN_INVALID_STATE_FORMAT',
      severity: 'error',
      field: 'stateCode',
      rawValue: rawState,
      message: `Invalid state/RoC code format "${rawState}". Positions 7–8 must be 2 ASCII uppercase letters.`,
    });
  } else if (stateEntry) {
    stateConfidence = stateEntry.verificationTier;
    if (stateEntry.code === 'ME' && stateEntry.hasConflict) {
      issues.push({
        code: 'CIN_SECONDARY_ROC_CODE',
        severity: 'info',
        field: 'stateCode',
        rawValue: rawState,
        message:
          'Code "ME" is reported by secondary sources for RoC Nagpur (Maharashtra) following the Feb 16, 2026 restructuring, but is not confirmed in a primary MCA code table.',
      });
      issues.push({
        code: 'CIN_CONFLICTING_STATE_CODE',
        severity: 'info',
        field: 'stateCode',
        rawValue: rawState,
        message:
          'Conflicting mappings preserved for "ME": (1) RoC Nagpur (Maharashtra, secondary-reported post–Feb 16, 2026), and (2) Meghalaya (legacy VAT/TIN code on ddvat.gov.in; standard MCA CIN code for Meghalaya is ML). Not silently resolved.',
      });
    } else if (stateEntry.verificationTier === 'secondary_reported') {
      issues.push({
        code: 'CIN_SECONDARY_ROC_CODE',
        severity: 'info',
        field: 'stateCode',
        rawValue: rawState,
        message: `State/RoC code "${rawState}" (${stateEntry.name}) is secondary-reported and not confirmed in a standalone primary MCA code table.`,
      });
    }
  } else if (UNVERIFIED_STATE_ALIASES[rawState]) {
    stateEntry = UNVERIFIED_STATE_ALIASES[rawState];
    stateConfidence = 'unverified';
    issues.push({
      code: 'CIN_UNVERIFIED_STATE_ALIAS',
      severity: 'warning',
      field: 'stateCode',
      rawValue: rawState,
      message: `State code "${rawState}" (${stateEntry.name}) is unverified for CIN usage. Structure remains valid; verify via MCA.`,
    });
  } else {
    stateConfidence = 'unknown';
    issues.push({
      code: 'CIN_UNKNOWN_STATE_CODE',
      severity: 'warning',
      field: 'stateCode',
      rawValue: rawState,
      message: `State/RoC code "${rawState}" is not in the known mapping table. Structure remains valid; verify via MCA.`,
    });
  }

  // 4. Incorporation year (positions 9–12)
  const isYearFormatValid = RE_ASCII_DIGITS_4.test(rawYear);
  let yearValue: number | null = null;
  if (!isYearFormatValid) {
    issues.push({
      code: 'CIN_INVALID_YEAR_FORMAT',
      severity: 'error',
      field: 'incorporationYear',
      rawValue: rawYear,
      message: `Invalid incorporation year "${rawYear}". Positions 9–12 must be 4 ASCII digits.`,
    });
  } else {
    yearValue = Number.parseInt(rawYear, 10);
    if (yearValue === 0) {
      issues.push({
        code: 'CIN_INVALID_YEAR_VALUE',
        severity: 'error',
        field: 'incorporationYear',
        rawValue: rawYear,
        message: 'Incorporation year "0000" is not a valid calendar year.',
      });
    } else if (yearValue > options.currentYear) {
      issues.push({
        code: 'CIN_FUTURE_YEAR',
        severity: 'error',
        field: 'incorporationYear',
        rawValue: rawYear,
        message: `Incorporation year ${yearValue} is in the future relative to ${options.currentYear}.`,
      });
    } else if (yearValue < 1850) {
      issues.push({
        code: 'CIN_VERY_EARLY_YEAR',
        severity: 'warning',
        field: 'incorporationYear',
        rawValue: rawYear,
        message: `Incorporation year ${yearValue} predates 1850 (early Indian corporate statutes). Kept structurally valid; verify via MCA.`,
      });
    }
  }

  // 5. Company type code (positions 13–15)
  const isCompanyTypeFormatValid = RE_ASCII_UPPER_3.test(rawCompanyType);
  const companyTypeEntry = isCompanyTypeFormatValid
    ? COMPANY_TYPE_MAP[rawCompanyType]
    : undefined;
  let companyTypeConfidence: SegmentVerificationTier | 'unknown' = 'unknown';

  if (!isCompanyTypeFormatValid) {
    issues.push({
      code: 'CIN_INVALID_COMPANY_TYPE_FORMAT',
      severity: 'error',
      field: 'companyType',
      rawValue: rawCompanyType,
      message: `Invalid company-type format "${rawCompanyType}". Positions 13–15 must be 3 ASCII uppercase letters.`,
    });
  } else if (companyTypeEntry) {
    companyTypeConfidence = companyTypeEntry.verificationTier;
    if (companyTypeEntry.code === 'FLC' && companyTypeEntry.hasConflict) {
      issues.push({
        code: 'CIN_AMBIGUOUS_COMPANY_TYPE_DESC',
        severity: 'info',
        field: 'companyType',
        rawValue: rawCompanyType,
        message:
          'Company type "FLC" has conflicting secondary descriptions (Financial Lease Company as Public Limited vs loose foreign-company references). Verify via MCA.',
      });
    }
  } else {
    companyTypeConfidence = 'unknown';
    issues.push({
      code: 'CIN_UNKNOWN_COMPANY_TYPE',
      severity: 'warning',
      field: 'companyType',
      rawValue: rawCompanyType,
      message: `Company-type code "${rawCompanyType}" is unrecognized in the current non-exhaustive table. Structure remains valid; verify via MCA.`,
    });
  }

  // 6. Registration number (positions 16–21)
  const isRegNumberValid = RE_ASCII_DIGITS_6.test(rawRegNumber);
  if (!isRegNumberValid) {
    issues.push({
      code: 'CIN_INVALID_REG_NUMBER',
      severity: 'error',
      field: 'registrationNumber',
      rawValue: rawRegNumber,
      message: `Invalid registration number "${rawRegNumber}". Positions 16–21 must be 6 ASCII digits.`,
    });
  } else if (rawRegNumber === '000000') {
    issues.push({
      code: 'CIN_ZERO_REG_NUMBER',
      severity: 'info',
      field: 'registrationNumber',
      rawValue: rawRegNumber,
      message:
        'Registration number "000000" is structurally numeric, though whether MCA ever assigns an all-zero serial is unverified.',
    });
  }

  // Cross-segment checks (non-blocking; only approved pairs/checks)
  if (
    isListingValid &&
    isCompanyTypeFormatValid &&
    UNUSUAL_LISTING_TYPE_PAIRS.has(`${rawListing}:${rawCompanyType}`)
  ) {
    issues.push({
      code: 'CIN_UNUSUAL_LISTING_TYPE_PAIR',
      severity: 'warning',
      field: 'companyType',
      rawValue: `${rawListing}/${rawCompanyType}`,
      message: `Unusual listing-status/company-type pairing "${rawListing}" with "${rawCompanyType}". Kept structurally valid (not a structural error); verify via MCA.`,
    });
  }

  if (
    isCompanyTypeFormatValid &&
    rawCompanyType === 'OPC' &&
    yearValue !== null &&
    yearValue > 0 &&
    yearValue < 2014
  ) {
    issues.push({
      code: 'CIN_ANACHRONISTIC_COMPANY_TYPE',
      severity: 'info',
      field: 'companyType',
      rawValue: `${rawCompanyType}/${rawYear}`,
      message: `One Person Company ("OPC") was introduced under the Companies Act, 2013 (effective 2014), whereas the encoded year is ${yearValue}. Structurally valid; whether pre-2014 converted companies retain original years is unverified.`,
    });
  }

  const cin: ParsedCinSegments = {
    listingStatus: {
      raw: rawListing,
      isValidFormat: isListingValid,
      entry: listingEntry,
    },
    industryCode: {
      raw: rawIndustry,
      isValidFormat: isIndustryValid,
      description: null,
      nicVersionKnown: false,
    },
    stateCode: {
      raw: rawState,
      isValidFormat: isStateFormatValid,
      isKnown: stateEntry !== undefined,
      hasConflict: stateEntry?.hasConflict === true,
      possibleMappings: stateEntry?.possibleMappings,
      entry: stateEntry,
    },
    incorporationYear: {
      raw: rawYear,
      isValidFormat:
        isYearFormatValid &&
        yearValue !== null &&
        yearValue > 0 &&
        yearValue <= options.currentYear,
      value: yearValue,
    },
    companyType: {
      raw: rawCompanyType,
      isValidFormat: isCompanyTypeFormatValid,
      isKnown: companyTypeEntry !== undefined,
      hasConflict: companyTypeEntry?.hasConflict === true,
      possibleMappings: companyTypeEntry?.possibleMappings,
      entry: companyTypeEntry,
    },
    registrationNumber: {
      raw: rawRegNumber,
      isValidFormat: isRegNumberValid,
    },
  };

  return {
    cin,
    metadataConfidence: minConfidence(stateConfidence, companyTypeConfidence),
  };
}

function parseHyphenatedLlpin(
  normalized: string,
  wasInserted: boolean,
  issues: ValidationIssue[],
): ParsedLlpinSegments {
  const isLengthAndHyphenValid = normalized.length === 8 && normalized[3] === '-';
  if (!isLengthAndHyphenValid) {
    issues.push({
      code: 'LLPIN_MALFORMED',
      severity: 'error',
      field: 'hyphen',
      rawValue: normalized,
      message: `Malformed LLPIN "${normalized}". Expected canonical format AAA-1234 (3 ASCII letters, hyphen, 4 ASCII digits).`,
    });
    return {
      prefix: { raw: normalized.slice(0, 3), isValidFormat: false },
      separator: { raw: normalized[3] ?? '', wasInserted: false },
      serialNumber: { raw: normalized.slice(4), isValidFormat: false },
    };
  }

  const rawPrefix = normalized.slice(0, 3);
  const rawSerial = normalized.slice(4, 8);
  const isPrefixValid = RE_ASCII_UPPER_3.test(rawPrefix);
  const isSerialValid = RE_ASCII_DIGITS_4.test(rawSerial);

  if (!isPrefixValid) {
    issues.push({
      code: 'LLPIN_INVALID_PREFIX',
      severity: 'error',
      field: 'prefix',
      rawValue: rawPrefix,
      message: `Invalid LLPIN prefix "${rawPrefix}". First 3 characters must be ASCII uppercase letters.`,
    });
  }

  if (!isSerialValid) {
    issues.push({
      code: 'LLPIN_INVALID_SERIAL',
      severity: 'error',
      field: 'serialNumber',
      rawValue: rawSerial,
      message: `Invalid LLPIN serial "${rawSerial}". Last 4 characters must be ASCII digits.`,
    });
  } else if (rawSerial === '0000') {
    issues.push({
      code: 'LLPIN_ZERO_SERIAL',
      severity: 'info',
      field: 'serialNumber',
      rawValue: rawSerial,
      message:
        'LLPIN serial "0000" is structurally numeric, though whether MCA ever assigns serial 0000 (vs 0001–9999) is unverified.',
    });
  }

  return {
    prefix: { raw: rawPrefix, isValidFormat: isPrefixValid },
    separator: { raw: '-', wasInserted },
    serialNumber: { raw: rawSerial, isValidFormat: isSerialValid },
  };
}

/**
 * Parses a single line deterministically with zero network or AI dependencies.
 */
export function parseIdentifier(
  rawInput: string,
  lineNumber: number,
  options: ParserOptions,
): ParseResult {
  const issues: ValidationIssue[] = [];
  const trimmed = rawInput.trim();

  if (trimmed.length === 0) {
    issues.push({
      code: 'EMPTY_LINE',
      severity: 'info',
      field: 'input',
      message: 'Line is empty or contains only whitespace.',
    });
    return {
      ...baseResult(lineNumber, rawInput, ''),
      detectedKind: 'EMPTY',
      status: 'EMPTY',
      isStructurallyValid: false,
      metadataConfidence: 'not_applicable',
      issues,
    };
  }

  if (trimmed !== rawInput) {
    issues.push({
      code: 'INPUT_TRIMMED',
      severity: 'info',
      field: 'input',
      rawValue: rawInput,
      message: 'Leading or trailing whitespace was trimmed before parsing.',
    });
  }

  const normalized = trimmed.replace(/[a-z]/g, (ch) => ch.toUpperCase());
  if (normalized !== trimmed) {
    issues.push({
      code: 'INPUT_UPPERCASED',
      severity: 'info',
      field: 'input',
      rawValue: trimmed,
      message: 'Lowercase ASCII letters were normalized to uppercase before parsing.',
    });
  }

  // Route 1: 21-character CIN (no hyphen)
  if (normalized.length === 21 && !normalized.includes('-')) {
    const { cin, metadataConfidence } = parseCin(normalized, options, issues);
    const status = deriveStatus(issues);
    const isStructurallyValid = status !== 'INVALID';
    return {
      ...baseResult(lineNumber, rawInput, normalized),
      detectedKind: 'CIN',
      status,
      isStructurallyValid,
      metadataConfidence: isStructurallyValid ? metadataConfidence : 'not_applicable',
      issues,
      cin,
    };
  }

  // Route 2: Hyphenated LLPIN candidate
  if (normalized.includes('-') && normalized.length >= 6 && normalized.length <= 9) {
    const llpin = parseHyphenatedLlpin(normalized, false, issues);
    const status = deriveStatus(issues);
    const isStructurallyValid = status !== 'INVALID';
    return {
      ...baseResult(lineNumber, rawInput, normalized),
      detectedKind: 'LLPIN',
      status,
      isStructurallyValid,
      metadataConfidence: isStructurallyValid ? 'format_only' : 'not_applicable',
      issues,
      llpin,
    };
  }

  // Route 3: Unhyphenated 7-character LLPIN candidate
  if (normalized.length === 7 && RE_UNHYPHENATED_LLPIN.test(normalized)) {
    if (options.strictLlpinHyphen) {
      issues.push({
        code: 'LLPIN_MISSING_HYPHEN',
        severity: 'error',
        field: 'hyphen',
        rawValue: normalized,
        message: `Strict LLPIN mode requires a hyphen in canonical format AAA-1234 (got "${normalized}").`,
      });
      return {
        ...baseResult(lineNumber, rawInput, normalized),
        detectedKind: 'LLPIN',
        status: 'INVALID',
        isStructurallyValid: false,
        metadataConfidence: 'not_applicable',
        issues,
      };
    }

    const withHyphen = `${normalized.slice(0, 3)}-${normalized.slice(3)}`;
    issues.push({
      code: 'LLPIN_HYPHEN_INSERTED',
      severity: 'info',
      field: 'hyphen',
      rawValue: normalized,
      message: `Hyphen inserted to normalize "${normalized}" to canonical LLPIN format "${withHyphen}" (UX normalization, not an official MCA rule).`,
    });
    const llpin = parseHyphenatedLlpin(withHyphen, true, issues);
    const status = deriveStatus(issues);
    const isStructurallyValid = status !== 'INVALID';
    return {
      ...baseResult(lineNumber, rawInput, withHyphen),
      detectedKind: 'LLPIN',
      status,
      isStructurallyValid,
      metadataConfidence: isStructurallyValid ? 'format_only' : 'not_applicable',
      issues,
      llpin,
    };
  }

  // Route 4: Recognized unsupported Foreign Company Registration Number (FCRN)
  if (normalized.length === 6 && RE_FCRN.test(normalized)) {
    issues.push({
      code: 'UNSUPPORTED_FORMAT_FCRN',
      severity: 'error',
      field: 'input',
      rawValue: normalized,
      message: `Identifier "${normalized}" matches the 6-character FCRN (Foreign Company Registration Number) pattern, which is unsupported by this CIN/LLPIN parser.`,
    });
    return {
      ...baseResult(lineNumber, rawInput, normalized),
      detectedKind: 'UNSUPPORTED',
      status: 'INVALID',
      isStructurallyValid: false,
      metadataConfidence: 'not_applicable',
      issues,
    };
  }

  // Route 5: CIN-like wrong length (19, 20, 22, 23 ASCII-letter-prefixed without hyphen)
  if (
    !normalized.includes('-') &&
    RE_STARTS_WITH_ASCII_UPPER.test(normalized) &&
    (normalized.length === 19 ||
      normalized.length === 20 ||
      normalized.length === 22 ||
      normalized.length === 23)
  ) {
    issues.push({
      code: 'CIN_INVALID_LENGTH',
      severity: 'error',
      field: 'input',
      rawValue: normalized,
      message: `Invalid CIN length (${normalized.length}). A CIN must be exactly 21 characters.`,
    });
    return {
      ...baseResult(lineNumber, rawInput, normalized),
      detectedKind: 'CIN',
      status: 'INVALID',
      isStructurallyValid: false,
      metadataConfidence: 'not_applicable',
      issues,
    };
  }

  // Fallback: Unsupported format
  issues.push({
    code: 'UNSUPPORTED_FORMAT',
    severity: 'error',
    field: 'input',
    rawValue: normalized,
    message: `Unsupported identifier format "${normalized}". Expected a 21-character CIN or an LLPIN (AAA-1234).`,
  });
  return {
    ...baseResult(lineNumber, rawInput, normalized),
    detectedKind: 'UNSUPPORTED',
    status: 'INVALID',
    isStructurallyValid: false,
    metadataConfidence: 'not_applicable',
    issues,
  };
}

/**
 * Splits multi-line input on CRLF, LF, or CR and parses each line deterministically,
 * preserving 1-based line numbers.
 */
export function parseBatch(
  input: string,
  options?: Partial<ParserOptions>,
): ParseResult[] {
  const resolvedOptions: ParserOptions = {
    currentYear: options?.currentYear ?? getCurrentYearIST(),
    strictLlpinHyphen: options?.strictLlpinHyphen ?? false,
  };

  if (input.length === 0) {
    return [];
  }

  return input
    .split(/\r\n|\n|\r/)
    .map((line, index) => parseIdentifier(line, index + 1, resolvedOptions));
}
