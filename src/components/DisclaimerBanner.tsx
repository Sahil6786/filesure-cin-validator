import { Info } from 'lucide-react';
import { MCA_VERIFICATION_DISCLAIMER } from '../lib/parser';

export function DisclaimerBanner() {
  return (
    <div
      role="note"
      aria-label="MCA verification disclaimer"
      className="flex items-start gap-2.5 rounded-lg border border-[#F2DEC0] bg-[#FDF8EE] px-4 py-3 text-xs leading-relaxed text-[#7A4F01] sm:text-[13px]"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#B7791F]" aria-hidden="true" />
      <p>
        <strong className="font-semibold text-[#5C3A00]">
          Structural Validation Only — Live MCA Verification Is Not Performed.
        </strong>{' '}
        {MCA_VERIFICATION_DISCLAIMER}
      </p>
    </div>
  );
}
