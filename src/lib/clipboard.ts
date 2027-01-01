export interface CopyResult {
  ok: boolean;
  error?: string;
}

export async function copyToClipboard(text: string): Promise<CopyResult> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Clipboard permission was denied. Please copy manually.',
      };
    }
  }

  return {
    ok: false,
    error: 'Clipboard API is unavailable in this browser context.',
  };
}
