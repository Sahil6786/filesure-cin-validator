import { useMemo, useRef, useState } from 'react';
import { FileSearch, Info } from 'lucide-react';
import { getCurrentYearIST } from './lib/parser';
import {
  SAMPLE_INPUT_TEXT,
  tokenizeInput,
  validateBatchInput,
  type BatchValidationOutput,
  type InputOrigin,
} from './lib/batch';
import { DisclaimerBanner } from './components/DisclaimerBanner';
import { FileSureLogo, Header } from './components/Header';
import { InputSection } from './components/InputSection';
import { ResultsTable } from './components/ResultsTable';
import { SummaryDashboard, type StatusFilter } from './components/SummaryDashboard';

export default function App() {
  const [inputValue, setInputValue] = useState('');
  const [inputOrigin, setInputOrigin] = useState<InputOrigin>('user');
  const [strictLlpinHyphen, setStrictLlpinHyphen] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [batchResult, setBatchResult] = useState<BatchValidationOutput | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [isValidating, setIsValidating] = useState(false);

  const inputSectionRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const batchCounterRef = useRef(0);
  const [batchId, setBatchId] = useState(0);
  const currentYear = useMemo(() => getCurrentYearIST(), []);

  const tokenPreviewCount = useMemo(
    () => tokenizeInput(inputValue).filter((t) => t.value.trim().length > 0).length,
    [inputValue],
  );

  const handleInputChange = (nextValue: string) => {
    setInputValue(nextValue);
    setInputOrigin('user');
    if (inputError) {
      setInputError(null);
    }
  };

  const handleLoadSample = () => {
    setInputValue(SAMPLE_INPUT_TEXT);
    setInputOrigin('sample');
    setInputError(null);
  };

  const handleClearInput = () => {
    setInputValue('');
    setInputOrigin('user');
    setInputError(null);
    textareaRef.current?.focus();
  };

  const handleValidate = () => {
    if (inputValue.trim().length === 0) {
      setInputError('Enter at least one CIN or LLPIN to validate.');
      textareaRef.current?.focus();
      return;
    }

    setInputError(null);
    setIsValidating(true);
    try {
      const output = validateBatchInput(inputValue, inputOrigin, {
        currentYear,
        strictLlpinHyphen,
      });
      batchCounterRef.current += 1;
      setBatchId(batchCounterRef.current);
      setBatchResult(output);
      setStatusFilter('ALL');
    } finally {
      setIsValidating(false);
    }
  };

  const handleClearResults = () => {
    setBatchResult(null);
    setStatusFilter('ALL');
  };

  const handleRunAnother = () => {
    setBatchResult(null);
    setInputValue('');
    setInputOrigin('user');
    setInputError(null);
    setStatusFilter('ALL');
    inputSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    textareaRef.current?.focus();
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-gray-900">
      <Header />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* FileSure-style Page Heading */}
        <div className="space-y-2 border-b border-gray-200 pb-6">
          <p className="text-xs font-semibold tracking-wider text-[#9346B2] uppercase">
            Free Compliance Tool
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            CIN &amp; LLPIN <span className="text-[#9346B2]">Checker</span>
          </h1>
          <p className="max-w-2xl text-sm text-gray-600">
            Decode and structurally validate Indian Corporate Identification Numbers (CINs) and
            Limited Liability Partnership Identification Numbers (LLPINs) locally in your browser.
          </p>
        </div>

        <DisclaimerBanner />

        <div ref={inputSectionRef}>
          <InputSection
            ref={textareaRef}
            value={inputValue}
            origin={inputOrigin}
            strictLlpinHyphen={strictLlpinHyphen}
            errorMessage={inputError}
            tokenPreviewCount={tokenPreviewCount}
            currentYear={currentYear}
            isValidating={isValidating}
            onChange={handleInputChange}
            onToggleStrictHyphen={setStrictLlpinHyphen}
            onValidate={handleValidate}
            onLoadSample={handleLoadSample}
            onClear={handleClearInput}
          />
        </div>

        {batchResult ? (
          <div className="space-y-6">
            <SummaryDashboard
              summary={batchResult.summary}
              origin={batchResult.origin}
              activeFilter={statusFilter}
              onSelectFilter={setStatusFilter}
            />
            <ResultsTable
              key={batchId}
              rows={batchResult.rows}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onClearResults={handleClearResults}
              onRunAnother={handleRunAnother}
            />
          </div>
        ) : (
          <section
            aria-label="Empty results state"
            className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white px-6 py-10 text-center"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F8F4FC] text-[#9346B2]">
              <FileSearch className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-3.5 text-base font-semibold text-gray-900">
              No validation results yet
            </h2>
            <p className="mt-1.5 max-w-lg text-sm text-gray-500">
              Enter one or more CINs (21 characters) or LLPINs (AAA-1234) above, or load the
              clearly labeled sample dataset to explore structural parsing and diagnostics.
            </p>
            <div className="mt-5 grid w-full max-w-2xl grid-cols-1 gap-3 text-left sm:grid-cols-2">
              <div className="rounded-lg border border-gray-200 bg-[#FAF7FD] p-3.5 text-xs">
                <p className="font-semibold text-gray-900">CIN (21 characters)</p>
                <p className="mt-1 font-mono text-[11px] text-[#7E389B]">
                  [L/U][NIC:5][State/RoC:2][Year:4][Type:3][Reg#:6]
                </p>
                <p className="mt-1 text-gray-600">
                  Unknown alphabetic state/type codes generate warnings, not structural errors.
                </p>
              </div>
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3.5 text-xs">
                <p className="font-semibold text-gray-900">LLPIN (AAA-1234)</p>
                <p className="mt-1 font-mono text-[11px] text-teal-700">
                  [Prefix:3]-[Serial:4]
                </p>
                <p className="mt-1 text-gray-600">
                  Sequential identifier only — does not encode state, year, listing, or industry.
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="mt-auto bg-[#0B0C0E] text-gray-300">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex flex-col gap-1.5">
            <FileSureLogo variant="dark" />
            <div className="flex items-center gap-1.5 text-gray-400">
              <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                CIN &amp; LLPIN Structural Checker · Deterministic offline validator (no backend, no
                APIs, no AI).
              </span>
            </div>
          </div>
          <span className="text-gray-400">
            Sample fixtures explicitly distinguish published examples from synthetic inputs.
          </span>
        </div>
      </footer>
    </div>
  );
}
