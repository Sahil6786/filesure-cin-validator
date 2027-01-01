import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Copy,
  Download,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { IdentifierKind } from '../lib/parser';
import {
  formatRowsAsCsv,
  formatRowsAsText,
  getRowEntityType,
  getRowStateName,
  getSampleEntryForNormalized,
  type BatchRow,
} from '../lib/batch';
import { copyToClipboard } from '../lib/clipboard';
import { ResultDetailPanel } from './ResultDetailPanel';
import {
  ConfidenceBadge,
  DuplicateBadge,
  KindBadge,
  McaStatusBadge,
  OriginBadge,
  StatusBadge,
} from './StatusBadges';
import type { StatusFilter } from './SummaryDashboard';

interface ResultsTableProps {
  rows: readonly BatchRow[];
  statusFilter: StatusFilter;
  onStatusFilterChange: (filter: StatusFilter) => void;
  onClearResults: () => void;
  onRunAnother: () => void;
}

type KindFilter = 'ALL' | Exclude<IdentifierKind, 'EMPTY'>;

const DEFAULT_VISIBLE_LIMIT = 100;

export function ResultsTable({
  rows,
  statusFilter,
  onStatusFilterChange,
  onClearResults,
  onRunAnother,
}: ResultsTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<KindFilter>('ALL');
  const [hideDuplicates, setHideDuplicates] = useState(false);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(DEFAULT_VISIBLE_LIMIT);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );

  const feedbackTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const showTemporaryFeedback = (kind: 'success' | 'error', message: string) => {
    setFeedback({ kind, message });
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 3000);
  };

  const handleCopy = async (text: string, key: string, successMessage?: string) => {
    const result = await copyToClipboard(text);
    if (result.ok) {
      setCopiedKey(key);
      if (successMessage) {
        showTemporaryFeedback('success', successMessage);
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedKey(null);
        copyTimerRef.current = null;
      }, 2000);
    } else {
      showTemporaryFeedback('error', result.error ?? 'Failed to copy to clipboard.');
    }
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return rows.filter((row) => {
      // Status filter
      if (statusFilter === 'ALL') {
        if (row.detectedKind === 'EMPTY') return false;
      } else if (row.status !== statusFilter) {
        return false;
      }

      // Kind filter (ignored when viewing EMPTY lines explicitly)
      if (statusFilter !== 'EMPTY' && kindFilter !== 'ALL' && row.detectedKind !== kindFilter) {
        return false;
      }

      // Hide subsequent duplicate occurrences if toggled
      if (hideDuplicates && row.isSubsequentDuplicate) {
        return false;
      }

      // Search across original, normalized, state, entity type, year, NIC, serial, issue codes
      if (q.length > 0) {
        const haystack = [
          row.rawInput,
          row.normalizedInput,
          row.detectedKind,
          row.status,
          getRowEntityType(row),
          getRowStateName(row),
          row.cin?.industryCode.raw ?? '',
          row.cin?.incorporationYear.raw ?? '',
          row.cin?.registrationNumber.raw ?? '',
          row.llpin?.serialNumber.raw ?? '',
          ...row.issues.map((i) => `${i.code} ${i.message}`),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }

      return true;
    });
  }, [rows, statusFilter, kindFilter, hideDuplicates, searchQuery]);

  const visibleRows = useMemo(
    () => filteredRows.slice(0, visibleLimit),
    [filteredRows, visibleLimit],
  );
  const hasMoreRows = filteredRows.length > visibleRows.length;

  const handleCopyResults = async () => {
    if (filteredRows.length === 0) return;
    const text = formatRowsAsText(filteredRows);
    await handleCopy(
      text,
      'copy-all-results',
      `Copied ${filteredRows.length} validation ${filteredRows.length === 1 ? 'result' : 'results'} to clipboard.`,
    );
  };

  const handleExportCsv = () => {
    if (filteredRows.length === 0) return;
    const csv = formatRowsAsCsv(filteredRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `filesure-cin-results-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    queueMicrotask(() => URL.revokeObjectURL(url));
    showTemporaryFeedback(
      'success',
      `Exported ${filteredRows.length} ${filteredRows.length === 1 ? 'row' : 'rows'} as CSV.`,
    );
  };

  const toggleExpand = (id: string) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  const resetFilters = () => {
    setSearchQuery('');
    setKindFilter('ALL');
    setHideDuplicates(false);
    setVisibleLimit(DEFAULT_VISIBLE_LIMIT);
    onStatusFilterChange('ALL');
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    kindFilter !== 'ALL' ||
    hideDuplicates ||
    statusFilter !== 'ALL';

  const statusTabs: Array<{ value: StatusFilter; label: string }> = [
    { value: 'ALL', label: 'All' },
    { value: 'VALID', label: 'Valid' },
    { value: 'VALID_WITH_WARNINGS', label: 'Warnings' },
    { value: 'INVALID', label: 'Invalid' },
    { value: 'EMPTY', label: 'Empty' },
  ];

  return (
    <section
      aria-labelledby="results-table-heading"
      className="overflow-hidden rounded-xl border border-gray-200 bg-white"
    >
      {/* Toolbar header */}
      <div className="space-y-4 border-b border-slate-200 p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 id="results-table-heading" className="text-base font-semibold text-slate-900">
              Validation Results
            </h2>
            <p className="text-xs text-slate-500">
              Showing{' '}
              <span className="font-semibold text-slate-800">
                {hasMoreRows ? `${visibleRows.length} of ${filteredRows.length}` : filteredRows.length}
              </span>{' '}
              {filteredRows.length === 1 ? 'row' : 'rows'}. Click Details on any row to inspect
              full segment anatomy and diagnostic codes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyResults}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {copiedKey === 'copy-all-results' ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Copy Results
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={onRunAnother}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8B4FE] bg-[#F8F4FC] px-3 py-2 text-xs font-semibold text-[#7E389B] transition hover:bg-[#F3E8FF]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Run Another
            </button>

            <button
              type="button"
              onClick={onClearResults}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Results
            </button>
          </div>
        </div>

        {/* Feedback notice */}
        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
              feedback.kind === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Search & Filters */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 md:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="results-search" className="sr-only">
              Search validation results
            </label>
            <input
              id="results-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, state, type, year, issue code…"
              className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#9346B2] focus:outline-none focus:ring-2 focus:ring-[#9346B2]/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status filter pills */}
            <div
              role="group"
              aria-label="Filter by validation status"
              className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-0.5"
            >
              {statusTabs.map((tab) => {
                const active = statusFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => onStatusFilterChange(tab.value)}
                    aria-pressed={active}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Kind dropdown */}
            <label htmlFor="kind-filter" className="sr-only">
              Filter by identifier type
            </label>
            <select
              id="kind-filter"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as KindFilter)}
              disabled={statusFilter === 'EMPTY'}
              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 focus:border-[#9346B2] focus:outline-none focus:ring-2 focus:ring-[#9346B2]/20 disabled:opacity-50"
            >
              <option value="ALL">All Types</option>
              <option value="CIN">CIN Only</option>
              <option value="LLPIN">LLPIN Only</option>
              <option value="UNSUPPORTED">Unsupported</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 select-none">
              <input
                type="checkbox"
                checked={hideDuplicates}
                onChange={(e) => setHideDuplicates(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-gray-300 text-[#9346B2] focus:ring-[#9346B2]"
              />
              Hide duplicates
            </label>
          </div>
        </div>
      </div>

      {/* Empty / no matching results state */}
      {filteredRows.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <Search className="h-8 w-8 text-slate-300" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-800">No matching results</p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            No validation rows match your current search query or filter selection.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table (md+) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="w-12 px-4 py-3">#</th>
                  <th className="px-4 py-3">Identifier</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Entity Type</th>
                  <th className="px-4 py-3">NIC Code</th>
                  <th className="px-4 py-3">State / RoC</th>
                  <th className="px-4 py-3">Year</th>
                  <th className="px-4 py-3">Reg / Serial #</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleRows.map((row) => {
                  const isExpanded = expandedRowId === row.id;
                  const sampleMeta =
                    row.origin === 'sample'
                      ? getSampleEntryForNormalized(row.normalizedInput)
                      : undefined;
                  const copyKey = `row-id-${row.id}`;
                  return (
                    <Fragment key={row.id}>
                      <tr
                        className={`transition hover:bg-slate-50/80 ${
                          row.status === 'INVALID'
                            ? 'bg-rose-50/20'
                            : row.status === 'VALID_WITH_WARNINGS'
                              ? 'bg-amber-50/20'
                              : ''
                        }`}
                      >
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">
                          {row.lineNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-semibold text-slate-900">
                                {row.normalizedInput || '(empty line)'}
                              </span>
                              <KindBadge kind={row.detectedKind} />
                              {row.isDuplicate && (
                                <DuplicateBadge
                                  count={row.duplicateCount}
                                  firstSeenLineNumber={row.firstSeenLineNumber}
                                  isSubsequent={row.isSubsequentDuplicate}
                                />
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <OriginBadge
                                origin={row.origin}
                                sampleLabel={sampleMeta?.originLabel}
                              />
                              <ConfidenceBadge confidence={row.metadataConfidence} />
                              {row.rawInput !== row.normalizedInput && row.normalizedInput && (
                                <span className="font-mono text-[10px] text-slate-400">
                                  raw: {row.rawInput}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={row.status} />
                            <McaStatusBadge />
                          </div>
                        </td>
                        <td className="max-w-[200px] px-4 py-3 text-xs text-slate-700">
                          {row.cin ? (
                            row.cin.companyType.entry ? (
                              <span>
                                <strong className="font-mono">{row.cin.companyType.raw}</strong> —{' '}
                                {row.cin.companyType.entry.label}
                              </span>
                            ) : (
                              <span className="text-slate-500">
                                <strong className="font-mono">{row.cin.companyType.raw}</strong>{' '}
                                ({row.cin.companyType.isValidFormat ? 'Unrecognized' : 'Invalid'})
                              </span>
                            )
                          ) : row.llpin ? (
                            <span className="text-slate-600">
                              LLP <span className="text-slate-400">(no sub-type encoded)</span>
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {row.cin ? (
                            <div>
                              <span className="font-mono font-medium text-slate-900">
                                {row.cin.industryCode.raw}
                              </span>
                              <span className="block text-[10px] text-slate-400">
                                Not decoded
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="max-w-[190px] px-4 py-3 text-xs">
                          {row.cin ? (
                            <div>
                              <span className="font-mono font-medium text-slate-900">
                                {row.cin.stateCode.raw}
                              </span>
                              <span className="block text-[11px] text-slate-600">
                                {row.cin.stateCode.hasConflict
                                  ? 'Ambiguous (Nagpur / Meghalaya TIN)'
                                  : row.cin.stateCode.entry?.name ??
                                    (row.cin.stateCode.isValidFormat ? 'Unrecognized' : 'Invalid')}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-800">
                          {row.cin ? row.cin.incorporationYear.raw : '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-800">
                          {row.cin
                            ? row.cin.registrationNumber.raw
                            : row.llpin
                              ? row.llpin.serialNumber.raw
                              : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {row.normalizedInput && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(
                                    row.normalizedInput,
                                    copyKey,
                                    `Copied ${row.normalizedInput}`,
                                  )
                                }
                                aria-label={`Copy ${row.normalizedInput}`}
                                className="rounded-lg border border-transparent p-1.5 text-slate-500 transition hover:border-slate-200 hover:bg-white hover:text-slate-800"
                              >
                                {copiedKey === copyKey ? (
                                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleExpand(row.id)}
                              aria-expanded={isExpanded}
                              aria-label={`${isExpanded ? 'Hide' : 'View'} details for line ${row.lineNumber}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                            >
                              Details
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={9} className="border-t border-slate-200 p-0">
                            <ResultDetailPanel
                              row={row}
                              copiedKey={copiedKey}
                              onCopy={(text, key, msg) => handleCopy(text, key, msg)}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards (< md) */}
          <ul className="divide-y divide-slate-200 md:hidden">
            {visibleRows.map((row) => {
              const isExpanded = expandedRowId === row.id;
              const sampleMeta =
                row.origin === 'sample'
                  ? getSampleEntryForNormalized(row.normalizedInput)
                  : undefined;
              const copyKey = `mob-id-${row.id}`;
              return (
                <li
                  key={row.id}
                  className={
                    row.status === 'INVALID'
                      ? 'bg-rose-50/20'
                      : row.status === 'VALID_WITH_WARNINGS'
                        ? 'bg-amber-50/20'
                        : 'bg-white'
                  }
                >
                  <div className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] text-slate-400">
                            #{row.lineNumber}
                          </span>
                          <KindBadge kind={row.detectedKind} />
                          <StatusBadge status={row.status} />
                        </div>
                        <p className="break-all font-mono text-sm font-semibold text-slate-900">
                          {row.normalizedInput || '(empty line)'}
                        </p>
                      </div>
                      {row.normalizedInput && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              row.normalizedInput,
                              copyKey,
                              `Copied ${row.normalizedInput}`,
                            )
                          }
                          aria-label={`Copy ${row.normalizedInput}`}
                          className="shrink-0 rounded-lg border border-slate-200 bg-white p-2 text-slate-600"
                        >
                          {copiedKey === copyKey ? (
                            <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <OriginBadge origin={row.origin} sampleLabel={sampleMeta?.originLabel} />
                      <ConfidenceBadge confidence={row.metadataConfidence} />
                      <McaStatusBadge />
                      {row.isDuplicate && (
                        <DuplicateBadge
                          count={row.duplicateCount}
                          firstSeenLineNumber={row.firstSeenLineNumber}
                          isSubsequent={row.isSubsequentDuplicate}
                        />
                      )}
                    </div>

                    {row.cin && (
                      <dl className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <dt className="text-[10px] font-medium uppercase text-slate-400">
                            State / RoC
                          </dt>
                          <dd className="text-slate-800">
                            <span className="font-mono font-semibold">{row.cin.stateCode.raw}</span>{' '}
                            {row.cin.stateCode.hasConflict
                              ? '(Ambiguous)'
                              : row.cin.stateCode.entry?.name ?? ''}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-medium uppercase text-slate-400">Year</dt>
                          <dd className="font-mono text-slate-800">
                            {row.cin.incorporationYear.raw}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-medium uppercase text-slate-400">
                            NIC Code
                          </dt>
                          <dd className="font-mono text-slate-800">
                            {row.cin.industryCode.raw}{' '}
                            <span className="font-sans text-[10px] text-slate-400">
                              (not decoded)
                            </span>
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-medium uppercase text-slate-400">
                            Reg #
                          </dt>
                          <dd className="font-mono text-slate-800">
                            {row.cin.registrationNumber.raw}
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-[10px] font-medium uppercase text-slate-400">
                            Entity Type
                          </dt>
                          <dd className="text-slate-800">{getRowEntityType(row)}</dd>
                        </div>
                      </dl>
                    )}

                    {row.llpin && (
                      <dl className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <dt className="text-[10px] font-medium uppercase text-slate-400">
                            Prefix
                          </dt>
                          <dd className="font-mono text-slate-800">{row.llpin.prefix.raw}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-medium uppercase text-slate-400">
                            Serial #
                          </dt>
                          <dd className="font-mono text-slate-800">
                            {row.llpin.serialNumber.raw}
                          </dd>
                        </div>
                      </dl>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleExpand(row.id)}
                      aria-expanded={isExpanded}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                      {isExpanded ? 'Hide Details' : 'Inspect Full Details'}
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-slate-200">
                      <ResultDetailPanel
                        row={row}
                        copiedKey={copiedKey}
                        onCopy={(text, key, msg) => handleCopy(text, key, msg)}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {hasMoreRows && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 sm:px-5">
              <span>
                Displaying first <strong>{visibleRows.length}</strong> of{' '}
                <strong>{filteredRows.length}</strong> matching rows for smooth rendering.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + DEFAULT_VISIBLE_LIMIT)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Show 100 more
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleLimit(filteredRows.length)}
                  className="rounded-lg border border-[#D8B4FE] bg-[#F8F4FC] px-3 py-1.5 font-semibold text-[#7E389B] hover:bg-[#F3E8FF]"
                >
                  Show all ({filteredRows.length})
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
