import type { RefObject } from 'react';
import {
  AlertCircle,
  FlaskConical,
  Play,
  RotateCcw,
  UserPen,
} from 'lucide-react';
import type { InputOrigin } from '../lib/batch';

interface InputSectionProps {
  ref?: RefObject<HTMLTextAreaElement | null>;
  value: string;
  origin: InputOrigin;
  strictLlpinHyphen: boolean;
  errorMessage: string | null;
  tokenPreviewCount: number;
  currentYear: number;
  isValidating: boolean;
  onChange: (nextValue: string) => void;
  onToggleStrictHyphen: (next: boolean) => void;
  onValidate: () => void;
  onLoadSample: () => void;
  onClear: () => void;
}

export function InputSection({
  ref,
  value,
  origin,
  strictLlpinHyphen,
  errorMessage,
  tokenPreviewCount,
  currentYear,
  isValidating,
  onChange,
  onToggleStrictHyphen,
  onValidate,
  onLoadSample,
  onClear,
}: InputSectionProps) {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onValidate();
    }
  };

  return (
    <section
      aria-labelledby="input-section-heading"
      className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="input-section-heading"
              className="text-base font-semibold text-gray-900"
            >
              Validate CIN &amp; LLPIN Identifiers
            </h2>
            {value.trim().length > 0 && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  origin === 'sample'
                    ? 'border-[#E9D5FF] bg-[#F8F4FC] text-[#7E389B]'
                    : 'border-gray-200 bg-gray-50 text-gray-700'
                }`}
              >
                {origin === 'sample' ? (
                  <>
                    <FlaskConical className="h-3 w-3" aria-hidden="true" />
                    Sample Data Loaded (Published + Synthetic)
                  </>
                ) : (
                  <>
                    <UserPen className="h-3 w-3" aria-hidden="true" />
                    User-Entered Input
                  </>
                )}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-gray-600 sm:text-sm">
            Enter a single identifier or paste multiple values separated by{' '}
            <span className="font-medium text-gray-900">new lines</span>,{' '}
            <span className="font-medium text-gray-900">commas</span>, or{' '}
            <span className="font-medium text-gray-900">spaces</span>. Evaluated locally against
            current IST year <span className="font-mono font-medium text-gray-900">{currentYear}</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={onLoadSample}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#9346B2]/30"
        >
          <FlaskConical className="h-3.5 w-3.5 text-[#9346B2]" aria-hidden="true" />
          Load Sample Data
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <label htmlFor="identifier-input" className="sr-only">
            CIN or LLPIN identifiers
          </label>
          <textarea
            ref={ref}
            id="identifier-input"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={6}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="characters"
            placeholder={
              'Paste one or more CINs / LLPINs (newlines, commas, or spaces)...\nExamples (synthetic format placeholders):\nU74999MH2022PTC123456\nAAA-1234'
            }
            aria-invalid={errorMessage !== null}
            aria-describedby={errorMessage ? 'input-error-feedback input-helper' : 'input-helper'}
            className={`w-full resize-y rounded-lg border bg-white px-3.5 py-3 font-mono text-sm leading-relaxed text-gray-900 placeholder:font-sans placeholder:text-gray-400 transition focus:outline-none focus:ring-2 ${
              errorMessage
                ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
                : 'border-gray-300 focus:border-[#9346B2] focus:ring-[#9346B2]/20'
            }`}
          />
        </div>

        {errorMessage && (
          <div
            id="input-error-feedback"
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {errorMessage}
          </div>
        )}

        <div
          id="input-helper"
          className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-gray-700 select-none">
              <input
                type="checkbox"
                checked={strictLlpinHyphen}
                onChange={(e) => onToggleStrictHyphen(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-[#9346B2] focus:ring-[#9346B2]"
              />
              <span>
                Strict LLPIN hyphen{' '}
                <span className="text-gray-500">(require AAA-1234)</span>
              </span>
            </label>

            <span className="text-xs text-gray-500">
              {tokenPreviewCount === 0
                ? 'Ready for input'
                : `${tokenPreviewCount} non-empty ${tokenPreviewCount === 1 ? 'entry' : 'entries'} detected`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onClear}
              disabled={value.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300 disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Clear Input
            </button>

            <button
              type="button"
              onClick={onValidate}
              disabled={isValidating}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#9346B2] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#7E389B] focus:outline-none focus:ring-2 focus:ring-[#9346B2] focus:ring-offset-1 disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {isValidating ? 'Validating…' : 'Validate Identifiers'}
            </button>
          </div>
        </div>

        <p className="text-[11px] text-gray-500">
          Tip: Press{' '}
          <kbd className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono text-[10px]">
            Ctrl
          </kbd>
          +
          <kbd className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono text-[10px]">
            Enter
          </kbd>{' '}
          (or{' '}
          <kbd className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono text-[10px]">
            Cmd
          </kbd>
          +
          <kbd className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono text-[10px]">
            Enter
          </kbd>
          ) to validate. All processing runs strictly in your browser with zero external API calls.
        </p>
      </div>
    </section>
  );
}
