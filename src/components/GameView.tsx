import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot, SunbreakEngine } from '../game/engine';
import { GAME_HEIGHT, GAME_WIDTH, LEVELS } from '../game/levels';

const INITIAL_HUD: HudSnapshot = {
  state: 'TITLE_MENU',
  score: 0,
  highScore: 0,
  levelIndex: 0,
  levelCount: LEVELS.length,
  levelName: LEVELS[0].name,
  lives: 3,
  combo: 0,
  bricksLeft: 0,
  muted: false,
  activeEffects: [],
  ballAttached: true,
};

interface GameViewProps {
  onOpenCode: () => void;
  onOpenPublish: () => void;
}

export function GameView({ onOpenCode, onOpenPublish }: GameViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SunbreakEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new SunbreakEngine(canvas, setHud);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const currentLevel = LEVELS[hud.levelIndex] ?? LEVELS[0];
  const isPlayingOrPaused = hud.state === 'PLAYING' || hud.state === 'PAUSED';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">
            Sunbreak
          </h1>
          <p className="text-sm text-slate-400">
            Stage {hud.levelIndex + 1} of {hud.levelCount}
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            {currentLevel.name}
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            {currentLevel.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm text-slate-400 tabular-nums">
          <span>
            Score <strong className="ml-1 font-mono font-medium text-slate-50">{hud.score.toLocaleString()}</strong>
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span>
            Best <strong className="ml-1 font-mono font-medium text-amber-400">{hud.highScore.toLocaleString()}</strong>
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span>
            Lives <strong className="ml-1 font-mono font-medium text-slate-50">{hud.lives}</strong>
          </span>
          {hud.combo >= 4 && (
            <>
              <span className="text-slate-700" aria-hidden="true">·</span>
              <span className="text-emerald-400 font-medium">
                x{Math.min(4, 1 + Math.floor((hud.combo - 1) / 4))} Combo
              </span>
            </>
          )}
        </div>
      </div>

      {/* Main game stage */}
      <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#0f172a] shadow-2xl shadow-black/40">
        <canvas
          ref={canvasRef}
          width={GAME_WIDTH}
          height={GAME_HEIGHT}
          className="block h-auto w-full touch-none cursor-pointer select-none"
          aria-label="Sunbreak brick breaker game canvas"
        />

        {hud.state !== 'PLAYING' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1220]/82 px-6 text-center backdrop-blur-sm">
            <div className="max-w-md space-y-4">
              {hud.state === 'TITLE_MENU' && (
                <>
                  <h2 className="text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">
                    Ready to play?
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-300">
                    Clear all {hud.levelCount} stages of bricks using your mouse, touch, or arrow keys.
                    Click or press Space to launch the ball.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.startNewGame(hud.levelIndex)}
                      className="rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Start Game
                    </button>
                    <button
                      type="button"
                      onClick={onOpenCode}
                      className="rounded-lg border border-slate-700 bg-slate-900/70 px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      View HTML Code
                    </button>
                  </div>
                </>
              )}

              {hud.state === 'PAUSED' && (
                <>
                  <h2 className="text-3xl font-semibold text-slate-50">Paused</h2>
                  <p className="text-sm text-slate-300">
                    Stage {hud.levelIndex + 1} · {hud.levelName} · {hud.bricksLeft} bricks left
                  </p>
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.togglePause()}
                      className="rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.restartLevel()}
                      className="rounded-lg border border-slate-700 bg-slate-900/70 px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Restart Stage
                    </button>
                  </div>
                </>
              )}

              {hud.state === 'LEVEL_CLEAR' && (
                <>
                  <h2 className="text-3xl font-semibold text-emerald-400">Stage Clear</h2>
                  <p className="text-sm text-slate-300 tabular-nums">
                    Score {hud.score.toLocaleString()} · Next up: {LEVELS[hud.levelIndex + 1]?.name}
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.nextLevel()}
                      className="rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Next Stage
                    </button>
                  </div>
                </>
              )}

              {hud.state === 'GAME_OVER' && (
                <>
                  <h2 className="text-3xl font-semibold text-slate-50">Game Over</h2>
                  <p className="text-sm text-slate-300 tabular-nums">
                    Final score {hud.score.toLocaleString()} · Best {hud.highScore.toLocaleString()}
                  </p>
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.startNewGame(0)}
                      className="rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Play Again
                    </button>
                    <button
                      type="button"
                      onClick={onOpenPublish}
                      className="rounded-lg border border-slate-700 bg-slate-900/70 px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      How to Publish
                    </button>
                  </div>
                </>
              )}

              {hud.state === 'VICTORY' && (
                <>
                  <h2 className="text-3xl font-semibold text-amber-400">All Stages Cleared</h2>
                  <p className="text-sm text-slate-300 tabular-nums">
                    Final score {hud.score.toLocaleString()} · Best {hud.highScore.toLocaleString()}
                  </p>
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.startNewGame(0)}
                      className="rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Play Again
                    </button>
                    <button
                      type="button"
                      onClick={onOpenPublish}
                      className="rounded-lg border border-slate-700 bg-slate-900/70 px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Publish Online
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Stage toolbar below canvas */}
      <div className="flex flex-col gap-4 border-t border-slate-800/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-slate-400">Stage</span>
          <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
            {LEVELS.map((lvl, idx) => {
              const active = hud.levelIndex === idx;
              return (
                <button
                  key={lvl.name}
                  type="button"
                  onClick={() => engineRef.current?.startNewGame(idx)}
                  title={lvl.name}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-800 text-amber-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {hud.activeEffects.length > 0 && (
            <div className="ml-2 flex items-center gap-3 text-xs text-sky-400 tabular-nums">
              {hud.activeEffects.map((effect) => (
                <span key={effect.type}>
                  {effect.label} {effect.secondsLeft}s
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hud.state === 'PLAYING' && hud.ballAttached && (
            <button
              type="button"
              onClick={() => engineRef.current?.launchAttachedBalls()}
              className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Ball
            </button>
          )}
          <button
            type="button"
            onClick={() => engineRef.current?.togglePause()}
            disabled={!isPlayingOrPaused}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {hud.state === 'PAUSED' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {hud.state === 'PAUSED' ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.restartLevel()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.toggleMute()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
          >
            {hud.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            {hud.muted ? 'Muted' : 'Sound'}
          </button>
        </div>
      </div>

      {/* Compact reference strip */}
      <div className="grid gap-6 border-t border-slate-800/80 pt-5 text-xs text-slate-400 sm:grid-cols-3">
        <div>
          <p className="font-medium text-slate-200">Controls</p>
          <p className="mt-1 leading-relaxed">
            Move with your mouse, finger, or Arrow / A–D keys. Click or press Space to launch or pause. Press M to mute.
          </p>
        </div>
        <div>
          <p className="font-medium text-slate-200">Special Bricks</p>
          <p className="mt-1 leading-relaxed">
            Steel bricks take 2 hits to break. Red blast bricks detonate surrounding bricks in a chain reaction.
          </p>
        </div>
        <div>
          <p className="font-medium text-slate-200">Power-Ups</p>
          <p className="mt-1 leading-relaxed">
            Catch falling tiles for <span className="text-sky-400">W</span> Wide Paddle,{' '}
            <span className="text-amber-400">M</span> Multi-Ball,{' '}
            <span className="text-emerald-400">S</span> Slow Ball, and{' '}
            <span className="text-red-400">+</span> Extra Life.
          </p>
        </div>
      </div>
    </div>
  );
}
