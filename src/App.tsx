import { useMemo, useState } from 'react';
import { GameView } from './components/GameView';
import { HtmlCodeView } from './components/HtmlCodeView';
import { PublishGuideView } from './components/PublishGuideView';
import { buildStandaloneHtml } from './game/standaloneHtml';

type ActiveTab = 'play' | 'code' | 'publish';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('play');
  const htmlCode = useMemo(() => buildStandaloneHtml(), []);

  const handleDownloadHtml = () => {
    const blob = new Blob([htmlCode], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'index.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#0b1220] text-slate-100">
      <header className="border-b border-slate-800/80 bg-[#0b1220]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1040px] items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => setActiveTab('play')}
            className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sunbreak
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => setActiveTab('play')}
              className={`border-b-2 pb-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'play'
                  ? 'border-amber-400 text-slate-50'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              Play Game
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('code')}
              className={`border-b-2 pb-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'code'
                  ? 'border-amber-400 text-slate-50'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              HTML Code
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('publish')}
              className={`border-b-2 pb-0.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'publish'
                  ? 'border-amber-400 text-slate-50'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              Publish Guide
            </button>
          </nav>

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Download HTML
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1040px] px-6 py-8">
        {activeTab === 'play' && (
          <GameView
            onOpenCode={() => setActiveTab('code')}
            onOpenPublish={() => setActiveTab('publish')}
          />
        )}
        {activeTab === 'code' && (
          <HtmlCodeView
            htmlCode={htmlCode}
            onDownload={handleDownloadHtml}
          />
        )}
        {activeTab === 'publish' && (
          <PublishGuideView
            onDownload={handleDownloadHtml}
            onOpenCode={() => setActiveTab('code')}
          />
        )}
      </main>
    </div>
  );
}
