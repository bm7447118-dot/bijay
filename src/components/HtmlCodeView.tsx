import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';

interface HtmlCodeViewProps {
  htmlCode: string;
  onDownload: () => void;
}

export function HtmlCodeView({ htmlCode, onDownload }: HtmlCodeViewProps) {
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => {
    const lines = htmlCode.split('\n').length;
    const kb = (new Blob([htmlCode]).size / 1024).toFixed(1);
    return { lines, kb };
  }, [htmlCode]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(htmlCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = htmlCode;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-50">
            Standalone HTML Code
          </h1>
          <p className="text-sm text-slate-400 tabular-nums">
            index.html
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            {stats.lines} lines
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            {stats.kb} KB
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            Zero external dependencies
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy HTML
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Download index.html
          </button>
        </div>
      </div>

      <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
        Save this single file as <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-amber-300">index.html</code> and open it in any browser to play offline, or upload it directly to any static host.
      </p>

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0d1526]">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 text-xs text-slate-400">
          <span className="font-mono text-slate-300">index.html</span>
          <span>HTML + CSS + Canvas JS</span>
        </div>
        <div className="max-h-[540px] overflow-auto">
          <pre className="p-4 font-mono text-xs leading-6 text-slate-300">
            <code>{htmlCode}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
