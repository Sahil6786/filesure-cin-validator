import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Info,
  XCircle,
} from 'lucide-react';
import {
  getRowEntityType,
  getRowStateName,
  getSampleEntryForNormalized,
  type BatchRow,
} from '../lib/batch';
import {
  ConfidenceBadge,
  DuplicateBadge,
  McaStatusBadge,
  OriginBadge,
} from './StatusBadges';

interface ResultDetailPanelProps {
  row: BatchRow;
  copiedKey: string | null;
  onCopy: (text: string, key: string, successMessage?: string) => void;
}

export function ResultDetailPanel({ row, copiedKey, onCopy }: ResultDetailPanelProps) {
  const sampleMeta =
    row.origin === 'sample' ? getSampleEntryForNormalized(row.normalizedInput) : undefined;
  const copyIdKey = `detail-id-${row.id}`;
  const copyTextKey = `detail-row-${row.id}`;

  const buildRowCopyText = () => {
    const lines = [
      `Line: ${row.lineNumber}`,
      `Original Input: ${row.rawInput}`,
      `Normalized: ${row.normalizedInput || '(empty)'}`,
      `Kind: ${row.detectedKind}`,
      `Status: ${row.status} (Structurally Valid: ${row.isStructurallyValid ? 'Yes' : 'No'})`,
      `Metadata Confidence (source only): ${row.metadataConfidence}`,
      `MCA Verification: not_performed`,
    ];
    if (row.cin) {
      lines.push(
        `Listing Status: ${row.cin.listingStatus.raw} (${row.cin.listingStatus.entry?.label ?? 'Invalid'})`,
        `NIC Industry Code: ${row.cin.industryCode.raw} (description not decoded — NIC revision unknown)`,
        `State / RoC: ${row.cin.stateCode.raw} (${getRowStateName(row)})`,
        `Incorporation Year: ${row.cin.incorporationYear.raw}`,
        `Entity Type: ${getRowEntityType(row)}`,
        `Registration Number: ${row.cin.registrationNumber.raw}`,
      );
    } else if (row.llpin) {
      lines.push(
        `Prefix: ${row.llpin.prefix.raw}`,
        `Serial Number: ${row.llpin.serialNumber.raw}`,
        `Encoded Metadata: Sequential prefix and serial only (no state, year, industry, listing, or entity sub-type)`,
      );
    }
    if (row.issues.length > 0) {
      lines.push(
        'Issues:',
        ...row.issues.map((i) => `  - [${i.severity.toUpperCase()}] ${i.code}: ${i.message}`),
      );
    }
    return lines.join('\n');
  };

  return (
    <div className="space-y-5 bg-[#FAF7FD] p-4 sm:p-5">
      {/* Top meta & quick copy */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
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

        <div className="flex flex-wrap items-center gap-2">
          {row.normalizedInput && (
            <button
              type="button"
              onClick={() =>
                onCopy(row.normalizedInput, copyIdKey, `Copied ${row.normalizedInput}`)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            >
              {copiedKey === copyIdKey ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy ID
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              onCopy(
                buildRowCopyText(),
                copyTextKey,
                `Copied details for line ${row.lineNumber}.`,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            {copiedKey === copyTextKey ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Copied Details
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Details
              </>
            )}
          </button>
        </div>
      </div>

      {sampleMeta && (
        <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">{sampleMeta.originLabel}:</span>{' '}
          {sampleMeta.note}
        </p>
      )}

      {/* CIN 6-Segment Anatomy Visualizer */}
      {row.cin && (
        <div className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            21-Character CIN Structural Breakdown
          </h4>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <SegmentCard
              position="Pos 1"
              label="Listing Status"
              raw={row.cin.listingStatus.raw}
              isValid={row.cin.listingStatus.isValidFormat}
              description={
                row.cin.listingStatus.entry
                  ? `${row.cin.listingStatus.entry.label} — ${row.cin.listingStatus.entry.description}`
                  : 'Invalid listing status (expected L or U)'
              }
            />
            <SegmentCard
              position="Pos 2–6"
              label="Industry / NIC Code"
              raw={row.cin.industryCode.raw}
              isValid={row.cin.industryCode.isValidFormat}
              description="Description not decoded: CINs do not encode whether NIC-2004, NIC-2008, or an earlier revision was assigned."
            />
            <SegmentCard
              position="Pos 7–8"
              label="State / RoC Code"
              raw={row.cin.stateCode.raw}
              isValid={row.cin.stateCode.isValidFormat}
              hasConflict={row.cin.stateCode.hasConflict}
              description={
                row.cin.stateCode.hasConflict
                  ? 'Conflicting mappings exist — see candidate interpretations below.'
                  : row.cin.stateCode.entry
                    ? `${row.cin.stateCode.entry.name}${
                        row.cin.stateCode.entry.notes ? ` — ${row.cin.stateCode.entry.notes}` : ''
                      }`
                    : row.cin.stateCode.isValidFormat
                      ? 'Unrecognized alphabetic state/RoC code (not a structural error; verify via MCA).'
                      : 'Invalid format (expected 2 ASCII uppercase letters).'
              }
              possibleMappings={row.cin.stateCode.possibleMappings}
            />
            <SegmentCard
              position="Pos 9–12"
              label="Incorporation Year"
              raw={row.cin.incorporationYear.raw}
              isValid={row.cin.incorporationYear.isValidFormat}
              description={
                row.cin.incorporationYear.value !== null && row.cin.incorporationYear.isValidFormat
                  ? `Calendar year ${row.cin.incorporationYear.value}`
                  : 'Invalid year format or out-of-range calendar year.'
              }
            />
            <SegmentCard
              position="Pos 13–15"
              label="Company Type"
              raw={row.cin.companyType.raw}
              isValid={row.cin.companyType.isValidFormat}
              hasConflict={row.cin.companyType.hasConflict}
              description={
                row.cin.companyType.entry
                  ? `${row.cin.companyType.entry.label} — ${row.cin.companyType.entry.description}`
                  : row.cin.companyType.isValidFormat
                    ? 'Unrecognized alphabetic company-type code (non-exhaustive table; verify via MCA).'
                    : 'Invalid format (expected 3 ASCII uppercase letters).'
              }
              possibleMappings={row.cin.companyType.possibleMappings}
            />
            <SegmentCard
              position="Pos 16–21"
              label="RoC Registration #"
              raw={row.cin.registrationNumber.raw}
              isValid={row.cin.registrationNumber.isValidFormat}
              description={
                row.cin.registrationNumber.isValidFormat
                  ? '6-digit sequential registration number assigned by the RoC.'
                  : 'Invalid format (expected 6 ASCII digits).'
              }
            />
          </div>
        </div>
      )}

      {/* LLPIN 3-Segment Anatomy Visualizer */}
      {row.llpin && (
        <div className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            LLPIN Structural Breakdown (Sequential Identifier Only)
          </h4>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <SegmentCard
              position="Pos 1–3"
              label="Sequential Prefix"
              raw={row.llpin.prefix.raw}
              isValid={row.llpin.prefix.isValidFormat}
              description="3-letter sequential alphabetic block prefix."
            />
            <SegmentCard
              position="Pos 4"
              label="Separator"
              raw={row.llpin.separator.raw || '(missing)'}
              isValid={row.llpin.separator.raw === '-'}
              description={
                row.llpin.separator.wasInserted
                  ? 'Hyphen auto-inserted for UX normalization (canonical display format).'
                  : 'Standard hyphen separator.'
              }
            />
            <SegmentCard
              position="Pos 5–8"
              label="Serial Number"
              raw={row.llpin.serialNumber.raw}
              isValid={row.llpin.serialNumber.isValidFormat}
              description="4-digit sequential serial number."
            />
          </div>
          <p className="rounded-lg border border-teal-200/80 bg-teal-50/70 px-3 py-2 text-xs text-teal-900">
            <strong>Not encoded in an LLPIN:</strong> State/RoC jurisdiction, incorporation year,
            listing status, NIC industry code, entity sub-type, and partner information.
          </p>
        </div>
      )}

      {/* Issues List */}
      {row.issues.length > 0 ? (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Diagnostic Messages ({row.issues.length})
          </h4>
          <ul className="space-y-2">
            {row.issues.map((issue, idx) => {
              const style =
                issue.severity === 'error'
                  ? 'border-rose-200 bg-rose-50/90 text-rose-900'
                  : issue.severity === 'warning'
                    ? 'border-amber-200 bg-amber-50/90 text-amber-900'
                    : 'border-sky-200 bg-sky-50/80 text-sky-900';
              const Icon =
                issue.severity === 'error'
                  ? XCircle
                  : issue.severity === 'warning'
                    ? AlertTriangle
                    : Info;
              return (
                <li
                  key={`${issue.code}-${idx}`}
                  className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs ${style}`}
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold">{issue.code}</span>
                      <span className="rounded bg-white/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                        {issue.severity}
                      </span>
                    </div>
                    <p className="leading-relaxed">{issue.message}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          No structural errors, warnings, or normalization notices. (Live MCA verification not performed.)
        </div>
      )}
    </div>
  );
}

function SegmentCard({
  position,
  label,
  raw,
  isValid,
  hasConflict,
  description,
  possibleMappings,
}: {
  position: string;
  label: string;
  raw: string;
  isValid: boolean;
  hasConflict?: boolean;
  description: string;
  possibleMappings?: readonly { label: string; sourceType: string; note: string }[];
}) {
  return (
    <div
      className={`rounded-xl border bg-white p-3 ${
        !isValid
          ? 'border-rose-300 ring-1 ring-rose-100'
          : hasConflict
            ? 'border-[#D8B4FE] ring-1 ring-[#F3E8FF]'
            : 'border-gray-200'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {position}
        </span>
        <span
          className={`text-[10px] font-semibold uppercase ${
            !isValid ? 'text-rose-600' : hasConflict ? 'text-[#7E389B]' : 'text-emerald-700'
          }`}
        >
          {!isValid ? 'Invalid' : hasConflict ? 'Ambiguous' : 'Valid'}
        </span>
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-slate-700">{label}</span>
        <span
          className={`rounded px-1.5 py-0.5 font-mono text-sm font-bold ${
            !isValid
              ? 'bg-rose-50 text-rose-700'
              : hasConflict
                ? 'bg-[#F8F4FC] text-[#7E389B]'
                : 'bg-gray-100 text-gray-900'
          }`}
        >
          {raw || '—'}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{description}</p>
      {possibleMappings && possibleMappings.length > 0 && (
        <ul className="mt-2 space-y-1.5 border-t border-slate-100 pt-2">
          {possibleMappings.map((m, idx) => (
            <li key={idx} className="rounded bg-[#F8F4FC] px-2 py-1.5 text-[11px] text-[#4C1D6E]">
              <div className="font-semibold">
                {idx + 1}. {m.label}
              </div>
              <div className="text-[#5B2782]/85">{m.note}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
