(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const startScreen = document.getElementById('startScreen');
  const gameOverScreen = document.getElementById('gameOverScreen');
  const finalScoreEl = document.getElementById('finalScore');
  const finalBestEl = document.getElementById('finalBest');
  const startBtn = document.getElementById('startBtn');
  const restartBtn = document.getElementById('restartBtn');
  const jumpBtn = document.getElementById('jumpBtn');

  const BEST_KEY = 'coinRunnerBest';

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = 0, height = 0, groundY = 0;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundY = height * 0.72;
  }
  window.addEventListener('resize', resize);
  resize();

  function vibrate(ms) {
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (e) {}
    }
  }

  const state = {
    mode: 'start',
    speed: 0,
    baseSpeed: 0,
    distance: 0,
    coins: 0,
    best: parseInt(localStorage.getItem(BEST_KEY) || '0', 10),
    obstacles: [],
    coinItems: [],
    particles: [],
    groundOffset: 0,
    hillOffset: 0,
    lastSpawnX: 0,
    elapsed: 0,
  };
  bestEl.textContent = 'BEST ' + state.best;

  const player = {
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    vy: 0,
    jumps: 0,
    maxJumps: 2,
    rot: 0,
    squash: 1,
  };

  function sizeFromHeight() {
    return Math.max(38, Math.min(64, height * 0.07));
  }

  function resetPlayer() {
    player.h = sizeFromHeight();
    player.w = player.h;
    player.x = width * 0.22;
    player.y = groundY - player.h;
    player.vy = 0;
    player.jumps = 0;
    player.rot = 0;
    player.squash = 1;
  }

  const GRAVITY = 2600;
  const JUMP_VELOCITY = -900;

  function jump() {
    if (state.mode !== 'playing') return;
    if (player.jumps < player.maxJumps) {
      player.vy = JUMP_VELOCITY * (player.jumps === 0 ? 1 : 0.82);
      player.jumps++;
      player.squash = 1.25;
      spawnParticles(player.x + player.w / 2, player.y + player.h, 5, '#ffffff');
    }
  }

  function spawnParticles(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 260,
        vy: -Math.random() * 260 - 40,
        life: 0.5 + Math.random() * 0.3,
        age: 0,
        color,
        size: 3 + Math.random() * 3,
      });
    }
  }

  function obstacleSize() {
    const h = sizeFromHeight() * (0.7 + Math.random() * 0.7);
    const w = h * 0.62;
    return { w, h };
  }

  function spawnObstacle(x) {
    const { w, h } = obstacleSize();
    state.obstacles.push({ x, y: groundY - h, w, h });
  }

  function spawnCoin(x, y) {
    state.coinItems.push({ x, y, r: sizeFromHeight() * 0.16, collected: false, bob: Math.random() * Math.PI * 2 });
  }

  function spawnCoinArc(startX, groundLevelY) {
    const count = 4 + Math.floor(Math.random() * 3);
    const arcHeight = sizeFromHeight() * 2.4;
    const spacing = sizeFromHeight() * 0.85;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const y = groundLevelY - Math.sin(t * Math.PI) * arcHeight - sizeFromHeight() * 0.4;
      spawnCoin(startX + i * spacing, y);
    }
  }

  function planSpawns() {
    const last = state.lastSpawnX;
    const gapMin = width * 0.55;
    const gapMax = width * 0.95;
    const nextX = last + gapMin + Math.random() * (gapMax - gapMin);
    if (nextX > width + 40) return;

    const roll = Math.random();
    if (roll < 0.55) {
      spawnObstacle(nextX);
      if (Math.random() < 0.6) {
        spawnCoinArc(nextX - sizeFromHeight() * 1.6, groundY - sizeFromHeight() * 1.1);
      }
    } else {
      spawnCoinArc(nextX, groundY - sizeFromHeight() * 0.6);
    }
    state.lastSpawnX = nextX;
    planSpawns();
  }

  function resetGame() {
    state.mode = 'playing';
    state.baseSpeed = width * 0.32;
    state.speed = state.baseSpeed;
    state.distance = 0;
    state.coins = 0;
    state.obstacles = [];
    state.coinItems = [];
    state.particles = [];
    state.groundOffset = 0;
    state.hillOffset = 0;
    state.elapsed = 0;
    state.lastSpawnX = width * 0.6;
    resetPlayer();
    planSpawns();
    scoreEl.textContent = '0';
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function gameOver() {
    state.mode = 'gameover';
    vibrate(120);
    const score = Math.floor(state.distance / 10) + state.coins * 10;
    if (score > state.best) {
      state.best = score;
      localStorage.setItem(BEST_KEY, String(state.best));
    }
    finalScoreEl.textContent = score;
    finalBestEl.textContent = 'BEST ' + state.best;
    bestEl.textContent = 'BEST ' + state.best;
    gameOverScreen.classList.remove('hidden');
  }

  function update(dt) {
    state.elapsed += dt;
    state.speed = state.baseSpeed + Math.min(state.elapsed * 9, state.baseSpeed * 0.9);
    const dx = state.speed * dt;
    state.distance += dx;
    state.groundOffset = (state.groundOffset + dx) % 40;
    state.hillOffset = (state.hillOffset + dx * 0.35) % width;

    player.vy += GRAVITY * dt;
    player.y += player.vy * dt;
    if (player.y + player.h >= groundY) {
      player.y = groundY - player.h;
      if (player.vy > 0) {
        player.vy = 0;
        player.jumps = 0;
      }
    }
    player.squash += (1 - player.squash) * Math.min(1, dt * 10);
    player.rot = Math.max(-0.5, Math.min(0.5, player.vy / 1800));

    for (const o of state.obstacles) o.x -= dx;
    state.obstacles = state.obstacles.filter(o => o.x + o.w > -20);

    const playerBox = { x: player.x + player.w * 0.18, y: player.y + player.h * 0.12, w: player.w * 0.64, h: player.h * 0.88 };
    for (const o of state.obstacles) {
      if (rectsOverlap(playerBox, o)) {
        gameOver();
        return;
      }
    }

    for (const c of state.coinItems) {
      c.x -= dx;
      c.bob += dt * 6;
      if (!c.collected) {
        const cx = c.x, cy = c.y + Math.sin(c.bob) * 4;
        const dxp = (player.x + player.w / 2) - cx;
        const dyp = (player.y + player.h / 2) - cy;
        const dist = Math.sqrt(dxp * dxp + dyp * dyp);
        if (dist < c.r + player.w * 0.4) {
          c.collected = true;
          state.coins++;
          spawnParticles(cx, cy, 8, '#ffd23f');
          vibrate(15);
        }
      }
    }
    state.coinItems = state.coinItems.filter(c => c.x > -40 && !c.collected);

    for (const p of state.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 900 * dt;
    }
    state.particles = state.particles.filter(p => p.age < p.life);

    if (state.obstacles.length + state.coinItems.length < 40) {
      state.lastSpawnX -= dx;
      planSpawns();
    }

    const score = Math.floor(state.distance / 10) + state.coins * 10;
    scoreEl.textContent = score;
  }

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#2b1b5e');
    grad.addColorStop(1, '#6b3fa0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = -1; i < 4; i++) {
      const bx = i * width * 0.5 - (state.hillOffset % (width * 0.5));
      ctx.beginPath();
      ctx.ellipse(bx, groundY - height * 0.02, width * 0.4, height * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#241246';
    ctx.fillRect(0, groundY, width, height - groundY);

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = -40 - state.groundOffset; x < width + 40; x += 40) {
      ctx.moveTo(x, groundY + 10);
      ctx.lineTo(x + 20, groundY + 10);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(width, groundY);
    ctx.stroke();
  }

  function drawPlayer() {
    ctx.save();
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    ctx.translate(cx, cy);
    ctx.rotate(player.rot);
    ctx.scale(1 / player.squash, player.squash);

    ctx.fillStyle = '#ffd23f';
    roundRect(-player.w / 2, -player.h / 2, player.w, player.h, player.w * 0.28);
    ctx.fill();

    ctx.fillStyle = '#1b1035';
    const eyeX = player.w * 0.14;
    ctx.beginPath();
    ctx.arc(eyeX, -player.h * 0.08, player.w * 0.07, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawObstacles() {
    for (const o of state.obstacles) {
      ctx.fillStyle = '#e0446b';
      roundRect(o.x, o.y, o.w, o.h, o.w * 0.18);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      roundRect(o.x, o.y, o.w, o.h * 0.25, o.w * 0.18);
      ctx.fill();
    }
  }

  function drawCoins() {
    for (const c of state.coinItems) {
      if (c.collected) continue;
      const cy = c.y + Math.sin(c.bob) * 4;
      ctx.save();
      ctx.translate(c.x, cy);
      ctx.scale(Math.max(0.2, Math.abs(Math.cos(c.bob * 0.6))), 1);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, c.r);
      grad.addColorStop(0, '#fff3c0');
      grad.addColorStop(1, '#ffc93f');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c98f0e';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const p of state.particles) {
      const alpha = 1 - p.age / p.life;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    drawBackground();
    drawObstacles();
    drawCoins();
    drawPlayer();
    drawParticles();
  }

  let lastTime = 0;
  function loop(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.033, (now - lastTime) / 1000);
    lastTime = now;

    if (state.mode === 'playing') update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function handleTap(e) {
    if (e) e.preventDefault();
    if (state.mode === 'playing') jump();
  }

  jumpBtn.addEventListener('pointerdown', handleTap);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      handleTap();
    }
  });

  startBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    startScreen.classList.add('hidden');
    resetGame();
  });

  restartBtn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    gameOverScreen.classList.add('hidden');
    resetGame();
  });

  resetPlayer();
  requestAnimationFrame(loop);
})();
