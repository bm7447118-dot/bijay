import {
  BRICK_HEIGHT,
  BRICK_OFFSET_LEFT,
  BRICK_OFFSET_TOP,
  BRICK_PADDING,
  BRICK_STYLES,
  BRICK_WIDTH,
  GAME_HEIGHT,
  GAME_WIDTH,
  LEVELS,
} from './levels';

export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export type PowerUpType = 'WIDE' | 'MULTI' | 'SLOW' | 'LIFE';

export interface HudSnapshot {
  state: GameState;
  score: number;
  highScore: number;
  levelIndex: number;
  levelCount: number;
  levelName: string;
  lives: number;
  combo: number;
  bricksLeft: number;
  muted: boolean;
  activeEffects: { type: PowerUpType; label: string; secondsLeft: number }[];
  ballAttached: boolean;
}

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  type: string;
  hp: number;
  maxHp: number;
  points: number;
  hitFlash: number;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  attached: boolean;
  trail: { x: number; y: number }[];
}

interface PowerUp {
  x: number;
  y: number;
  vy: number;
  type: PowerUpType;
  w: number;
  h: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const STORAGE_KEY = 'sunbreak_high_score_v1';

const POWERUP_META: Record<
  PowerUpType,
  { color: string; badge: string; label: string }
> = {
  WIDE: { color: '#38bdf8', badge: 'W', label: 'Wide Paddle' },
  MULTI: { color: '#f59e0b', badge: 'M', label: 'Multi-Ball' },
  SLOW: { color: '#10b981', badge: 'S', label: 'Slow Ball' },
  LIFE: { color: '#ef4444', badge: '+', label: 'Extra Life' },
};

class SoundSynth {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.08,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainLevel, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public paddleHit() {
    this.tone(240, 0.07, 'sine', 0.09, 320);
  }

  public wallHit() {
    this.tone(190, 0.05, 'triangle', 0.05, 140);
  }

  public brickHit(combo: number, armored: boolean) {
    if (armored) {
      this.tone(310, 0.09, 'square', 0.05, 220);
      return;
    }
    const base = 360 + Math.min(combo, 12) * 38;
    this.tone(base, 0.11, 'triangle', 0.08, base * 1.18);
  }

  public blast() {
    this.tone(180, 0.24, 'sawtooth', 0.07, 55);
  }

  public powerUp() {
    this.tone(520, 0.08, 'sine', 0.08, 660);
    setTimeout(() => this.tone(780, 0.14, 'sine', 0.08, 980), 65);
  }

  public loseLife() {
    this.tone(260, 0.22, 'sawtooth', 0.07, 110);
  }

  public levelClear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.18, 'triangle', 0.09), i * 85);
    });
  }
}

