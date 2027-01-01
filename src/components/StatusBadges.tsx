import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  HelpCircle,
  Info,
  MinusCircle,
  ShieldOff,
  XCircle,
} from 'lucide-react';
import type { IdentifierKind, MetadataConfidence, ValidationStatus } from '../lib/parser';
import {
  KIND_LABELS,
  METADATA_CONFIDENCE_LABELS,
  STATUS_LABELS,
  type InputOrigin,
} from '../lib/batch';

export function StatusBadge({ status }: { status: ValidationStatus }) {
  switch (status) {
    case 'VALID':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {STATUS_LABELS[status]}
        </span>
      );
    case 'VALID_WITH_WARNINGS':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {STATUS_LABELS[status]}
        </span>
      );
    case 'INVALID':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 whitespace-nowrap">
          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {STATUS_LABELS[status]}
        </span>
      );
    case 'EMPTY':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600 whitespace-nowrap">
          <MinusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {STATUS_LABELS[status]}
        </span>
      );
  }
}

export function KindBadge({ kind }: { kind: IdentifierKind }) {
  const styles: Record<IdentifierKind, string> = {
    CIN: 'border-[#E9D5FF] bg-[#F8F4FC] text-[#7E389B]',
    LLPIN: 'border-teal-200 bg-teal-50 text-teal-700',
    UNSUPPORTED: 'border-rose-200 bg-rose-50 text-rose-700',
    EMPTY: 'border-gray-200 bg-gray-100 text-gray-500',
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase whitespace-nowrap ${styles[kind]}`}
    >
      {KIND_LABELS[kind]}
    </span>
  );
}

export function ConfidenceBadge({ confidence }: { confidence: MetadataConfidence }) {
  const styles: Record<MetadataConfidence, string> = {
    secondary_established: 'border-gray-200 bg-gray-50 text-gray-700',
    secondary_reported: 'border-blue-200 bg-blue-50 text-blue-700',
    ambiguous: 'border-[#E9D5FF] bg-[#F8F4FC] text-[#7E389B]',
    unverified: 'border-amber-200 bg-amber-50 text-amber-800',
    unknown: 'border-orange-200 bg-orange-50 text-orange-800',
    format_only: 'border-gray-200 bg-gray-50 text-gray-700',
    not_applicable: 'border-gray-200 bg-gray-50 text-gray-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${styles[confidence]}`}
      title="Source confidence of decoded code mapping only — never implies MCA registration or genuineness."
    >
      {confidence === 'ambiguous' || confidence === 'unknown' ? (
        <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
      ) : confidence === 'secondary_reported' ? (
        <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
      ) : null}
      {METADATA_CONFIDENCE_LABELS[confidence]}
    </span>
  );
}

export function McaStatusBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-600 whitespace-nowrap"
      title="Offline structural check only — live MCA Master Data was not queried."
    >
      <ShieldOff className="h-3 w-3 shrink-0" aria-hidden="true" />
      Not verified
    </span>
  );
}

export function DuplicateBadge({
  count,
  firstSeenLineNumber,
  isSubsequent,
}: {
  count: number;
  firstSeenLineNumber: number;
  isSubsequent: boolean;
}) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50/80 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 whitespace-nowrap"
      title={
        isSubsequent
          ? `Duplicate of line ${firstSeenLineNumber} (${count} total occurrences)`
          : `Appears ${count} times in this batch`
      }
    >
      <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
      {isSubsequent ? `Dup of #${firstSeenLineNumber}` : `×${count}`}
    </span>
  );
}

export function OriginBadge({
  origin,
  sampleLabel,
}: {
  origin: InputOrigin;
  sampleLabel?: 'Published example' | 'Synthetic test input';
}) {
  if (origin === 'sample') {
    const isPublished = sampleLabel === 'Published example';
    return (
      <span
        className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap ${
          isPublished
            ? 'border-blue-200 bg-blue-50 text-blue-700'
            : 'border-[#E9D5FF] bg-[#F8F4FC] text-[#7E389B]'
        }`}
      >
        {isPublished ? 'Sample · Published' : 'Sample · Synthetic'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-600 whitespace-nowrap">
      User Input
    </span>
  );
}
