import { describe, expect, it } from 'vitest';
import {
  escapeCsvCell,
  formatRowsAsCsv,
  formatRowsAsText,
  tokenizeInput,
  validateBatchInput,
} from '../batch';

describe('batch utilities', () => {
  it('splits newlines, commas, and spaces while preserving single-line padding', () => {
    expect(tokenizeInput('  u74999mh2022ptc123456  ')).toEqual([
      { lineNumber: 1, value: '  u74999mh2022ptc123456  ' },
    ]);

    expect(tokenizeInput('L17110MH1973PLC019786, AAA-1234  U62011KA2024OPC123456')).toEqual([
      { lineNumber: 1, value: 'L17110MH1973PLC019786' },
      { lineNumber: 1, value: 'AAA-1234' },
      { lineNumber: 1, value: 'U62011KA2024OPC123456' },
    ]);

    expect(tokenizeInput('U74999MH2022PTC123456\r\n\r\nAAA-1234')).toEqual([
      { lineNumber: 1, value: 'U74999MH2022PTC123456' },
      { lineNumber: 2, value: '' },
      { lineNumber: 3, value: 'AAA-1234' },
    ]);
  });

  it('detects case-insensitive and hyphen-normalized duplicates', () => {
    const out = validateBatchInput(
      [
        'U74999MH2022PTC123456',
        '  u74999mh2022ptc123456  ',
        'AAA-1234',
        'aaa1234',
      ].join('\n'),
      'user',
      { currentYear: 2026 },
    );

    expect(out.summary.totalIdentifiers).toBe(4);
    expect(out.summary.uniqueIdentifierCount).toBe(2);
    expect(out.summary.duplicateRowCount).toBe(2);

    expect(out.rows[0].isDuplicate).toBe(true);
    expect(out.rows[0].isSubsequentDuplicate).toBe(false);
    expect(out.rows[0].duplicateCount).toBe(2);

    expect(out.rows[1].isDuplicate).toBe(true);
    expect(out.rows[1].isSubsequentDuplicate).toBe(true);
    expect(out.rows[1].firstSeenLineNumber).toBe(1);

    expect(out.rows[3].isDuplicate).toBe(true);
    expect(out.rows[3].isSubsequentDuplicate).toBe(true);
    expect(out.rows[3].firstSeenLineNumber).toBe(3);
  });

  it('handles ambiguous ME code in summary/CSV/text without silent resolution', () => {
    const out = validateBatchInput('U74999ME2026PTC000001', 'user', { currentYear: 2026 });
    const row = out.rows[0];
    expect(row.status).toBe('VALID');
    expect(row.metadataConfidence).toBe('ambiguous');

    const csv = formatRowsAsCsv(out.rows);
    expect(csv).toContain('RoC Nagpur (Maharashtra) OR Meghalaya (legacy VAT/TIN code)');
    expect(csv).toContain('Not decoded (NIC revision not encoded in CIN)');
    expect(csv).toContain('Not performed (offline structural check only)');

    const text = formatRowsAsText(out.rows);
    expect(text).toContain('RoC Nagpur (Maharashtra) OR Meghalaya (legacy VAT/TIN code)');
    expect(text).toContain('description not decoded');
  });

  it('escapes CSV quotes/commas and neutralizes formula injection prefixes', () => {
    expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""');
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+1234')).toBe("'+1234");
    expect(escapeCsvCell('-cmd')).toBe("'-cmd");
    expect(escapeCsvCell('@evil')).toBe("'@evil");
    // Normal hyphen inside LLPIN is untouched
    expect(escapeCsvCell('AAA-1234')).toBe('AAA-1234');
  });

  it('handles large batches deterministically (250 entries)', () => {
    const lines = Array.from({ length: 250 }, (_, i) => {
      const serial = String(i + 1).padStart(6, '0');
      return i % 5 === 0
        ? `X74999MH2022PTC${serial}`
        : `U74999MH2022PTC${serial}`;
    });
    const out = validateBatchInput(lines.join('\n'), 'user', { currentYear: 2026 });
    expect(out.summary.totalIdentifiers).toBe(250);
    expect(out.summary.validCount).toBe(200);
    expect(out.summary.invalidCount).toBe(50);
  });
});
