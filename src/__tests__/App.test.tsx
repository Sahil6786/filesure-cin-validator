import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

function mockClipboardWrite() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
  return writeText;
}

describe('FileSure CIN Checker UI integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    // JSDOM does not implement scrollIntoView
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('renders prominent MCA verification disclaimer and empty state initially', () => {
    render(<App />);
    expect(screen.getByRole('note', { name: /MCA verification disclaimer/i })).toHaveTextContent(
      /does not verify existence in the MCA database/i,
    );
    expect(screen.getByText(/No validation results yet/i)).toBeInTheDocument();
  });

  it('shows inline validation feedback on empty or whitespace-only submission', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Enter at least one CIN or LLPIN/i);

    const textarea = screen.getByLabelText(/CIN or LLPIN identifiers/i);
    await user.type(textarea, '   ');
    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Enter at least one CIN or LLPIN/i);
  });

  it('validates a single CIN and expands full segment breakdown without fabricated NIC description', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/CIN or LLPIN identifiers/i), 'U74999MH2022PTC123456');
    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));

    expect(screen.getByText(/Batch Origin: User-Entered Input/i)).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getByText('U74999MH2022PTC123456')).toBeInTheDocument();
    expect(within(table).getByText('Maharashtra')).toBeInTheDocument();
    expect(within(table).getByText('Not decoded')).toBeInTheDocument();

    // Expand details panel (scoped to desktop table since mobile card list shares state in DOM without CSS media queries in JSDOM)
    await user.click(within(table).getByRole('button', { name: /View details for line 1/i }));
    expect(
      within(table).getByText(/21-Character CIN Structural Breakdown/i),
    ).toBeInTheDocument();
    expect(
      within(table).getByText(
        /CINs do not encode whether NIC-2004, NIC-2008, or an earlier revision/i,
      ),
    ).toBeInTheDocument();
  });

  it('validates multiple identifiers separated by newlines, commas, and spaces including LLPIN and invalid entries', async () => {
    const user = userEvent.setup();
    render(<App />);

    const textarea = screen.getByLabelText(/CIN or LLPIN identifiers/i);
    await user.type(
      textarea,
      'U74999MH2022PTC123456, U74999ZZ2022PTC123456  AAA-1234\n\nX74999MH2022PTC12345A',
    );
    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));

    // 4 non-empty identifiers + 1 empty line
    const summaryRegion = screen.getByRole('region', { name: /Validation Summary/i });
    expect(within(summaryRegion).getByRole('button', { name: /Total Identifiers/i })).toHaveTextContent('4');
    expect(within(summaryRegion).getByRole('button', { name: /Structurally Valid/i })).toHaveTextContent('2');
    expect(within(summaryRegion).getByRole('button', { name: /With Warnings/i })).toHaveTextContent('1');
    expect(within(summaryRegion).getByRole('button', { name: /Invalid/i })).toHaveTextContent('1');
    expect(within(summaryRegion).getByRole('button', { name: /1 empty line/i })).toBeInTheDocument();

    // Expand LLPIN row and verify no invented metadata
    const table = screen.getByRole('table');
    const detailButtons = within(table).getAllByRole('button', { name: /details for line/i });
    await user.click(detailButtons[2]); // AAA-1234
    expect(within(table).getByText(/Not encoded in an LLPIN:/i)).toBeInTheDocument();
  });

  it('separates sample data from user input and preserves ambiguous ME conflict details', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Load Sample Data/i }));
    expect(screen.getByText(/Sample Data Loaded \(Published \+ Synthetic\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));
    expect(screen.getByText(/Batch Origin: Sample Data/i)).toBeInTheDocument();

    // Expand ME row (search to isolate)
    const search = screen.getByLabelText(/Search validation results/i);
    await user.type(search, 'U74999ME2026PTC000001');
    const table = screen.getByRole('table');
    await user.click(within(table).getByRole('button', { name: /details for line/i }));
    expect(within(table).getByText(/1\. RoC Nagpur \(Maharashtra\)/i)).toBeInTheDocument();
    expect(within(table).getByText(/2\. Meghalaya \(legacy VAT\/TIN code\)/i)).toBeInTheDocument();

    // Typing user input switches origin back to User-Entered Input
    await user.clear(screen.getByLabelText(/CIN or LLPIN identifiers/i));
    await user.type(screen.getByLabelText(/CIN or LLPIN identifiers/i), 'U62011KA2024OPC123456');
    expect(screen.getByText(/User-Entered Input/i)).toBeInTheDocument();
  });

  it('handles duplicate detection, hide-duplicates toggle, search, and status/kind filters', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(
      screen.getByLabelText(/CIN or LLPIN identifiers/i),
      'U74999MH2022PTC123456\nu74999mh2022ptc123456\nU74999ZZ2022PTC123456\nAAA-1234\nBAD',
    );
    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));

    expect(screen.getByText(/1 duplicate entry \(4 unique\)/i)).toBeInTheDocument();

    // Hide duplicates reduces visible rows from 5 to 4
    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 5 rows');
    await user.click(screen.getByLabelText(/Hide duplicates/i));
    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 4 rows');

    // Status filter: Invalid
    const statusGroup = screen.getByRole('group', { name: /Filter by validation status/i });
    await user.click(within(statusGroup).getByRole('button', { name: 'Invalid' }));
    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 1 row');

    // Status filter: All + kind filter LLPIN
    await user.click(within(statusGroup).getByRole('button', { name: 'All' }));
    await user.selectOptions(screen.getByLabelText(/Filter by identifier type/i), 'LLPIN');
    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 1 row');

    // Search with no match shows empty state + reset filters
    await user.type(screen.getByLabelText(/Search validation results/i), 'NONEXISTENT_XYZ');
    expect(screen.getByText(/No matching results/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Reset Filters/i }));
    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 5 rows');
  });

  it('copies individual identifiers, copies formatted results, and handles clipboard errors gracefully', async () => {
    const user = userEvent.setup();
    const writeText = mockClipboardWrite();
    render(<App />);

    await user.type(screen.getByLabelText(/CIN or LLPIN identifiers/i), 'U74999MH2022PTC123456');
    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));

    // Copy individual ID
    const table = screen.getByRole('table');
    await user.click(within(table).getByRole('button', { name: /Copy U74999MH2022PTC123456/i }));
    expect(writeText).toHaveBeenCalledWith('U74999MH2022PTC123456');
    expect(await screen.findByText(/Copied U74999MH2022PTC123456/i)).toBeInTheDocument();

    // Copy all results
    await user.click(screen.getByRole('button', { name: /Copy Results/i }));
    expect(writeText).toHaveBeenLastCalledWith(
      expect.stringContaining('FileSure CIN & LLPIN Structural Validation Results'),
    );

    // Handle clipboard denial cleanly
    writeText.mockRejectedValueOnce(new Error('denied'));
    await user.click(screen.getByRole('button', { name: /Copy Results/i }));
    expect(await screen.findByText(/Clipboard permission was denied/i)).toBeInTheDocument();
  });

  it('exports CSV via Blob/objectURL download and supports Clear Results and Run Another', async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn().mockReturnValue('blob:mock-csv');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<App />);

    await user.type(
      screen.getByLabelText(/CIN or LLPIN identifiers/i),
      'U74999MH2022PTC123456\nAAA-1234',
    );
    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));

    await user.click(screen.getByRole('button', { name: /Export CSV/i }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-csv'));
    expect(screen.getByText(/Exported 2 rows as CSV/i)).toBeInTheDocument();

    // Clear Results preserves input, hides results
    await user.click(screen.getByRole('button', { name: /Clear Results/i }));
    expect(screen.getByText(/No validation results yet/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/CIN or LLPIN identifiers/i)).toHaveValue(
      'U74999MH2022PTC123456\nAAA-1234',
    );

    // Re-validate and test Run Another (clears both input and results)
    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));
    await user.click(screen.getByRole('button', { name: /Run Another/i }));
    expect(screen.getByText(/No validation results yet/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/CIN or LLPIN identifiers/i)).toHaveValue('');
  });

  it('supports strict LLPIN hyphen toggle', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/CIN or LLPIN identifiers/i), 'AAB1234');
    await user.click(screen.getByLabelText(/Strict LLPIN hyphen/i));
    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));

    const summaryRegion = screen.getByRole('region', { name: /Validation Summary/i });
    expect(within(summaryRegion).getByRole('button', { name: /Invalid/i })).toHaveTextContent('1');
    const table = screen.getByRole('table');
    await user.click(within(table).getByRole('button', { name: /View details for line 1/i }));
    expect(within(table).getByText('LLPIN_MISSING_HYPHEN')).toBeInTheDocument();
  });

  it('copies individual row details, resets filters on new batch, and caps large batches at 100 rows until expanded', async () => {
    const user = userEvent.setup();
    const writeText = mockClipboardWrite();
    render(<App />);

    // Copy individual row details
    await user.type(screen.getByLabelText(/CIN or LLPIN identifiers/i), 'AAA-1234');
    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));

    const table = screen.getByRole('table');
    await user.click(within(table).getByRole('button', { name: /View details for line 1/i }));
    await user.click(within(table).getByRole('button', { name: /Copy Details/i }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Kind: LLPIN'));
    expect(await screen.findByText(/Copied details for line 1/i)).toBeInTheDocument();

    // Large batch (120 rows) caps visible rows at 100 and resets previous expanded state
    const largeBatch = Array.from(
      { length: 120 },
      (_, i) => `U74999MH2022PTC${String(i + 1).padStart(6, '0')}`,
    ).join('\n');
    const textarea = screen.getByLabelText(/CIN or LLPIN identifiers/i);
    await user.clear(textarea);
    await user.click(textarea);
    await user.paste(largeBatch);
    await user.click(screen.getByRole('button', { name: /Validate Identifiers/i }));

    expect(screen.getByText(/Displaying first/i)).toHaveTextContent(
      'Displaying first 100 of 120 matching rows',
    );
    await user.click(screen.getByRole('button', { name: /Show all \(120\)/i }));
    expect(screen.queryByText(/Displaying first/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 120 rows');
  });
});
