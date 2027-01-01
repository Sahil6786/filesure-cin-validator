import { describe, expect, it } from 'vitest';
import {
  getCurrentYearIST,
  parseBatch,
  parseIdentifier,
  type IdentifierKind,
  type IssueCode,
  type MetadataConfidence,
  type ParserOptions,
  type ParseResult,
  type ValidationSeverity,
  type ValidationStatus,
} from '../index';

const BASE_OPTIONS: ParserOptions = {
  currentYear: 2026,
  strictLlpinHyphen: false,
};

interface ExpectedIssue {
  code: IssueCode;
  severity: ValidationSeverity;
}

interface ParserCase {
  id: number;
  label: string;
  input: string;
  source: 'Published' | 'Synthetic';
  options?: ParserOptions;
  expectedKind: IdentifierKind;
  expectedStatus: ValidationStatus;
  expectedStructurallyValid: boolean;
  expectedMetadataConfidence: MetadataConfidence;
  expectedNormalized?: string;
  expectedIssues: ExpectedIssue[];
  assertExtra?: (result: ParseResult) => void;
}

function assertGlobalInvariants(result: ParseResult): void {
  // Axis 3: Live MCA verification is never performed offline.
  expect(result.mcaVerificationStatus).toBe('not_performed');
  expect(result.mcaDatabaseVerified).toBe(false);
  expect(result.activeStatusVerified).toBe(false);

  // Axis 2: metadataConfidence describes decoded metadata only.
  if (result.status === 'INVALID' || result.status === 'EMPTY') {
    expect(result.metadataConfidence).toBe('not_applicable');
  }
  if (result.detectedKind === 'LLPIN' && result.isStructurallyValid) {
    expect(result.metadataConfidence).toBe('format_only');
    expect(result.llpin).toBeDefined();
    expect(Object.keys(result.llpin!).sort()).toEqual([
      'prefix',
      'separator',
      'serialNumber',
    ]);
  }
  if (result.cin) {
    expect(result.cin.industryCode.description).toBeNull();
    expect(result.cin.industryCode.nicVersionKnown).toBe(false);
  }

  // Status derivation consistency: error -> INVALID; warning -> VALID_WITH_WARNINGS; info-only/none -> VALID.
  if (result.detectedKind !== 'EMPTY') {
    const hasError = result.issues.some((i) => i.severity === 'error');
    const hasWarning = result.issues.some((i) => i.severity === 'warning');
    if (hasError) {
      expect(result.status).toBe('INVALID');
      expect(result.isStructurallyValid).toBe(false);
    } else if (hasWarning) {
      expect(result.status).toBe('VALID_WITH_WARNINGS');
      expect(result.isStructurallyValid).toBe(true);
    } else {
      expect(result.status).toBe('VALID');
      expect(result.isStructurallyValid).toBe(true);
    }
  }
}

