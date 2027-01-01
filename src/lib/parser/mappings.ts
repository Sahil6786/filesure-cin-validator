import type { CompanyTypeEntry, ListingStatusEntry, StateCodeEntry } from './types';

export const MCA_VERIFICATION_DISCLAIMER =
  'Structural format check only. Does not verify existence in the MCA database, current active/strike-off status, or live stock-exchange listing status. Decoded metadata confidence reflects source reliability of the code mapping only — never whether an identifier is registered, genuine, or verified by MCA.';

export const LISTING_STATUS_MAP: Readonly<Record<'L' | 'U', ListingStatusEntry>> = {
  L: {
    code: 'L',
    label: 'Listed',
    description:
      'Encoded as listed on a recognized Indian stock exchange in MCA master records (not live trading status).',
  },
  U: {
    code: 'U',
    label: 'Unlisted',
    description:
      'Encoded as unlisted in MCA master records (listing/delisting changes may lag until updated with RoC).',
  },
};

/**
 * Approved State / UT / RoC code mappings ONLY.
 * Strictly separated into:
 * - secondary_established (Section 3A of approved specification)
 * - secondary_reported (Section 3B of approved specification)
 * - ambiguous (ME — preserves both conflicting Nagpur and Meghalaya mappings)
 */
export const STATE_CODE_MAP: Readonly<Record<string, StateCodeEntry>> = {
  // --- 3A. Established State / UT CIN Codes ---
  AN: { code: 'AN', name: 'Andaman and Nicobar Islands', jurisdictionType: 'ut', verificationTier: 'secondary_established' },
  AP: { code: 'AP', name: 'Andhra Pradesh', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  AR: { code: 'AR', name: 'Arunachal Pradesh', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  AS: { code: 'AS', name: 'Assam', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  BR: { code: 'BR', name: 'Bihar', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  CH: { code: 'CH', name: 'Chandigarh', jurisdictionType: 'ut', verificationTier: 'secondary_established', notes: 'Chandigarh UT (not Chhattisgarh).' },
  CT: { code: 'CT', name: 'Chhattisgarh', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  DD: { code: 'DD', name: 'Daman and Diu', jurisdictionType: 'former_ut', verificationTier: 'secondary_established', isHistorical: true, notes: 'Merged with Dadra and Nagar Haveli in 2020; retained in legacy CINs.' },
  DL: { code: 'DL', name: 'Delhi', jurisdictionType: 'ut', verificationTier: 'secondary_established' },
  DN: { code: 'DN', name: 'Dadra and Nagar Haveli', jurisdictionType: 'former_ut', verificationTier: 'secondary_established', isHistorical: true, notes: 'Merged with Daman and Diu in 2020; retained in legacy CINs.' },
  GA: { code: 'GA', name: 'Goa', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  GJ: { code: 'GJ', name: 'Gujarat', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  HP: { code: 'HP', name: 'Himachal Pradesh', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  HR: { code: 'HR', name: 'Haryana', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  JH: { code: 'JH', name: 'Jharkhand', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  JK: { code: 'JK', name: 'Jammu and Kashmir', jurisdictionType: 'ut', verificationTier: 'secondary_established' },
  KA: { code: 'KA', name: 'Karnataka', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  KL: { code: 'KL', name: 'Kerala', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  LD: { code: 'LD', name: 'Lakshadweep', jurisdictionType: 'ut', verificationTier: 'secondary_established' },
  MH: { code: 'MH', name: 'Maharashtra', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  ML: { code: 'ML', name: 'Meghalaya', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  MN: { code: 'MN', name: 'Manipur', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  MP: { code: 'MP', name: 'Madhya Pradesh', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  MZ: { code: 'MZ', name: 'Mizoram', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  NL: { code: 'NL', name: 'Nagaland', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  OR: { code: 'OR', name: 'Odisha', jurisdictionType: 'state', verificationTier: 'secondary_established', isHistorical: true, notes: 'Legacy/established spelling from Orissa; retained in existing CINs.' },
  PB: { code: 'PB', name: 'Punjab', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  PY: { code: 'PY', name: 'Puducherry', jurisdictionType: 'ut', verificationTier: 'secondary_established' },
  RJ: { code: 'RJ', name: 'Rajasthan', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  SK: { code: 'SK', name: 'Sikkim', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  TG: { code: 'TG', name: 'Telangana', jurisdictionType: 'state', verificationTier: 'secondary_established', isHistorical: true, notes: 'Historical/alternate Telangana code observed in MCA records.' },
  TN: { code: 'TN', name: 'Tamil Nadu', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  TR: { code: 'TR', name: 'Tripura', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  TS: { code: 'TS', name: 'Telangana', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  UP: { code: 'UP', name: 'Uttar Pradesh', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  UR: { code: 'UR', name: 'Uttarakhand', jurisdictionType: 'state', verificationTier: 'secondary_established', isHistorical: true, notes: 'Historical/legacy Uttarakhand RoC code.' },
  UT: { code: 'UT', name: 'Uttarakhand', jurisdictionType: 'state', verificationTier: 'secondary_established' },
  WB: { code: 'WB', name: 'West Bengal', jurisdictionType: 'state', verificationTier: 'secondary_established' },

  // --- 3B. Secondary-Reported Newer / Sub-State / Variant Codes ---
  PN: {
    code: 'PN',
    name: 'Maharashtra (RoC Pune)',
    jurisdictionType: 'roc_subjurisdiction',
    verificationTier: 'secondary_reported',
    notes: 'Secondary-reported sub-RoC code; not confirmed in a standalone primary MCA code table.',
  },
  TZ: {
    code: 'TZ',
    name: 'Tamil Nadu (RoC Coimbatore)',
    jurisdictionType: 'roc_subjurisdiction',
    verificationTier: 'secondary_reported',
    notes: 'Secondary-reported sub-RoC code; not confirmed in a standalone primary MCA code table.',
  },
  MR: {
    code: 'MR',
    name: 'Maharashtra (RoC Mumbai-II / Navi Mumbai)',
    jurisdictionType: 'roc_subjurisdiction',
    verificationTier: 'secondary_reported',
    notes: 'Post–Feb 16, 2026 RoC office is officially confirmed; exact 2-letter code MR is secondary-reported only.',
  },
  ME: {
    code: 'ME',
    name: 'Conflicting mappings: RoC Nagpur (Maharashtra) / Meghalaya (legacy TIN)',
    jurisdictionType: 'ambiguous',
    verificationTier: 'ambiguous',
    hasConflict: true,
    possibleMappings: [
      {
        label: 'RoC Nagpur (Maharashtra)',
        sourceType: 'secondary_reported',
        note: 'Post–Feb 16, 2026 RoC restructuring prefix reported by secondary portals; exact 2-letter code not confirmed in a primary MCA code table.',
      },
      {
        label: 'Meghalaya (legacy VAT/TIN code)',
        sourceType: 'external_tin_legacy',
        note: 'Listed as Meghalaya in ddvat.gov.in TIN table; standard MCA CIN code for Meghalaya is ML. Unverified whether ME is ever emitted for Meghalaya in CINs.',
      },
    ],
    notes: 'Ambiguous code with conflicting secondary/external mappings. Not silently resolved.',
  },
  DC: {
    code: 'DC',
    name: 'NCT of Delhi (RoC Delhi-II)',
    jurisdictionType: 'roc_subjurisdiction',
    verificationTier: 'secondary_reported',
    notes: 'Post–Feb 16, 2026 RoC office is officially confirmed; exact 2-letter code DC is secondary-reported only.',
  },
  UW: {
    code: 'UW',
    name: 'Uttar Pradesh (RoC UP-II / Noida)',
    jurisdictionType: 'roc_subjurisdiction',
    verificationTier: 'secondary_reported',
    notes: 'Post–Feb 16, 2026 RoC office is officially confirmed; exact 2-letter code UW is secondary-reported only.',
  },
  WR: {
    code: 'WR',
    name: 'West Bengal (RoC Kolkata-II)',
    jurisdictionType: 'roc_subjurisdiction',
    verificationTier: 'secondary_reported',
    notes: 'Post–Feb 16, 2026 RoC office is officially confirmed; exact 2-letter code WR is secondary-reported only.',
  },
  OD: {
    code: 'OD',
    name: 'Odisha (post-2011 renaming variant)',
    jurisdictionType: 'state',
    verificationTier: 'secondary_reported',
    notes: 'Secondary sources disagree whether MCA emits OD or continues using OR.',
  },
};

/**
 * Unverified / external-system aliases (Section 4 of approved specification).
 * Emits CIN_UNVERIFIED_STATE_ALIAS (warning) while keeping isStructurallyValid: true.
 */
export const UNVERIFIED_STATE_ALIASES: Readonly<Record<string, StateCodeEntry>> = {
  LA: {
    code: 'LA',
    name: 'Ladakh (unverified in CINs)',
    jurisdictionType: 'external_alias',
    verificationTier: 'unverified',
    notes: 'Unverified whether MCA assigns LA directly or continues using JK (RoC Jammu covers both J&K and Ladakh).',
  },
  CG: {
    code: 'CG',
    name: 'Chhattisgarh (RTO/general alias — unverified in CINs)',
    jurisdictionType: 'external_alias',
    verificationTier: 'unverified',
    notes: 'Standard CIN tables use CT for Chhattisgarh; CG is unverified for CINs.',
  },
  UK: {
    code: 'UK',
    name: 'Uttarakhand (RTO alias — unverified in CINs)',
    jurisdictionType: 'external_alias',
    verificationTier: 'unverified',
    notes: 'Standard CIN tables use UR/UT for Uttarakhand; UK is unverified for CINs.',
  },
  DH: {
    code: 'DH',
    name: 'Dadra and Nagar Haveli and Daman and Diu (ISO 3166-2:IN — unverified in CINs)',
    jurisdictionType: 'external_alias',
    verificationTier: 'unverified',
    notes: 'ISO 3166-2:IN code for merged UT; unverified whether MCA emits DH in CINs vs legacy DN/DD.',
  },
  BH: {
    code: 'BH',
    name: 'Bihar (legacy VAT/TIN alias — unverified in CINs)',
    jurisdictionType: 'external_alias',
    verificationTier: 'unverified',
    notes: 'Legacy TIN code on ddvat.gov.in; standard CIN tables use BR for Bihar.',
  },
  MI: {
    code: 'MI',
    name: 'Mizoram (legacy VAT/TIN alias — unverified in CINs)',
    jurisdictionType: 'external_alias',
    verificationTier: 'unverified',
    notes: 'Legacy TIN code on ddvat.gov.in; standard CIN tables use MZ for Mizoram.',
  },
};

/**
 * Approved non-exhaustive Company-Type code mappings ONLY (Sections 3C & 4).
 * Unknown [A-Z]{3} codes emit CIN_UNKNOWN_COMPANY_TYPE (warning), never a structural error.
 */
export const COMPANY_TYPE_MAP: Readonly<Record<string, CompanyTypeEntry>> = {
  PTC: {
    code: 'PTC',
    label: 'Private Limited Company',
    description: 'Private company limited by shares.',
    verificationTier: 'secondary_established',
  },
  PLC: {
    code: 'PLC',
    label: 'Public Limited Company',
    description: 'Public company limited by shares.',
    verificationTier: 'secondary_established',
  },
  OPC: {
    code: 'OPC',
    label: 'One Person Company',
    description: 'Single-member private company introduced under the Companies Act, 2013 (effective 2014).',
    verificationTier: 'secondary_established',
  },
  GOI: {
    code: 'GOI',
    label: 'Government of India Company',
    description: 'Company owned by the Central Government (Government of India).',
    verificationTier: 'secondary_established',
  },
  SGC: {
    code: 'SGC',
    label: 'State Government Company',
    description: 'Company owned by a State Government.',
    verificationTier: 'secondary_established',
  },
  NPL: {
    code: 'NPL',
    label: 'Not-for-Profit License Company',
    description: 'Section 8 company under the Companies Act, 2013 (legacy Section 25 under the 1956 Act).',
    verificationTier: 'secondary_established',
  },
  FTC: {
    code: 'FTC',
    label: 'Subsidiary of a Foreign Company',
    description: 'Subsidiary of a foreign company registered as a private company in India.',
    verificationTier: 'secondary_established',
  },
  FLC: {
    code: 'FLC',
    label: 'Financial Lease Company (Public Limited) — conflicting secondary descriptions',
    description:
      'Primarily documented as Financial Lease Company as Public Limited; some secondary sources loosely describe it as a foreign-company variant. Verify via MCA.',
    verificationTier: 'ambiguous',
    hasConflict: true,
    possibleMappings: [
      {
        label: 'Financial Lease Company (Public Limited)',
        sourceType: 'secondary_conflicting',
        note: 'Reported by TaxGuru, CS Pratik, and Capreetiaggarwal.',
      },
      {
        label: 'Foreign company / leasing variant',
        sourceType: 'secondary_conflicting',
        note: 'Loosely cited in some secondary corporate compliance blogs without primary MCA confirmation.',
      },
    ],
  },
  GAP: {
    code: 'GAP',
    label: 'General Association — Public',
    description: 'Public company limited by guarantee / general association.',
    verificationTier: 'secondary_reported',
  },
  GAT: {
    code: 'GAT',
    label: 'General Association — Private',
    description: 'Private company limited by guarantee / general association.',
    verificationTier: 'secondary_reported',
  },
  ULL: {
    code: 'ULL',
    label: 'Public Limited Company with Unlimited Liability',
    description: 'Public company with unlimited member liability.',
    verificationTier: 'secondary_reported',
  },
  ULT: {
    code: 'ULT',
    label: 'Private Company with Unlimited Liability',
    description: 'Private company with unlimited member liability.',
    verificationTier: 'secondary_reported',
  },
};

/**
 * Complete approved set of unusual (listingStatus, companyType) warning pairs.
 * Do NOT add additional restrictions without specification approval.
 */
export const UNUSUAL_LISTING_TYPE_PAIRS: ReadonlySet<string> = new Set([
  'L:PTC',
  'L:OPC',
]);

export const PLACEHOLDER_NIC_CODES: ReadonlySet<string> = new Set([
  '00000',
  '99999',
]);
