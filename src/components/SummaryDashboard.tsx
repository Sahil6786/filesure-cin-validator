import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Layers,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import type { BatchSummary, InputOrigin } from '../lib/batch';

export type StatusFilter =
  | 'ALL'
  | 'VALID'
  | 'VALID_WITH_WARNINGS'
  | 'INVALID'
  | 'EMPTY';

interface SummaryDashboardProps {
  summary: BatchSummary;
  origin: InputOrigin;
  activeFilter: StatusFilter;
  onSelectFilter: (filter: StatusFilter) => void;
}

export function SummaryDashboard({
  summary,
  origin,
  activeFilter,
  onSelectFilter,
}: SummaryDashboardProps) {
  const cards: Array<{
    key: StatusFilter;
    label: string;
    value: number;
    sublabel: string;
    icon: React.ReactNode;
    accent: string;
    activeRing: string;
  }> = [
    {
      key: 'ALL',
      label: 'Total Identifiers',
      value: summary.totalIdentifiers,
      sublabel: `${summary.cinCount} CIN · ${summary.llpinCount} LLPIN${
        summary.unsupportedCount > 0 ? ` · ${summary.unsupportedCount} other` : ''
      }`,
      icon: <Layers className="h-4 w-4 text-gray-500" aria-hidden="true" />,
      accent: 'text-gray-900',
      activeRing: 'border-[#9346B2] ring-1 ring-[#9346B2]',
    },
    {
      key: 'VALID',
      label: 'Structurally Valid',
      value: summary.validCount,
      sublabel: 'Format valid (incl. info notes)',
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />,
      accent: 'text-emerald-700',
      activeRing: 'border-emerald-500 ring-1 ring-emerald-500',
    },
    {
      key: 'VALID_WITH_WARNINGS',
      label: 'With Warnings',
      value: summary.warningCount,
      sublabel: 'Valid structure; verify codes',
      icon: <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />,
      accent: 'text-amber-700',
      activeRing: 'border-amber-500 ring-1 ring-amber-500',
    },
    {
      key: 'INVALID',
      label: 'Invalid',
      value: summary.invalidCount,
      sublabel: 'Structural or format errors',
      icon: <XCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />,
      accent: 'text-rose-700',
      activeRing: 'border-rose-500 ring-1 ring-rose-500',
    },
  ];

  return (
    <section aria-labelledby="summary-dashboard-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="summary-dashboard-heading" className="text-base font-semibold text-gray-900">
            Validation Summary
          </h2>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              origin === 'sample'
                ? 'border-[#E9D5FF] bg-[#F8F4FC] text-[#7E389B]'
                : 'border-gray-200 bg-gray-50 text-gray-700'
            }`}
          >
            {origin === 'sample'
              ? 'Batch Origin: Sample Data (not live MCA records)'
              : 'Batch Origin: User-Entered Input'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs text-gray-600">
          {summary.duplicateRowCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800">
              <Copy className="h-3 w-3" aria-hidden="true" />
              {summary.duplicateRowCount} duplicate{' '}
              {summary.duplicateRowCount === 1 ? 'entry' : 'entries'} ({summary.uniqueIdentifierCount}{' '}
              unique)
            </span>
          )}
          {summary.emptyCount > 0 && (
            <button
              type="button"
              onClick={() => onSelectFilter(activeFilter === 'EMPTY' ? 'ALL' : 'EMPTY')}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium transition ${
                activeFilter === 'EMPTY'
                  ? 'border-gray-900 bg-gray-900 text-white'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              <MinusCircle className="h-3 w-3" aria-hidden="true" />
              {summary.emptyCount} empty {summary.emptyCount === 1 ? 'line' : 'lines'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {cards.map((card) => {
          const isActive = activeFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => onSelectFilter(card.key)}
              aria-pressed={isActive}
              className={`flex flex-col rounded-lg border bg-white p-4 text-left transition hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#9346B2]/30 ${
                isActive ? card.activeRing : 'border-gray-200'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-medium text-gray-500">{card.label}</span>
                {card.icon}
              </div>
              <span className={`mt-2 text-2xl font-bold tabular-nums sm:text-3xl ${card.accent}`}>
                {card.value}
              </span>
              <span className="mt-1 text-[11px] text-gray-500">{card.sublabel}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
