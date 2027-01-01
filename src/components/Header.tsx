import { WifiOff } from 'lucide-react';

/**
 * Geometric FileSure monogram mark matching the brand's square grid glyph.
 */
function FileSureMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="10" height="5" rx="1" fill="currentColor" />
      <rect x="2" y="9" width="6" height="5" rx="1" fill="currentColor" />
      <rect x="10" y="9" width="4" height="5" rx="1" fill="currentColor" opacity="0.65" />
      <rect x="2" y="16" width="10" height="5" rx="1" fill="currentColor" />
      <rect x="16" y="2" width="10" height="5" rx="1" fill="currentColor" />
      <rect x="16" y="9" width="10" height="5" rx="1" fill="currentColor" opacity="0.8" />
      <rect x="16" y="16" width="6" height="10" rx="1" fill="currentColor" />
      <rect x="2" y="23" width="10" height="3" rx="1" fill="currentColor" opacity="0.7" />
    </svg>
  );
}

export function FileSureLogo({
  variant = 'light',
}: {
  variant?: 'light' | 'dark';
}) {
  const colorClass = variant === 'dark' ? 'text-[#B565D8]' : 'text-[#9346B2]';
  return (
    <div className={`inline-flex items-center gap-2 ${colorClass}`}>
      <FileSureMark className="h-5 w-5 shrink-0" />
      <span className="text-[17px] font-extrabold tracking-wider uppercase leading-none">
        FILESURE
      </span>
    </div>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-gray-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <FileSureLogo variant="light" />
          <div className="hidden h-4 w-px bg-gray-200 sm:block" aria-hidden="true" />
          <nav aria-label="Tool context" className="hidden items-center gap-2 text-sm sm:flex">
            <span className="text-gray-500">Free Tools</span>
            <span className="text-gray-300" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-gray-900">CIN &amp; LLPIN Checker</span>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700">
            <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#9346B2]" aria-hidden="true" />
            <span className="hidden sm:inline">100% Local · Offline Engine</span>
            <span className="sm:hidden">Offline</span>
          </span>
        </div>
      </div>
    </header>
  );
}