const ALL_CASES: ParserCase[] = [
  // --- 4A. Original Research Cases (1–33) ---
  {
    id: 1,
    label: 'Published CIN — Reliance Industries Limited',
    input: 'L17110MH1973PLC019786',
    source: 'Published',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
  },
  {
    id: 2,
    label: 'Published CIN — TCS Limited',
    input: 'L22210MH1995PLC084781',
    source: 'Published',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
  },
  {
    id: 3,
    label: 'Published CIN — Bombay Burmah (1863, NIC 99999)',
    input: 'L99999MH1863PLC000002',
    source: 'Published',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [{ code: 'CIN_PLACEHOLDER_NIC_CODE', severity: 'info' }],
  },
  {
    id: 4,
    label: 'Published CIN — Wikipedia example (L + PTC unusual pairing)',
    input: 'L01631KA2010PTC096843',
    source: 'Published',
    expectedKind: 'CIN',
    expectedStatus: 'VALID_WITH_WARNINGS',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [{ code: 'CIN_UNUSUAL_LISTING_TYPE_PAIR', severity: 'warning' }],
  },
  {
    id: 5,
    label: 'Synthetic CIN — OPC',
    input: 'U62011KA2024OPC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
  },
  {
    id: 6,
    label: 'Synthetic CIN — NPL (Section 8)',
    input: 'U74999DL2020NPL123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
  },
  {
    id: 7,
    label: 'Synthetic CIN — GOI',
    input: 'U74999MH2018GOI000123',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
  },
  {
    id: 8,
    label: 'Synthetic CIN — SGC',
    input: 'U74999TN2019SGC000456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
  },
  {
    id: 9,
    label: 'Synthetic CIN — FTC',
    input: 'U74999KA2021FTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
  },
  {
    id: 10,
    label: 'Synthetic CIN — FLC (ambiguous secondary descriptions)',
    input: 'U65923MH2005FLC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'ambiguous',
    expectedIssues: [{ code: 'CIN_AMBIGUOUS_COMPANY_TYPE_DESC', severity: 'info' }],
    assertExtra: (res) => {
      expect(res.cin?.companyType.hasConflict).toBe(true);
      expect(res.cin?.companyType.possibleMappings?.length).toBe(2);
    },
  },
  {
    id: 11,
    label: 'Synthetic CIN — TS (Telangana)',
    input: 'U74999TS2020PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
  },
  {
    id: 12,
    label: 'Synthetic CIN — TG (Telangana historical/alt)',
    input: 'U74999TG2014PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
  },
  {
    id: 13,
    label: 'Synthetic CIN — MR (2026 RoC Mumbai-II, secondary-reported)',
    input: 'U74999MR2026PTC000001',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_reported',
    expectedIssues: [{ code: 'CIN_SECONDARY_ROC_CODE', severity: 'info' }],
  },
  {
    id: 14,
    label: 'Synthetic CIN — ME (conflicting Nagpur / Meghalaya legacy TIN)',
    input: 'U74999ME2026PTC000001',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'ambiguous',
    expectedIssues: [
      { code: 'CIN_SECONDARY_ROC_CODE', severity: 'info' },
      { code: 'CIN_CONFLICTING_STATE_CODE', severity: 'info' },
    ],
    assertExtra: (res) => {
      expect(res.cin?.stateCode.hasConflict).toBe(true);
      const labels = res.cin?.stateCode.possibleMappings?.map((m) => m.label) ?? [];
      expect(labels).toContain('RoC Nagpur (Maharashtra)');
      expect(labels).toContain('Meghalaya (legacy VAT/TIN code)');
    },
  },
  {
    id: 15,
    label: 'Synthetic CIN — Unknown alphabetic state code ZZ (warning, valid structure)',
    input: 'U74999ZZ2022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID_WITH_WARNINGS',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'unknown',
    expectedIssues: [{ code: 'CIN_UNKNOWN_STATE_CODE', severity: 'warning' }],
  },
  {
    id: 16,
    label: 'Synthetic CIN — Unknown alphabetic company type XYZ (warning, valid structure)',
    input: 'U74999MH2022XYZ123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID_WITH_WARNINGS',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'unknown',
    expectedIssues: [{ code: 'CIN_UNKNOWN_COMPANY_TYPE', severity: 'warning' }],
  },
  {
    id: 17,
    label: 'Synthetic CIN — Non-alpha company type P1C',
    input: 'U74999MH2022P1C123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'CIN_INVALID_COMPANY_TYPE_FORMAT', severity: 'error' }],
  },
  {
    id: 18,
    label: 'Synthetic CIN — Invalid listing status X',
    input: 'X74999MH2022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'CIN_INVALID_LISTING_STATUS', severity: 'error' }],
  },
  {
    id: 19,
    label: 'Synthetic CIN — Non-numeric NIC code 74A99',
    input: 'U74A99MH2022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'CIN_INVALID_INDUSTRY_CODE', severity: 'error' }],
  },
  {
    id: 20,
    label: 'Synthetic CIN — Non-alpha state code M1',
    input: 'U74999M12022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'CIN_INVALID_STATE_FORMAT', severity: 'error' }],
  },
  {
    id: 21,
    label: 'Synthetic CIN — Non-numeric year 202A',
    input: 'U74999MH202APTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'CIN_INVALID_YEAR_FORMAT', severity: 'error' }],
  },
  {
    id: 22,
    label: 'Synthetic CIN — Future year 2027 (currentYear = 2026)',
    input: 'U74999MH2027PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'CIN_FUTURE_YEAR', severity: 'error' }],
  },
  {
    id: 23,
    label: 'Synthetic CIN — Year 0000',
    input: 'U74999MH0000PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'CIN_INVALID_YEAR_VALUE', severity: 'error' }],
  },
  {
    id: 24,
    label: 'Synthetic CIN — Non-numeric registration number 12345A',
    input: 'U74999MH2022PTC12345A',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'CIN_INVALID_REG_NUMBER', severity: 'error' }],
  },
  {
    id: 25,
    label: 'Synthetic CIN — Invalid length 20',
    input: 'U74999MH2022PTC12345',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'CIN_INVALID_LENGTH', severity: 'error' }],
  },
  {
    id: 26,
    label: 'Synthetic CIN — Whitespace trimmed & lowercase uppercased',
    input: '  u74999mh2022ptc123456  ',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedNormalized: 'U74999MH2022PTC123456',
    expectedIssues: [
      { code: 'INPUT_TRIMMED', severity: 'info' },
      { code: 'INPUT_UPPERCASED', severity: 'info' },
    ],
  },
  {
    id: 27,
    label: 'Synthetic LLPIN — Canonical AAA-1234',
    input: 'AAA-1234',
    source: 'Synthetic',
    expectedKind: 'LLPIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'format_only',
    expectedNormalized: 'AAA-1234',
    expectedIssues: [],
    assertExtra: (res) => {
      expect(res.llpin).toEqual({
        prefix: { raw: 'AAA', isValidFormat: true },
        separator: { raw: '-', wasInserted: false },
        serialNumber: { raw: '1234', isValidFormat: true },
      });
    },
  },
  {
    id: 28,
    label: 'Synthetic LLPIN — Lowercase unhyphenated aab1234 (relaxed default)',
    input: 'aab1234',
    source: 'Synthetic',
    expectedKind: 'LLPIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'format_only',
    expectedNormalized: 'AAB-1234',
    expectedIssues: [
      { code: 'INPUT_UPPERCASED', severity: 'info' },
      { code: 'LLPIN_HYPHEN_INSERTED', severity: 'info' },
    ],
    assertExtra: (res) => {
      expect(res.llpin?.separator.wasInserted).toBe(true);
    },
  },
  {
    id: 29,
    label: 'Synthetic LLPIN — Invalid prefix A1A-1234',
    input: 'A1A-1234',
    source: 'Synthetic',
    expectedKind: 'LLPIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'LLPIN_INVALID_PREFIX', severity: 'error' }],
  },
  {
    id: 30,
    label: 'Synthetic LLPIN — Invalid serial AAA-12A4',
    input: 'AAA-12A4',
    source: 'Synthetic',
    expectedKind: 'LLPIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'LLPIN_INVALID_SERIAL', severity: 'error' }],
  },
  {
    id: 31,
    label: 'Synthetic FCRN — Unsupported F04662',
    input: 'F04662',
    source: 'Synthetic',
    expectedKind: 'UNSUPPORTED',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'UNSUPPORTED_FORMAT_FCRN', severity: 'error' }],
  },
  {
    id: 32,
    label: 'Synthetic — Whitespace-only line',
    input: '   ',
    source: 'Synthetic',
    expectedKind: 'EMPTY',
    expectedStatus: 'EMPTY',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'EMPTY_LINE', severity: 'info' }],
  },
  {
    id: 33,
    label: 'Synthetic — Unsupported string HELLO123',
    input: 'HELLO123',
    source: 'Synthetic',
    expectedKind: 'UNSUPPORTED',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'UNSUPPORTED_FORMAT', severity: 'error' }],
  },

  // --- 4B. Regression Cases (34–54, all Synthetic) ---
  {
    id: 34,
    label: 'Synthetic CIN — DC (2026 RoC Delhi-II, secondary-reported)',
    input: 'U74999DC2026PTC000001',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_reported',
    expectedIssues: [{ code: 'CIN_SECONDARY_ROC_CODE', severity: 'info' }],
  },
  {
    id: 35,
    label: 'Synthetic CIN — UW (2026 RoC UP-II / Noida, secondary-reported)',
    input: 'U74999UW2026PTC000001',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_reported',
    expectedIssues: [{ code: 'CIN_SECONDARY_ROC_CODE', severity: 'info' }],
  },
  {
    id: 36,
    label: 'Synthetic CIN — WR (2026 RoC Kolkata-II, secondary-reported)',
    input: 'U74999WR2026PTC000001',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_reported',
    expectedIssues: [{ code: 'CIN_SECONDARY_ROC_CODE', severity: 'info' }],
  },
  {
    id: 37,
    label: 'Synthetic CIN — PN (RoC Pune, secondary-reported)',
    input: 'U74999PN2025PTC000001',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_reported',
    expectedIssues: [{ code: 'CIN_SECONDARY_ROC_CODE', severity: 'info' }],
  },
  {
    id: 38,
    label: 'Synthetic CIN — TZ (RoC Coimbatore, secondary-reported)',
    input: 'U74999TZ2025PTC000001',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_reported',
    expectedIssues: [{ code: 'CIN_SECONDARY_ROC_CODE', severity: 'info' }],
  },
  {
    id: 39,
    label: 'Synthetic CIN — OD (Odisha variant, secondary-reported)',
    input: 'U74999OD2022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_reported',
    expectedIssues: [{ code: 'CIN_SECONDARY_ROC_CODE', severity: 'info' }],
  },
  {
    id: 40,
    label: 'Synthetic CIN — LA (Ladakh unverified alias)',
    input: 'U74999LA2022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID_WITH_WARNINGS',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'unverified',
    expectedIssues: [{ code: 'CIN_UNVERIFIED_STATE_ALIAS', severity: 'warning' }],
  },
  {
    id: 41,
    label: 'Synthetic CIN — CG (Chhattisgarh RTO alias, unverified)',
    input: 'U74999CG2022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID_WITH_WARNINGS',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'unverified',
    expectedIssues: [{ code: 'CIN_UNVERIFIED_STATE_ALIAS', severity: 'warning' }],
  },
  {
    id: 42,
    label: 'Synthetic CIN — UK (Uttarakhand RTO alias, unverified)',
    input: 'U74999UK2022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID_WITH_WARNINGS',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'unverified',
    expectedIssues: [{ code: 'CIN_UNVERIFIED_STATE_ALIAS', severity: 'warning' }],
  },
  {
    id: 43,
    label: 'Synthetic CIN — DH (DNH & DD ISO alias, unverified)',
    input: 'U74999DH2022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID_WITH_WARNINGS',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'unverified',
    expectedIssues: [{ code: 'CIN_UNVERIFIED_STATE_ALIAS', severity: 'warning' }],
  },
  {
    id: 44,
    label: 'Synthetic CIN — CH must map to Chandigarh (not Chhattisgarh)',
    input: 'U74999CH2022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
    assertExtra: (res) => {
      expect(res.cin?.stateCode.entry?.name).toBe('Chandigarh');
    },
  },
  {
    id: 45,
    label: 'Synthetic CIN — CT must map to Chhattisgarh',
    input: 'U74999CT2022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
    assertExtra: (res) => {
      expect(res.cin?.stateCode.entry?.name).toBe('Chhattisgarh');
    },
  },
  {
    id: 46,
    label: 'Synthetic CIN — ML must map to Meghalaya',
    input: 'U74999ML2022PTC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [],
    assertExtra: (res) => {
      expect(res.cin?.stateCode.entry?.name).toBe('Meghalaya');
    },
  },
  {
    id: 47,
    label: 'Synthetic CIN — Unknown state QQ + unknown company type ZZZ',
    input: 'U74999QQ2022ZZZ123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID_WITH_WARNINGS',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'unknown',
    expectedIssues: [
      { code: 'CIN_UNKNOWN_STATE_CODE', severity: 'warning' },
      { code: 'CIN_UNKNOWN_COMPANY_TYPE', severity: 'warning' },
    ],
  },
  {
    id: 48,
    label: 'Synthetic CIN — OPC with year < 2014 (info only, VALID)',
    input: 'U62011KA2010OPC123456',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [{ code: 'CIN_ANACHRONISTIC_COMPANY_TYPE', severity: 'info' }],
  },
  {
    id: 49,
    label: 'Synthetic CIN — Year < 1850 (warning, still structurally valid)',
    input: 'U99999MH1840PLC000001',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID_WITH_WARNINGS',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [
      { code: 'CIN_PLACEHOLDER_NIC_CODE', severity: 'info' },
      { code: 'CIN_VERY_EARLY_YEAR', severity: 'warning' },
    ],
  },
  {
    id: 50,
    label: 'Synthetic CIN — NIC 00000 and reg serial 000000 (info only, VALID)',
    input: 'U00000MH2020PTC000000',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'secondary_established',
    expectedIssues: [
      { code: 'CIN_PLACEHOLDER_NIC_CODE', severity: 'info' },
      { code: 'CIN_ZERO_REG_NUMBER', severity: 'info' },
    ],
  },
  {
    id: 51,
    label: 'Synthetic CIN — All six structural errors reported simultaneously',
    input: 'Z74A99M1202BP1C12345Q',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [
      { code: 'CIN_INVALID_LISTING_STATUS', severity: 'error' },
      { code: 'CIN_INVALID_INDUSTRY_CODE', severity: 'error' },
      { code: 'CIN_INVALID_STATE_FORMAT', severity: 'error' },
      { code: 'CIN_INVALID_YEAR_FORMAT', severity: 'error' },
      { code: 'CIN_INVALID_COMPANY_TYPE_FORMAT', severity: 'error' },
      { code: 'CIN_INVALID_REG_NUMBER', severity: 'error' },
    ],
  },
  {
    id: 52,
    label: 'Synthetic CIN — Fullwidth Unicode digit rejected (ASCII-only guard)',
    input: 'U74999MH2022PTC12345０',
    source: 'Synthetic',
    expectedKind: 'CIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'CIN_INVALID_REG_NUMBER', severity: 'error' }],
  },
  {
    id: 53,
    label: 'Synthetic LLPIN — Unhyphenated AAB1234 rejected in strictLlpinHyphen mode',
    input: 'AAB1234',
    source: 'Synthetic',
    options: { currentYear: 2026, strictLlpinHyphen: true },
    expectedKind: 'LLPIN',
    expectedStatus: 'INVALID',
    expectedStructurallyValid: false,
    expectedMetadataConfidence: 'not_applicable',
    expectedIssues: [{ code: 'LLPIN_MISSING_HYPHEN', severity: 'error' }],
  },
  {
    id: 54,
    label: 'Synthetic LLPIN — Canonical AAA-0000 accepted with info issue (VALID)',
    input: 'AAA-0000',
    source: 'Synthetic',
    expectedKind: 'LLPIN',
    expectedStatus: 'VALID',
    expectedStructurallyValid: true,
    expectedMetadataConfidence: 'format_only',
    expectedIssues: [{ code: 'LLPIN_ZERO_SERIAL', severity: 'info' }],
  },
];

