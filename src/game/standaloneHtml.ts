import { BRICK_STYLES, GAME_HEIGHT, GAME_WIDTH, LEVELS } from './levels';

export function buildStandaloneHtml(): string {
  const levelsJson = JSON.stringify(LEVELS, null, 2)
    .split('\n')
    .map((line, i) => (i === 0 ? line : '      ' + line))
    .join('\n');

  const stylesJson = JSON.stringify(BRICK_STYLES, null, 2)
    .split('\n')
    .map((line, i) => (i === 0 ? line : '      ' + line))
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sunbreak — Brick Breaker Game</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      background: #0b1220;
      color: #f1f5f9;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
    }
    .shell { width: 100%; max-width: 820px; }
    .hud {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
      font-size: 14px;
      color: #94a3b8;
    }
    .hud strong { color: #f8fafc; font-variant-numeric: tabular-nums; }
    .hud-group { display: flex; align-items: center; gap: 14px; }
    .sep { opacity: 0.4; }
    .stage {
      position: relative;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid rgba(148, 163, 184, 0.2);
      background: #0f172a;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    }
    canvas {
      display: block;
      width: 100%;
      height: auto;
      touch-action: none;
      cursor: pointer;
    }
    .overlay {
      position: absolute;
      inset: 0;
      background: rgba(11, 18, 32, 0.8);
      backdrop-filter: blur(4px);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 24px;
      gap: 12px;
    }
    .overlay.hidden { display: none; }
    .overlay h1 { font-size: clamp(28px, 5vw, 44px); font-weight: 700; color: #f8fafc; }
    .overlay p { max-width: 420px; color: #cbd5e1; line-height: 1.5; font-size: 15px; }
    .btn {
      margin-top: 8px;
      background: #f59e0b;
      color: #0f172a;
      border: none;
      padding: 12px 28px;
      border-radius: 8px;
      font-weight: 700;
      font-size: 15px;
      cursor: pointer;
    }
    .btn:hover { background: #fbbf24; }
    .controls {
      margin-top: 12px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px;
      font-size: 13px;
      color: #94a3b8;
    }
    .link-btn {
      background: none;
      border: none;
      color: #cbd5e1;
      font-size: 13px;
      cursor: pointer;
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <div class="shell">
    <div class="hud">
      <div class="hud-group">
        <span>Score <strong id="score">0</strong></span>
        <span class="sep">·</span>
        <span>Best <strong id="best">0</strong></span>
        <span class="sep">·</span>
        <span>Level <strong id="level">1/${LEVELS.length}</strong></span>
      </div>
      <div class="hud-group">
        <span>Lives <strong id="lives">3</strong></span>
        <span class="sep">·</span>
        <button class="link-btn" id="pauseBtn" type="button">Pause</button>
        <button class="link-btn" id="muteBtn" type="button">Sound On</button>
      </div>
    </div>

    <div class="stage">
      <canvas id="game" width="${GAME_WIDTH}" height="${GAME_HEIGHT}"></canvas>
      <div class="overlay" id="overlay">
        <h1 id="overlayTitle">Sunbreak</h1>
        <p id="overlayText">Break all ${LEVELS.length} stages of tiles. Move with your mouse, touch, or arrow keys. Click or press Space to launch.</p>
        <button class="btn" id="actionBtn" type="button">Start Game</button>
      </div>
    </div>

    <div class="controls">
      <span>Move: Mouse, Touch, or ← / →</span>
      <span>Launch / Pause: Click or Space</span>
      <span>Mute: M</span>
    </div>
  </div>

  <script>
    (() => {
      const W = ${GAME_WIDTH};
      const H = ${GAME_HEIGHT};
      const COLS = 10, PAD = 8, TOP = 56, LEFT = 32, BH = 24;
      const BW = (W - LEFT * 2 - PAD * (COLS - 1)) / COLS;
      const STORAGE_KEY = 'sunbreak_high_score_v1';

      const STYLES = ${stylesJson};
      const LEVELS = ${levelsJson};

      const canvas = document.getElementById('game');
      const ctx = canvas.getContext('2d');
      const ui = {
        score: document.getElementById('score'),
        best: document.getElementById('best'),
        level: document.getElementById('level'),
        lives: document.getElementById('lives'),
        overlay: document.getElementById('overlay'),
        title: document.getElementById('overlayTitle'),
        text: document.getElementById('overlayText'),
        action: document.getElementById('actionBtn'),
        pause: document.getElementById('pauseBtn'),
        mute: document.getElementById('muteBtn'),
      };

      let audioCtx = null;
      let muted = false;
      function beep(freq, dur, type = 'triangle', vol = 0.08, endFreq) {
        if (muted) return;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + dur);
      }

      let state = 'TITLE';
      let score = 0;
      let best = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10) || 0;
      let levelIndex = 0;
      let lives = 3;
      let combo = 0;
      let wideTimer = 0;
      let slowTimer = 0;
      let shake = 0;

      const paddle = { x: W / 2 - 64, y: H - 36, baseW: 128, w: 128, h: 14, speed: 640 };
      let bricks = [];
      let balls = [];
      let powerUps = [];
      let particles = [];
      const keys = new Set();
      let pointerActive = false;
      let pointerX = W / 2;

      const POWERUP_META = {
        WIDE: { color: '#38bdf8', badge: 'W' },
        MULTI: { color: '#f59e0b', badge: 'M' },
        SLOW: { color: '#10b981', badge: 'S' },
        LIFE: { color: '#ef4444', badge: '+' },
      };

      function ballSpeed() {
        return LEVELS[levelIndex].ballSpeed * (slowTimer > 0 ? 0.72 : 1);
      }

      function saveBest() {
        if (score > best) {
          best = score;
          localStorage.setItem(STORAGE_KEY, String(best));
        }
      }

      function syncHud() {
        ui.score.textContent = score;
        ui.best.textContent = best;
        ui.level.textContent = (levelIndex + 1) + '/' + LEVELS.length;
        ui.lives.textContent = lives;
        ui.mute.textContent = muted ? 'Sound Off' : 'Sound On';
        ui.pause.textContent = state === 'PAUSED' ? 'Resume' : 'Pause';

        if (state === 'PLAYING') {
          ui.overlay.classList.add('hidden');
        } else {
          ui.overlay.classList.remove('hidden');
          if (state === 'TITLE') {
            ui.title.textContent = 'Sunbreak';
            ui.text.textContent = 'Break all ' + LEVELS.length + ' stages of tiles. Move with your mouse, touch, or arrow keys. Click or press Space to launch.';
            ui.action.textContent = 'Start Game';
          } else if (state === 'PAUSED') {
            ui.title.textContent = 'Paused';
            ui.text.textContent = 'Stage ' + (levelIndex + 1) + ': ' + LEVELS[levelIndex].name;
            ui.action.textContent = 'Resume';
          } else if (state === 'LEVEL_CLEAR') {
            ui.title.textContent = 'Stage Clear';
            ui.text.textContent = 'Up next: ' + LEVELS[levelIndex + 1].name;
            ui.action.textContent = 'Next Stage';
          } else if (state === 'GAME_OVER') {
            ui.title.textContent = 'Game Over';
            ui.text.textContent = 'Final score: ' + score + ' · Best: ' + best;
            ui.action.textContent = 'Play Again';
          } else if (state === 'VICTORY') {
            ui.title.textContent = 'You Won';
            ui.text.textContent = 'All ' + LEVELS.length + ' stages cleared · Score: ' + score;
            ui.action.textContent = 'Play Again';
          }
        }
      }

      function resetBalls() {
        balls = [{ x: paddle.x + paddle.w / 2, y: paddle.y - 9, vx: 0, vy: 0, r: 8, attached: true }];
      }

      function loadLevel(i) {
        levelIndex = i;
        bricks = [];
        LEVELS[i].rows.forEach((row, r) => {
          for (let c = 0; c < row.length; c++) {
            const type = row[c];
            const st = STYLES[type];
            if (!st) continue;
            bricks.push({
              x: LEFT + c * (BW + PAD),
              y: TOP + r * (BH + PAD),
              w: BW,
              h: BH,
              type,
              hp: st.hp,
              points: st.points,
            });
          }
        });
        paddle.w = paddle.baseW;
        paddle.x = W / 2 - paddle.w / 2;
        wideTimer = 0;
        slowTimer = 0;
        powerUps = [];
        particles = [];
        combo = 0;
        resetBalls();
      }

      function startGame() {
        score = 0;
        lives = 3;
        loadLevel(0);
        state = 'PLAYING';
        syncHud();
      }

      function launch() {
        const spd = ballSpeed();
        balls.forEach(b => {
          if (b.attached) {
            b.attached = false;
            const spread = (Math.random() - 0.5) * 0.45;
            b.vx = Math.sin(spread) * spd;
            b.vy = -Math.cos(spread) * spd;
          }
        });
        beep(240, 0.07, 'sine', 0.09, 320);
      }

      function burst(x, y, color, count = 10) {
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const s = 60 + Math.random() * 190;
          particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.45, color });
        }
      }

      function damageBrick(idx) {
        const b = bricks[idx];
        if (!b) return;
        const st = STYLES[b.type];
        b.hp -= 1;
        if (b.hp > 0) {
          beep(300, 0.08, 'square', 0.05, 220);
          burst(b.x + b.w / 2, b.y + b.h / 2, st.highlight, 6);
          return;
        }
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        const blast = b.type === 'X';
        bricks.splice(idx, 1);
        combo += 1;
        score += b.points * Math.min(4, 1 + Math.floor((combo - 1) / 4));
        saveBest();
        burst(cx, cy, st.fill, blast ? 18 : 10);
        if (Math.random() < 0.24) {
          const r = Math.random();
          const type = r < 0.34 ? 'WIDE' : r < 0.64 ? 'MULTI' : r < 0.88 ? 'SLOW' : 'LIFE';
          powerUps.push({ x: cx, y: cy, vy: 145, type });
        }
        if (blast) {
          beep(180, 0.22, 'sawtooth', 0.07, 55);
          shake = 5;
          const targets = bricks.filter(o => Math.hypot(o.x + o.w / 2 - cx, o.y + o.h / 2 - cy) <= 110);
          targets.forEach(t => {
            const idx = bricks.indexOf(t);
            if (idx !== -1) damageBrick(idx);
          });
        } else {
          beep(360 + Math.min(combo, 12) * 35, 0.1, 'triangle', 0.08);
          shake = 2;
        }
      }

      function normalizeSpeed() {
        const spd = ballSpeed();
        balls.forEach(b => {
          if (b.attached) return;
          const m = Math.hypot(b.vx, b.vy);
          if (m > 0) { b.vx = (b.vx / m) * spd; b.vy = (b.vy / m) * spd; }
        });
      }

      function update(dt) {
        if (shake > 0) shake = Math.max(0, shake - dt * 22);
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.life -= dt;
          if (p.life <= 0) { particles.splice(i, 1); continue; }
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
        }
        if (state !== 'PLAYING') return;

        if (wideTimer > 0) {
          wideTimer = Math.max(0, wideTimer - dt);
          if (wideTimer === 0) paddle.w = paddle.baseW;
        }
        if (slowTimer > 0) {
          slowTimer = Math.max(0, slowTimer - dt);
          if (slowTimer === 0) normalizeSpeed();
        }

        let dir = 0;
        if (keys.has('arrowleft') || keys.has('a')) dir -= 1;
        if (keys.has('arrowright') || keys.has('d')) dir += 1;
        if (dir) paddle.x += dir * paddle.speed * dt;
        else if (pointerActive) paddle.x += ((pointerX - paddle.w / 2) - paddle.x) * Math.min(1, dt * 18);
        paddle.x = Math.max(12, Math.min(W - paddle.w - 12, paddle.x));

        for (let i = powerUps.length - 1; i >= 0; i--) {
          const p = powerUps[i];
          p.y += p.vy * dt;
          if (p.y + 11 >= paddle.y && p.y - 11 <= paddle.y + paddle.h && p.x + 14 >= paddle.x && p.x - 14 <= paddle.x + paddle.w) {
            beep(660, 0.14, 'sine', 0.08, 920);
            if (p.type === 'WIDE') { wideTimer = 11; paddle.w = 184; }
            else if (p.type === 'SLOW') { slowTimer = 9; normalizeSpeed(); }
            else if (p.type === 'LIFE') lives = Math.min(5, lives + 1);
            else if (p.type === 'MULTI' && balls.length < 6) {
              const s = balls[0];
              if (s) {
                const spd = ballSpeed();
                const base = s.attached ? -Math.PI / 2 : Math.atan2(s.vy, s.vx);
                [-0.45, 0.45].forEach(a => balls.push({ x: s.x, y: s.y, vx: Math.cos(base + a) * spd, vy: Math.sin(base + a) * spd, r: s.r, attached: false }));
                if (s.attached) launch();
              }
            }
            powerUps.splice(i, 1);
          } else if (p.y > H + 30) powerUps.splice(i, 1);
        }

        const spd = ballSpeed();
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          if (b.attached) { b.x = paddle.x + paddle.w / 2; b.y = paddle.y - b.r - 1; continue; }
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x - b.r <= 0) { b.x = b.r; b.vx = Math.abs(b.vx); beep(190, 0.05); }
          if (b.x + b.r >= W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); beep(190, 0.05); }
          if (b.y - b.r <= 0) { b.y = b.r; b.vy = Math.abs(b.vy); beep(190, 0.05); }

          if (b.vy > 0 && b.y + b.r >= paddle.y && b.y - b.r <= paddle.y + paddle.h && b.x >= paddle.x - b.r && b.x <= paddle.x + paddle.w + b.r) {
            const hit = Math.max(-0.92, Math.min(0.92, (b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2)));
            const angle = hit * Math.PI * 0.38;
            b.vx = Math.sin(angle) * spd;
            b.vy = -Math.cos(angle) * spd;
            b.y = paddle.y - b.r - 0.5;
            combo = 0;
            beep(240, 0.07, 'sine', 0.09, 320);
          }

          for (let j = bricks.length - 1; j >= 0; j--) {
            const br = bricks[j];
            const cx = Math.max(br.x, Math.min(b.x, br.x + br.w));
            const cy = Math.max(br.y, Math.min(b.y, br.y + br.h));
            if ((b.x - cx) ** 2 + (b.y - cy) ** 2 <= b.r * b.r) {
              const ox = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r));
              const oy = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
              if (ox < oy) b.vx = -b.vx; else b.vy = -b.vy;
              damageBrick(j);
              break;
            }
          }

          if (b.y - b.r > H + 24) balls.splice(i, 1);
        }

        if (balls.length === 0) {
          lives -= 1; combo = 0; wideTimer = 0; slowTimer = 0; paddle.w = paddle.baseW; powerUps = [];
          beep(220, 0.2, 'sawtooth', 0.07, 100);
          if (lives <= 0) { saveBest(); state = 'GAME_OVER'; }
          else resetBalls();
          syncHud();
        } else if (bricks.length === 0) {
          score += 500 * (levelIndex + 1);
          saveBest();
          state = levelIndex + 1 < LEVELS.length ? 'LEVEL_CLEAR' : 'VICTORY';
          syncHud();
        } else {
          ui.score.textContent = score;
          ui.best.textContent = best;
          ui.lives.textContent = lives;
        }
      }

      function rrect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
      }

      function render() {
        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0f172a');
        bg.addColorStop(1, '#131f38');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        bricks.forEach(br => {
          const st = STYLES[br.type];
          const cracked = br.type === 'M' && br.hp === 1;
          rrect(br.x, br.y, br.w, br.h, 5);
          ctx.fillStyle = cracked ? '#475569' : st.fill;
          ctx.fill();
          ctx.strokeStyle = st.edge;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });

        powerUps.forEach(p => {
          const m = POWERUP_META[p.type];
          rrect(p.x - 14, p.y - 11, 28, 22, 6);
          ctx.fillStyle = m.color;
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(m.badge, p.x, p.y + 0.5);
        });

        rrect(paddle.x, paddle.y, paddle.w, paddle.h, 7);
        ctx.fillStyle = wideTimer > 0 ? '#38bdf8' : '#f8fafc';
        ctx.fill();
        rrect(paddle.x + 12, paddle.y + 3, paddle.w - 24, 3.5, 2);
        ctx.fillStyle = wideTimer > 0 ? '#bae6fd' : '#f59e0b';
        ctx.fill();

        balls.forEach(b => {
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fillStyle = '#fef3c7';
          ctx.fill();
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2;
          ctx.stroke();
        });

        particles.forEach(p => {
          ctx.globalAlpha = Math.max(0, p.life / 0.45);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        });
        ctx.globalAlpha = 1;
        ctx.restore();
      }

      let last = performance.now();
      function loop(now) {
        const dt = Math.min(0.032, (now - last) / 1000);
        last = now;
        update(dt);
        render();
        requestAnimationFrame(loop);
      }

      ui.action.addEventListener('click', () => {
        if (state === 'TITLE' || state === 'GAME_OVER' || state === 'VICTORY') startGame();
        else if (state === 'PAUSED') { state = 'PLAYING'; syncHud(); }
        else if (state === 'LEVEL_CLEAR') { loadLevel(levelIndex + 1); state = 'PLAYING'; syncHud(); }
      });
      ui.pause.addEventListener('click', () => {
        if (state === 'PLAYING') state = 'PAUSED';
        else if (state === 'PAUSED') state = 'PLAYING';
        syncHud();
      });
      ui.mute.addEventListener('click', () => { muted = !muted; syncHud(); });

      canvas.addEventListener('pointermove', e => {
        const r = canvas.getBoundingClientRect();
        pointerX = ((e.clientX - r.left) / r.width) * W;
        pointerActive = true;
      });
      canvas.addEventListener('pointerdown', e => {
        const r = canvas.getBoundingClientRect();
        pointerX = ((e.clientX - r.left) / r.width) * W;
        pointerActive = true;
        if (state === 'PLAYING') launch();
      });
      window.addEventListener('keydown', e => {
        if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
        if (e.key === 'm' || e.key === 'M') { muted = !muted; syncHud(); return; }
        if (e.key === ' ') {
          if (state === 'PLAYING') {
            if (balls.some(b => b.attached)) launch();
            else { state = 'PAUSED'; syncHud(); }
          } else if (state === 'PAUSED') { state = 'PLAYING'; syncHud(); }
          else ui.action.click();
          return;
        }
        keys.add(e.key.toLowerCase());
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'a' || e.key === 'd') pointerActive = false;
      });
      window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

      loadLevel(0);
      syncHud();
      requestAnimationFrame(loop);
    })();
  </script>
</body>
</html>
`;
}
