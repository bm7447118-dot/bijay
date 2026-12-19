import { Download, ExternalLink } from 'lucide-react';

interface PublishGuideViewProps {
  onDownload: () => void;
  onOpenCode: () => void;
}

const HOSTING_OPTIONS = [
  {
    number: '01',
    title: 'Netlify Drop (Fastest — 30 seconds)',
    summary: 'Best if you just want a live link right now without creating a Git repository.',
    steps: [
      'Click Download HTML in the top bar to save index.html inside a new folder on your computer.',
      'Open app.netlify.com/drop in your browser.',
      'Drag the folder containing index.html onto the page.',
      'Netlify gives you a live HTTPS URL immediately that you can share anywhere.',
    ],
  },
  {
    number: '02',
    title: 'GitHub Pages (Free permanent URL)',
    summary: 'Best if you want to keep updating levels, colors, or mechanics over time.',
    steps: [
      'Create a new public repository on github.com.',
      'Click Add file → Upload files and upload your index.html file, then commit.',
      'Open Settings → Pages in your repository.',
      'Under Build and deployment, set Branch to main and folder to / (root), then click Save.',
      'Wait about a minute and your game goes live at username.github.io/repository-name.',
    ],
  },
  {
    number: '03',
    title: 'itch.io (Game arcade storefront)',
    summary: 'Best if you want other players to discover and play your game in a browser.',
    steps: [
      'Compress index.html into a single .zip file (making sure index.html is at the top level).',
      'Sign in at itch.io and select Upload new project.',
      'Set Kind of project to HTML, upload the .zip file, and check "This file will be played in the browser".',
      'Set viewport dimensions to 860 × 680, click Save, and switch Visibility to Public.',
    ],
  },
];

export function PublishGuideView({ onDownload, onOpenCode }: PublishGuideViewProps) {
  return (
    <div className="space-y-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-50">
            How to Publish Your Game
          </h1>
          <p className="text-sm leading-relaxed text-slate-400">
            You can publish this app live straight from AI Studio with the Publish button in chat, or download the standalone single-file HTML and host it free on any static web host.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenCode}
            className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Inspect HTML
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Download HTML
          </button>
        </div>
      </div>

      <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80">
        {HOSTING_OPTIONS.map((option) => (
          <section key={option.number} className="grid gap-6 py-8 md:grid-cols-12">
            <div className="md:col-span-4 space-y-2">
              <span className="font-mono text-xs text-amber-400">{option.number}</span>
              <h2 className="text-xl font-semibold text-slate-50">{option.title}</h2>
              <p className="text-sm leading-relaxed text-slate-400">{option.summary}</p>
            </div>
            <ol className="md:col-span-8 space-y-3 text-sm text-slate-300">
              {option.steps.map((step, idx) => (
                <li key={idx} className="flex gap-3 leading-relaxed">
                  <span className="font-mono text-xs leading-6 text-slate-500 tabular-nums shrink-0">
                    {idx + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-base font-semibold text-slate-100">Testing locally before uploading</h3>
          <p className="text-sm leading-relaxed text-slate-400">
            Double-click the downloaded <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-200">index.html</code> file on Windows, Mac, or Linux. Because it uses zero external libraries or servers, it runs immediately in Chrome, Safari, Edge, or Firefox.
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="inline-flex items-center gap-1.5 text-base font-semibold text-slate-100">
            Publishing tip
            <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
          </h3>
          <p className="text-sm leading-relaxed text-slate-400">
            Keep the filename as lowercase <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-slate-200">index.html</code> so every web host loads your game automatically when visitors open your root URL.
          </p>
        </div>
      </div>
    </div>
  );
}