describe('FileSure parser — Cases 1–54', () => {
  for (const tc of ALL_CASES) {
    it(`Case ${tc.id} [${tc.source}]: ${tc.label}`, () => {
      const result = parseIdentifier(tc.input, tc.id, tc.options ?? BASE_OPTIONS);

      expect(result.detectedKind).toBe(tc.expectedKind);
      expect(result.status).toBe(tc.expectedStatus);
      expect(result.isStructurallyValid).toBe(tc.expectedStructurallyValid);
      expect(result.metadataConfidence).toBe(tc.expectedMetadataConfidence);
      if (tc.expectedNormalized !== undefined) {
        expect(result.normalizedInput).toBe(tc.expectedNormalized);
      }

      const actualIssues = result.issues.map(({ code, severity }) => ({ code, severity }));
      expect(actualIssues).toEqual(tc.expectedIssues);

      assertGlobalInvariants(result);
      tc.assertExtra?.(result);
    });
  }
});

describe('FileSure parser — Environment & invariant checks (3 checks)', () => {
  it('Check A: BH and MI legacy TIN aliases emit CIN_UNVERIFIED_STATE_ALIAS (warning) with valid structure', () => {
    for (const code of ['BH', 'MI'] as const) {
      const res = parseIdentifier(`U74999${code}2022PTC123456`, 1, BASE_OPTIONS);
      expect(res.status).toBe('VALID_WITH_WARNINGS');
      expect(res.isStructurallyValid).toBe(true);
      expect(res.metadataConfidence).toBe('unverified');
      expect(res.issues.map(({ code: c, severity }) => ({ code: c, severity }))).toEqual([
        { code: 'CIN_UNVERIFIED_STATE_ALIAS', severity: 'warning' },
      ]);
      assertGlobalInvariants(res);
    }
  });

  it('Check B: Asia/Kolkata IST year rollover controls CIN_FUTURE_YEAR boundary', () => {
    // 2026-12-31T20:00:00Z === 2027-01-01T01:30:00+05:30 (IST year 2027)
    const istYearAfterRollover = getCurrentYearIST(new Date('2026-12-31T20:00:00Z'));
    // 2026-12-31T17:00:00Z === 2026-12-31T22:30:00+05:30 (IST year 2026)
    const istYearBeforeRollover = getCurrentYearIST(new Date('2026-12-31T17:00:00Z'));

    expect(istYearAfterRollover).toBe(2027);
    expect(istYearBeforeRollover).toBe(2026);

    const after = parseIdentifier('U74999MH2027PTC123456', 1, {
      currentYear: istYearAfterRollover,
    });
    expect(after.status).toBe('VALID');
    expect(after.isStructurallyValid).toBe(true);
    assertGlobalInvariants(after);

    const before = parseIdentifier('U74999MH2027PTC123456', 1, {
      currentYear: istYearBeforeRollover,
    });
    expect(before.status).toBe('INVALID');
    expect(before.isStructurallyValid).toBe(false);
    expect(before.issues.map((i) => i.code)).toContain('CIN_FUTURE_YEAR');
    assertGlobalInvariants(before);
  });

  it('Check C: Multi-line CRLF/LF batch preserves line numbers, warns on L+OPC, and invents no extra pairing restrictions', () => {
    const batch = [
      'U74999MH2022PTC123456',
      '',
      'L62011KA2024OPC123456',
      'L74999MH2020GOI000123',
      'AAA-1234',
    ].join('\r\n');

    const results = parseBatch(batch, { currentYear: 2026 });
    expect(results).toHaveLength(5);
    expect(results.map((r) => r.lineNumber)).toEqual([1, 2, 3, 4, 5]);
    expect(results[1].status).toBe('EMPTY');

    // L + OPC emits warning (approved pair) while staying structurally valid
    expect(results[2].status).toBe('VALID_WITH_WARNINGS');
    expect(results[2].isStructurallyValid).toBe(true);
    expect(results[2].issues.map(({ code, severity }) => ({ code, severity }))).toEqual([
      { code: 'CIN_UNUSUAL_LISTING_TYPE_PAIR', severity: 'warning' },
    ]);

    // L + GOI emits no pairing warning (no invented restrictions)
    expect(results[3].status).toBe('VALID');
    expect(results[3].issues).toEqual([]);

    // Ensure no unapproved pairing warnings exist for other combinations
    for (const pair of [
      'L74999MH2020PLC123456',
      'U74999MH2020PLC123456',
      'L74999MH2020SGC123456',
      'L74999MH2020NPL123456',
      'L74999MH2020FTC123456',
      'L74999MH2020GAP123456',
      'L74999MH2020GAT123456',
      'L74999MH2020ULL123456',
      'L74999MH2020ULT123456',
      'L74999MH2020ZZZ123456',
    ]) {
      const r = parseIdentifier(pair, 1, BASE_OPTIONS);
      expect(r.issues.some((i) => i.code === 'CIN_UNUSUAL_LISTING_TYPE_PAIR')).toBe(false);
    }

    // Empty batch returns empty array
    expect(parseBatch('', { currentYear: 2026 })).toEqual([]);

    for (const res of results) {
      assertGlobalInvariants(res);
    }
  });
});
