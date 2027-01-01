export type IdentifierKind = 'CIN' | 'LLPIN' | 'EMPTY' | 'UNSUPPORTED';

export type ValidationSeverity = 'error' | 'warning' | 'info';

export type ValidationStatus =
  | 'VALID'
  | 'VALID_WITH_WARNINGS'
  | 'INVALID'
  | 'EMPTY';

/**
 * Describes source confidence in decoded dictionary metadata ONLY.
 * Never implies that an identifier is registered, genuine, or verified by MCA.
 */
export type MetadataConfidence =
  | 'secondary_established'
  | 'secondary_reported'
  | 'ambiguous'
  | 'unverified'
  | 'unknown'
  | 'format_only'
  | 'not_applicable';

export type SegmentVerificationTier =
  | 'secondary_established'
  | 'secondary_reported'
  | 'ambiguous'
  | 'unverified';

export type McaVerificationStatus = 'not_performed';

export type IssueCode =
  | 'EMPTY_LINE'
  | 'INPUT_TRIMMED'
  | 'INPUT_UPPERCASED'
  | 'CIN_INVALID_LENGTH'
  | 'CIN_INVALID_LISTING_STATUS'
  | 'CIN_INVALID_INDUSTRY_CODE'
  | 'CIN_INVALID_STATE_FORMAT'
  | 'CIN_UNKNOWN_STATE_CODE'
  | 'CIN_UNVERIFIED_STATE_ALIAS'
  | 'CIN_SECONDARY_ROC_CODE'
  | 'CIN_CONFLICTING_STATE_CODE'
  | 'CIN_INVALID_YEAR_FORMAT'
  | 'CIN_INVALID_YEAR_VALUE'
  | 'CIN_FUTURE_YEAR'
  | 'CIN_VERY_EARLY_YEAR'
  | 'CIN_INVALID_COMPANY_TYPE_FORMAT'
  | 'CIN_UNKNOWN_COMPANY_TYPE'
  | 'CIN_AMBIGUOUS_COMPANY_TYPE_DESC'
  | 'CIN_INVALID_REG_NUMBER'
  | 'CIN_ZERO_REG_NUMBER'
  | 'CIN_PLACEHOLDER_NIC_CODE'
  | 'CIN_UNUSUAL_LISTING_TYPE_PAIR'
  | 'CIN_ANACHRONISTIC_COMPANY_TYPE'
  | 'LLPIN_MISSING_HYPHEN'
  | 'LLPIN_HYPHEN_INSERTED'
  | 'LLPIN_INVALID_PREFIX'
  | 'LLPIN_INVALID_SERIAL'
  | 'LLPIN_MALFORMED'
  | 'LLPIN_ZERO_SERIAL'
  | 'UNSUPPORTED_FORMAT_FCRN'
  | 'UNSUPPORTED_FORMAT';

export interface ValidationIssue {
  code: IssueCode;
  severity: ValidationSeverity;
  field?:
    | 'input'
    | 'listingStatus'
    | 'industryCode'
    | 'stateCode'
    | 'incorporationYear'
    | 'companyType'
    | 'registrationNumber'
    | 'prefix'
    | 'serialNumber'
    | 'hyphen';
  message: string;
  rawValue?: string;
}

export interface PossibleMapping {
  label: string;
  sourceType: 'secondary_reported' | 'external_tin_legacy' | 'secondary_conflicting';
  note: string;
}

export interface StateCodeEntry {
  code: string;
  name: string;
  jurisdictionType:
    | 'state'
    | 'ut'
    | 'former_ut'
    | 'roc_subjurisdiction'
    | 'ambiguous'
    | 'external_alias';
  verificationTier: SegmentVerificationTier;
  isHistorical?: boolean;
  hasConflict?: boolean;
  possibleMappings?: readonly PossibleMapping[];
  notes?: string;
}

export interface CompanyTypeEntry {
  code: string;
  label: string;
  description: string;
  verificationTier: SegmentVerificationTier;
  hasConflict?: boolean;
  possibleMappings?: readonly PossibleMapping[];
  notes?: string;
}

export interface ListingStatusEntry {
  code: 'L' | 'U';
  label: 'Listed' | 'Unlisted';
  description: string;
}

export interface ParsedCinSegments {
  listingStatus: {
    raw: string;
    isValidFormat: boolean;
    entry?: ListingStatusEntry;
  };
  industryCode: {
    raw: string;
    isValidFormat: boolean;
    /** Intentionally always null — no NIC descriptions are invented or projected globally. */
    description: null;
    /** Intentionally always false — CINs do not encode which NIC revision was used. */
    nicVersionKnown: false;
  };
  stateCode: {
    raw: string;
    isValidFormat: boolean;
    isKnown: boolean;
    hasConflict: boolean;
    possibleMappings?: readonly PossibleMapping[];
    entry?: StateCodeEntry;
  };
  incorporationYear: {
    raw: string;
    isValidFormat: boolean;
    value: number | null;
  };
  companyType: {
    raw: string;
    isValidFormat: boolean;
    isKnown: boolean;
    hasConflict: boolean;
    possibleMappings?: readonly PossibleMapping[];
    entry?: CompanyTypeEntry;
  };
  registrationNumber: {
    raw: string;
    isValidFormat: boolean;
  };
}

/**
 * Strictly limited to information actually encoded inside an LLPIN.
 * Does not contain state, year, listing status, industry, entity sub-type, or partner fields.
 */
export interface ParsedLlpinSegments {
  prefix: {
    raw: string;
    isValidFormat: boolean;
  };
  separator: {
    raw: string;
    wasInserted: boolean;
  };
  serialNumber: {
    raw: string;
    isValidFormat: boolean;
  };
}

export interface ParserOptions {
  /** Current calendar year (evaluate in Asia/Kolkata IST for consistency). */
  currentYear: number;
  /** If true, reject unhyphenated 7-char LLPINs (default: false — normalize with info notice). */
  strictLlpinHyphen?: boolean;
}

export interface ParseResult {
  lineNumber: number;
  rawInput: string;
  normalizedInput: string;
  detectedKind: IdentifierKind;
  status: ValidationStatus;
  /** Axis 1: Structural format validity only. */
  isStructurallyValid: boolean;
  /**
   * Axis 2: Confidence in decoded dictionary metadata only.
   * Never implies that an identifier is registered, genuine, or verified by MCA.
   */
  metadataConfidence: MetadataConfidence;
  /** Axis 3: Live MCA registration verification status (never performed offline). */
  mcaVerificationStatus: McaVerificationStatus;
  mcaDatabaseVerified: false;
  activeStatusVerified: false;
  issues: ValidationIssue[];
  cin?: ParsedCinSegments;
  llpin?: ParsedLlpinSegments;
}