export class SunbreakEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private sound = new SoundSynth();

  private rafId: number | null = null;
  private lastTime = 0;
  private hudThrottle = 0;

  private state: GameState = 'TITLE_MENU';
  private score = 0;
  private highScore = 0;
  private levelIndex = 0;
  private lives = 3;
  private combo = 0;

  private paddle = {
    x: GAME_WIDTH / 2 - 64,
    y: GAME_HEIGHT - 36,
    baseW: 128,
    w: 128,
    h: 14,
    speed: 640,
  };

  private bricks: Brick[] = [];
  private balls: Ball[] = [];
  private powerUps: PowerUp[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private wideTimer = 0;
  private slowTimer = 0;
  private shakeTimer = 0;
  private shakeMagnitude = 0;

  private keys = new Set<string>();
  private pointerActive = false;
  private pointerX = GAME_WIDTH / 2;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (hud: HudSnapshot) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) this.highScore = Math.max(0, parseInt(saved, 10) || 0);
    } catch {
      this.highScore = 0;
    }

    this.loadLevel(0, false);
    this.bindEvents();
    this.emitHud();
    this.render();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private bindEvents() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('blur', this.handleBlur);
  }

  public destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('blur', this.handleBlur);
  }

  private handleBlur = () => {
    this.keys.clear();
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.emitHud();
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (['ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
      e.preventDefault();
    }

    if (e.key === 'm' || e.key === 'M') {
      this.toggleMute();
      return;
    }

    if (e.key === 'p' || e.key === 'P') {
      if (this.state === 'PLAYING' || this.state === 'PAUSED') {
        this.togglePause();
      }
      return;
    }

    if (e.key === ' ' || e.key === 'Enter') {
      if (this.state === 'TITLE_MENU') {
        this.startNewGame();
      } else if (this.state === 'PLAYING') {
        const hasAttached = this.balls.some((b) => b.attached);
        if (hasAttached) {
          this.launchAttachedBalls();
        } else if (e.key === ' ') {
          this.togglePause();
        }
      } else if (this.state === 'PAUSED') {
        this.togglePause();
      } else if (this.state === 'LEVEL_CLEAR') {
        this.nextLevel();
      } else if (this.state === 'GAME_OVER' || this.state === 'VICTORY') {
        this.startNewGame();
      }
      return;
    }

    this.keys.add(e.key.toLowerCase());
    if (
      e.key === 'ArrowLeft' ||
      e.key === 'ArrowRight' ||
      e.key === 'a' ||
      e.key === 'A' ||
      e.key === 'd' ||
      e.key === 'D'
    ) {
      this.pointerActive = false;
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private clientToCanvasX(clientX: number): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0) return GAME_WIDTH / 2;
    return ((clientX - rect.left) / rect.width) * GAME_WIDTH;
  }

  private handlePointerMove = (e: PointerEvent) => {
    this.pointerX = this.clientToCanvasX(e.clientX);
    this.pointerActive = true;
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerX = this.clientToCanvasX(e.clientX);
    this.pointerActive = true;
    if (this.state === 'PLAYING') {
      this.launchAttachedBalls();
    }
  };

  public startNewGame(startLevel = 0) {
    this.score = 0;
    this.lives = 3;
    this.combo = 0;
    this.wideTimer = 0;
    this.slowTimer = 0;
    this.powerUps = [];
    this.particles = [];
    this.floatingTexts = [];
    this.loadLevel(startLevel, true);
    this.state = 'PLAYING';
    this.emitHud();
  }

  public restartLevel() {
    this.combo = 0;
    this.wideTimer = 0;
    this.slowTimer = 0;
    this.powerUps = [];
    this.particles = [];
    this.floatingTexts = [];
    this.loadLevel(this.levelIndex, true);
    this.state = 'PLAYING';
    this.emitHud();
  }

  public nextLevel() {
    if (this.levelIndex + 1 < LEVELS.length) {
      this.levelIndex += 1;
      this.combo = 0;
      this.wideTimer = 0;
      this.slowTimer = 0;
      this.powerUps = [];
      this.particles = [];
      this.floatingTexts = [];
      this.loadLevel(this.levelIndex, true);
      this.state = 'PLAYING';
      this.emitHud();
    } else {
      this.state = 'VICTORY';
      this.emitHud();
    }
  }

  public togglePause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
    }
    this.emitHud();
  }

  public toggleMute() {
    this.sound.muted = !this.sound.muted;
    this.emitHud();
  }

  public launchAttachedBalls() {
    const baseSpeed = this.getCurrentBallSpeed();
    let launched = false;
    for (const ball of this.balls) {
      if (ball.attached) {
        ball.attached = false;
        const spread = (Math.random() - 0.5) * 0.45;
        ball.vx = Math.sin(spread) * baseSpeed;
        ball.vy = -Math.cos(spread) * baseSpeed;
        launched = true;
      }
    }
    if (launched) {
      this.sound.paddleHit();
      this.emitHud();
    }
  }

  private getCurrentBallSpeed(): number {
    const levelSpeed = LEVELS[this.levelIndex].ballSpeed;
    return this.slowTimer > 0 ? levelSpeed * 0.72 : levelSpeed;
  }

  private loadLevel(index: number, resetPaddle = true) {
    this.levelIndex = Math.max(0, Math.min(index, LEVELS.length - 1));
    const level = LEVELS[this.levelIndex];
    this.bricks = [];

    level.rows.forEach((rowStr, rIdx) => {
      for (let cIdx = 0; cIdx < rowStr.length; cIdx++) {
        const ch = rowStr[cIdx];
        const style = BRICK_STYLES[ch];
        if (!style) continue;
        this.bricks.push({
          x: BRICK_OFFSET_LEFT + cIdx * (BRICK_WIDTH + BRICK_PADDING),
          y: BRICK_OFFSET_TOP + rIdx * (BRICK_HEIGHT + BRICK_PADDING),
          w: BRICK_WIDTH,
          h: BRICK_HEIGHT,
          type: ch,
          hp: style.hp,
          maxHp: style.hp,
          points: style.points,
          hitFlash: 0,
        });
      }
    });

    if (resetPaddle) {
      this.paddle.w = this.paddle.baseW;
      this.paddle.x = GAME_WIDTH / 2 - this.paddle.w / 2;
    }

    this.resetBallsOnPaddle();
  }

  private resetBallsOnPaddle() {
    this.balls = [
      {
        x: this.paddle.x + this.paddle.w / 2,
        y: this.paddle.y - 9,
        vx: 0,
        vy: 0,
        r: 8,
        attached: true,
        trail: [],
      },
    ];
  }

  private saveHighScore() {
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(this.highScore));
      } catch {
        // Ignore storage errors in restricted environments.
      }
    }
  }

  private spawnParticles(x: number, y: number, color: string, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 210;
      const maxLife = 0.25 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 3.5,
        color,
        life: maxLife,
        maxLife,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  private triggerShake(magnitude: number, duration = 0.14) {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private maybeDropPowerUp(x: number, y: number) {
    if (Math.random() > 0.24) return;
    const roll = Math.random();
    let type: PowerUpType = 'WIDE';
    if (roll < 0.34) type = 'WIDE';
    else if (roll < 0.64) type = 'MULTI';
    else if (roll < 0.88) type = 'SLOW';
    else type = 'LIFE';

    this.powerUps.push({
      x,
      y,
      vy: 145,
      type,
      w: 28,
      h: 22,
    });
  }

  private applyPowerUp(type: PowerUpType) {
    this.sound.powerUp();
    const meta = POWERUP_META[type];
    this.spawnFloatingText(
      this.paddle.x + this.paddle.w / 2,
      this.paddle.y - 18,
      meta.label,
      meta.color
    );

    if (type === 'WIDE') {
      this.wideTimer = 11;
      const center = this.paddle.x + this.paddle.w / 2;
      this.paddle.w = 184;
      this.paddle.x = Math.max(0, Math.min(GAME_WIDTH - this.paddle.w, center - this.paddle.w / 2));
    } else if (type === 'SLOW') {
      this.slowTimer = 9;
      this.normalizeBallSpeeds();
    } else if (type === 'LIFE') {
      this.lives = Math.min(5, this.lives + 1);
    } else if (type === 'MULTI') {
      const source = this.balls[0];
      if (source && this.balls.length < 6) {
        const targetSpeed = this.getCurrentBallSpeed();
        const angles = [-0.45, 0.45];
        for (const a of angles) {
          const baseAngle = source.attached
            ? -Math.PI / 2
            : Math.atan2(source.vy, source.vx);
          const nextAngle = baseAngle + a;
          this.balls.push({
            x: source.x,
            y: source.y,
            vx: Math.cos(nextAngle) * targetSpeed,
            vy: Math.sin(nextAngle) * targetSpeed,
            r: source.r,
            attached: false,
            trail: [],
          });
        }
        if (source.attached) {
          this.launchAttachedBalls();
        }
      }
    }
    this.emitHud();
  }

  private normalizeBallSpeeds() {
    const targetSpeed = this.getCurrentBallSpeed();
    for (const ball of this.balls) {
      if (ball.attached) continue;
      const mag = Math.hypot(ball.vx, ball.vy);
      if (mag > 0.01) {
        ball.vx = (ball.vx / mag) * targetSpeed;
        ball.vy = (ball.vy / mag) * targetSpeed;
      }
    }
  }

  private loop = (now: number) => {
    const dt = Math.min(0.032, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeMagnitude = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
    }

    for (const brick of this.bricks) {
      if (brick.hitFlash > 0) brick.hitFlash = Math.max(0, brick.hitFlash - dt * 5);
    }

    if (this.state !== 'PLAYING') return;

    // Power-up timers
    if (this.wideTimer > 0) {
      this.wideTimer = Math.max(0, this.wideTimer - dt);
      if (this.wideTimer === 0) {
        const center = this.paddle.x + this.paddle.w / 2;
        this.paddle.w = this.paddle.baseW;
        this.paddle.x = Math.max(0, Math.min(GAME_WIDTH - this.paddle.w, center - this.paddle.w / 2));
      }
    }

    if (this.slowTimer > 0) {
      this.slowTimer = Math.max(0, this.slowTimer - dt);
      if (this.slowTimer === 0) {
        this.normalizeBallSpeeds();
      }
    }

    // Paddle input
    let moveDir = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) moveDir -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) moveDir += 1;

    if (moveDir !== 0) {
      this.paddle.x += moveDir * this.paddle.speed * dt;
    } else if (this.pointerActive) {
      const target = this.pointerX - this.paddle.w / 2;
      this.paddle.x += (target - this.paddle.x) * Math.min(1, dt * 18);
    }
    this.paddle.x = Math.max(12, Math.min(GAME_WIDTH - this.paddle.w - 12, this.paddle.x));

    // Update power-ups
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const p = this.powerUps[i];
      p.y += p.vy * dt;
      if (
        p.y + p.h / 2 >= this.paddle.y &&
        p.y - p.h / 2 <= this.paddle.y + this.paddle.h &&
        p.x + p.w / 2 >= this.paddle.x &&
        p.x - p.w / 2 <= this.paddle.x + this.paddle.w
      ) {
        this.applyPowerUp(p.type);
        this.powerUps.splice(i, 1);
        continue;
      }
      if (p.y > GAME_HEIGHT + 30) {
        this.powerUps.splice(i, 1);
      }
    }

    // Update balls
    const targetSpeed = this.getCurrentBallSpeed();
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const ball = this.balls[i];
      if (ball.attached) {
        ball.x = this.paddle.x + this.paddle.w / 2;
        ball.y = this.paddle.y - ball.r - 1;
        ball.trail = [];
        continue;
      }

      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 7) ball.trail.shift();

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      // Wall bounce
      if (ball.x - ball.r <= 0) {
        ball.x = ball.r;
        ball.vx = Math.abs(ball.vx);
        this.sound.wallHit();
      } else if (ball.x + ball.r >= GAME_WIDTH) {
        ball.x = GAME_WIDTH - ball.r;
        ball.vx = -Math.abs(ball.vx);
        this.sound.wallHit();
      }

      if (ball.y - ball.r <= 0) {
        ball.y = ball.r;
        ball.vy = Math.abs(ball.vy);
        this.sound.wallHit();
      }

      // Paddle bounce
      if (
        ball.vy > 0 &&
        ball.y + ball.r >= this.paddle.y &&
        ball.y - ball.r <= this.paddle.y + this.paddle.h &&
        ball.x >= this.paddle.x - ball.r &&
        ball.x <= this.paddle.x + this.paddle.w + ball.r
      ) {
        const hitPos = (ball.x - (this.paddle.x + this.paddle.w / 2)) / (this.paddle.w / 2);
        const clamped = Math.max(-0.92, Math.min(0.92, hitPos));
        const angle = clamped * (Math.PI * 0.38);
        ball.vx = Math.sin(angle) * targetSpeed;
        ball.vy = -Math.cos(angle) * targetSpeed;
        ball.y = this.paddle.y - ball.r - 0.5;
        this.combo = 0;
        this.sound.paddleHit();
        this.spawnParticles(ball.x, this.paddle.y, '#fcd34d', 5);
      }

      // Brick collision
      for (let b = this.bricks.length - 1; b >= 0; b--) {
        const brick = this.bricks[b];
        const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.w));
        const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.h));
        const dx = ball.x - closestX;
        const dy = ball.y - closestY;
        if (dx * dx + dy * dy <= ball.r * ball.r) {
          const overlapX =
            Math.min(ball.x + ball.r - brick.x, brick.x + brick.w - (ball.x - ball.r));
          const overlapY =
            Math.min(ball.y + ball.r - brick.y, brick.y + brick.h - (ball.y - ball.r));

          if (overlapX < overlapY) {
            ball.vx = -ball.vx;
          } else {
            ball.vy = -ball.vy;
          }

          // Prevent nearly horizontal infinite loops
          if (Math.abs(ball.vy) < targetSpeed * 0.22) {
            ball.vy = ball.vy >= 0 ? targetSpeed * 0.26 : -targetSpeed * 0.26;
            const mag = Math.hypot(ball.vx, ball.vy);
            ball.vx = (ball.vx / mag) * targetSpeed;
            ball.vy = (ball.vy / mag) * targetSpeed;
          }

          this.damageBrick(b);
          break;
        }
      }

      // Ball lost
      if (ball.y - ball.r > GAME_HEIGHT + 24) {
        this.balls.splice(i, 1);
      }
    }

    if (this.balls.length === 0) {
      this.lives -= 1;
      this.combo = 0;
      this.wideTimer = 0;
      this.slowTimer = 0;
      this.paddle.w = this.paddle.baseW;
      this.powerUps = [];
      this.sound.loseLife();
      this.triggerShake(6, 0.2);

      if (this.lives <= 0) {
        this.saveHighScore();
        this.state = 'GAME_OVER';
      } else {
        this.resetBallsOnPaddle();
      }
      this.emitHud();
      return;
    }

    if (this.bricks.length === 0) {
      this.score += 500 * (this.levelIndex + 1);
      this.saveHighScore();
      this.sound.levelClear();
      this.state = this.levelIndex + 1 < LEVELS.length ? 'LEVEL_CLEAR' : 'VICTORY';
      this.emitHud();
      return;
    }

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.08) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private damageBrick(index: number) {
    const brick = this.bricks[index];
    if (!brick) return;
    const style = BRICK_STYLES[brick.type];
    brick.hp -= 1;
    brick.hitFlash = 1;

    if (brick.hp > 0) {
      this.sound.brickHit(this.combo, true);
      this.spawnParticles(brick.x + brick.w / 2, brick.y + brick.h / 2, style.highlight, 6);
      this.triggerShake(2, 0.07);
      return;
    }

    const cx = brick.x + brick.w / 2;
    const cy = brick.y + brick.h / 2;
    const isBlast = brick.type === 'X';
    this.bricks.splice(index, 1);

    this.combo += 1;
    const multiplier = Math.min(4, 1 + Math.floor((this.combo - 1) / 4));
    const earned = brick.points * multiplier;
    this.score += earned;
    this.saveHighScore();

    this.spawnParticles(cx, cy, style.fill, isBlast ? 20 : 11);
    this.spawnFloatingText(
      cx,
      cy,
      multiplier > 1 ? `+${earned} x${multiplier}` : `+${earned}`,
      style.highlight
    );
    this.maybeDropPowerUp(cx, cy);

    if (isBlast) {
      this.sound.blast();
      this.triggerShake(5.5, 0.18);
      const targets = this.bricks.filter((other) => {
        const dist = Math.hypot(
          other.x + other.w / 2 - cx,
          other.y + other.h / 2 - cy
        );
        return dist <= 110;
      });
      for (const target of targets) {
        const targetIndex = this.bricks.indexOf(target);
        if (targetIndex !== -1) {
          this.damageBrick(targetIndex);
        }
      }
    } else {
      this.sound.brickHit(this.combo, false);
      this.triggerShake(2.2, 0.07);
    }
  }

  private emitHud() {
    const activeEffects: HudSnapshot['activeEffects'] = [];
    if (this.wideTimer > 0) {
      activeEffects.push({
        type: 'WIDE',
        label: 'Wide Paddle',
        secondsLeft: Math.ceil(this.wideTimer),
      });
    }
    if (this.slowTimer > 0) {
      activeEffects.push({
        type: 'SLOW',
        label: 'Slow Ball',
        secondsLeft: Math.ceil(this.slowTimer),
      });
    }

    this.onHudUpdate({
      state: this.state,
      score: this.score,
      highScore: this.highScore,
      levelIndex: this.levelIndex,
      levelCount: LEVELS.length,
      levelName: LEVELS[this.levelIndex].name,
      lives: this.lives,
      combo: this.combo,
      bricksLeft: this.bricks.length,
      muted: this.sound.muted,
      activeEffects,
      ballAttached: this.balls.some((b) => b.attached),
    });
  }

  private drawRoundedRect(x: number, y: number, w: number, h: number, r: number) {
    const radius = Math.min(r, w / 2, h / 2);
    this.ctx.beginPath();
    this.ctx.moveTo(x + radius, y);
    this.ctx.arcTo(x + w, y, x + w, y + h, radius);
    this.ctx.arcTo(x + w, y + h, x, y + h, radius);
    this.ctx.arcTo(x, y + h, x, y, radius);
    this.ctx.arcTo(x, y, x + w, y, radius);
    this.ctx.closePath();
  }

  private render() {
    const ctx = this.ctx;
    ctx.save();

    if (this.shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * this.shakeMagnitude * 2;
      const sy = (Math.random() - 0.5) * this.shakeMagnitude * 2;
      ctx.translate(sx, sy);
    }

    // Playfield backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(1, '#131f38');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Subtle architectural grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 40; x < GAME_WIDTH; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, GAME_HEIGHT);
      ctx.stroke();
    }
    for (let y = 40; y < GAME_HEIGHT; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(GAME_WIDTH, y);
      ctx.stroke();
    }

    // Bricks
    for (const brick of this.bricks) {
      const style = BRICK_STYLES[brick.type];
      const cracked = brick.type === 'M' && brick.hp === 1;

      ctx.save();
      this.drawRoundedRect(brick.x, brick.y, brick.w, brick.h, 5);
      ctx.fillStyle = brick.hitFlash > 0.35 ? '#f8fafc' : cracked ? '#475569' : style.fill;
      ctx.fill();

      // Top bevel highlight
      this.drawRoundedRect(brick.x + 2, brick.y + 2, brick.w - 4, 5, 2.5);
      ctx.fillStyle = style.highlight;
      ctx.globalAlpha = 0.35;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Bottom edge depth
      ctx.strokeStyle = style.edge;
      ctx.lineWidth = 1.5;
      this.drawRoundedRect(brick.x + 0.75, brick.y + 0.75, brick.w - 1.5, brick.h - 1.5, 5);
      ctx.stroke();

      // Steel crack or Blast icon
      if (brick.type === 'X') {
        ctx.fillStyle = '#fef2f2';
        ctx.beginPath();
        ctx.arc(brick.x + brick.w / 2, brick.y + brick.h / 2, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (cracked) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(brick.x + brick.w * 0.34, brick.y + 4);
        ctx.lineTo(brick.x + brick.w * 0.48, brick.y + brick.h * 0.52);
        ctx.lineTo(brick.x + brick.w * 0.42, brick.y + brick.h * 0.65);
        ctx.lineTo(brick.x + brick.w * 0.62, brick.y + brick.h - 4);
        ctx.stroke();
      } else if (brick.type === 'M') {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.5)';
        ctx.beginPath();
        ctx.arc(brick.x + 9, brick.y + brick.h / 2, 2, 0, Math.PI * 2);
        ctx.arc(brick.x + brick.w - 9, brick.y + brick.h / 2, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Power-ups
    for (const p of this.powerUps) {
      const meta = POWERUP_META[p.type];
      ctx.save();
      this.drawRoundedRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, 6);
      ctx.fillStyle = meta.color;
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 13px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.badge, p.x, p.y + 0.5);
      ctx.restore();
    }

    // Paddle
    ctx.save();
    this.drawRoundedRect(this.paddle.x, this.paddle.y, this.paddle.w, this.paddle.h, 7);
    ctx.fillStyle = this.wideTimer > 0 ? '#38bdf8' : '#f8fafc';
    ctx.fill();
    this.drawRoundedRect(
      this.paddle.x + 12,
      this.paddle.y + 3,
      this.paddle.w - 24,
      3.5,
      2
    );
    ctx.fillStyle = this.wideTimer > 0 ? '#bae6fd' : '#f59e0b';
    ctx.fill();
    ctx.restore();

    // Balls + trails
    for (const ball of this.balls) {
      for (let i = 0; i < ball.trail.length; i++) {
        const pt = ball.trail[i];
        const ratio = (i + 1) / ball.trail.length;
        ctx.fillStyle = this.slowTimer > 0 ? '#10b981' : '#f59e0b';
        ctx.globalAlpha = ratio * 0.22;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, ball.r * (0.45 + ratio * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating score popups
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const t of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}
