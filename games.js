// ---- arcade: two tiny canvas games sharing one screen and loop ----
(() => {
  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  const screen = document.getElementById('screen'), overlay = document.getElementById('overlay');
  const W = 640, H = 400;
  const css = getComputedStyle(document.documentElement);
  const ACC = css.getPropertyValue('--acc').trim(), MUTED = css.getPropertyValue('--muted').trim(), BAD = '#ff4d6d';
  const keys = {};
  const rand = n => Math.floor(Math.random() * n);

  const d = devicePixelRatio || 1;
  cv.width = W * d; cv.height = H * d;
  ctx.scale(d, d);

  // On small screens draw chips, paddle and labels bigger so their 12px text stays readable.
  // Capped at 1.8x so a tiny field doesn't fill up with chips.
  const scale = () => Math.min(1.8, Math.max(1, (11 * W) / ((cv.clientWidth || W) * 12)));

  // Commit catcher: move the branch, catch commits (+1), dodge bugs (-1 life). Speed ramps up.
  // Sizes at scale 1: chip 68x22, paddle 92x8 with its top at H-30, "main" label under it.
  const catcher = {
    title: 'commit catcher',
    help: '← → / A D or drag to move · catch commits, dodge bugs',
    reset() { this.x = W / 2; this.items = []; this.t = 0; this.spawn = 0; this.score = 0; this.lives = 3; this.dead = false; this.flash = 0; },
    step(dt) {
      const k = scale(), top = H - 22 * k - 8; // paddle top edge
      this.t += dt;
      this.flash = Math.max(0, this.flash - dt);
      if ((this.spawn -= dt) <= 0) {
        this.spawn = Math.max(0.28, 0.85 - this.t * 0.012);
        this.items.push({ x: 40 * k + Math.random() * (W - 80 * k), y: -16 * k, bug: Math.random() < Math.min(0.2 + this.t * 0.004, 0.4), sha: Math.random().toString(16).slice(2, 9) });
      }
      if (keys.left) this.x -= 460 * dt;
      if (keys.right) this.x += 460 * dt;
      this.x = Math.max(50 * k, Math.min(W - 50 * k, this.x));
      const speed = 130 + this.t * 5;
      this.items = this.items.filter(it => {
        it.y += speed * dt * (it.bug ? 1.2 : 1);
        // window is >= 36px tall so a fast chip can't skip it in one clamped frame
        if (it.y > top - 11 * k - 11 && it.y < top + 14 && Math.abs(it.x - this.x) < 80 * k) { // chip half-width + paddle half-width
          if (it.bug) { this.lives--; this.flash = 0.25; } else this.score++;
          return false;
        }
        return it.y < H + 20 * k;
      });
      if (this.lives <= 0) this.dead = true;
    },
    draw() {
      const k = scale(), top = H - 22 * k - 8;
      if (this.flash) { ctx.fillStyle = BAD; ctx.globalAlpha = this.flash * 1.2; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
      ctx.font = `600 ${Math.round(12 * k)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const it of this.items) {
        ctx.strokeStyle = ctx.fillStyle = it.bug ? BAD : ACC;
        ctx.strokeRect(it.x - 34 * k, it.y - 11 * k, 68 * k, 22 * k);
        ctx.fillText(it.bug ? '✕ bug' : it.sha, it.x, it.y);
      }
      ctx.fillStyle = ACC;
      ctx.fillRect(this.x - 46 * k, top, 92 * k, 8 * k);
      ctx.fillStyle = MUTED;
      ctx.fillText('main', this.x, top + 18 * k);
      hud(this.score, '♥'.repeat(this.lives));
    },
    pointer(x) { this.x = x; },
  };

  // Byte snake: eat commits, don't hit walls or yourself. Gets faster as you grow.
  // Cell size is picked per round: 20 (32x20 grid), or 40 (16x10) on small screens so cells stay tappable-big.
  // Only cell sizes that divide both 640 and 400 keep the grid flush, hence no in-between step.
  let C, COLS, ROWS;
  const snake = {
    title: 'byte snake',
    help: 'arrows / WASD or swipe · eat commits, avoid walls and your own tail',
    reset() {
      C = scale() >= 1.4 ? 40 : 20; COLS = W / C; ROWS = H / C;
      const x = Math.floor(COLS / 4), y = Math.floor(ROWS / 2);
      this.body = [[x, y], [x - 1, y], [x - 2, y]];
      this.dir = [1, 0]; this.next = [1, 0]; this.acc = 0; this.score = 0; this.dead = false; this.food = this.place();
    },
    place() { let p; do p = [rand(COLS), rand(ROWS)]; while (this.body.some(b => b[0] === p[0] && b[1] === p[1])); return p; },
    turn(dir) { if (dir[0] !== -this.dir[0] || dir[1] !== -this.dir[1]) this.next = dir; },
    step(dt) {
      this.acc += dt;
      const tick = Math.max(0.055, 0.12 - this.score * 0.003);
      while (this.acc >= tick && !this.dead) {
        this.acc -= tick;
        this.dir = this.next;
        const h = [this.body[0][0] + this.dir[0], this.body[0][1] + this.dir[1]];
        const eat = h[0] === this.food[0] && h[1] === this.food[1];
        const hitSelf = this.body.slice(0, eat ? undefined : -1).some(b => b[0] === h[0] && b[1] === h[1]); // tail moves away unless we grow
        if (h[0] < 0 || h[1] < 0 || h[0] >= COLS || h[1] >= ROWS || hitSelf) { this.dead = true; break; }
        this.body.unshift(h);
        if (eat) { this.score++; this.food = this.place(); } else this.body.pop();
      }
    },
    draw(t) {
      ctx.fillStyle = MUTED; ctx.globalAlpha = 0.18;
      const dot = C / 10, food = C / 4, gap = C / 10; // all proportional to the cell
      for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) ctx.fillRect(x * C + C / 2 - dot / 2, y * C + C / 2 - dot / 2, dot, dot);
      ctx.globalAlpha = 0.5 + Math.sin(t / 150) * 0.5;
      ctx.fillStyle = ACC;
      ctx.fillRect(this.food[0] * C + food, this.food[1] * C + food, C - 2 * food, C - 2 * food);
      this.body.forEach(([x, y], i) => {
        ctx.globalAlpha = Math.max(0.25, 1 - i / (this.body.length + 4));
        ctx.fillRect(x * C + gap, y * C + gap, C - 2 * gap, C - 2 * gap);
      });
      ctx.globalAlpha = 1;
      hud(this.score, 'len ' + this.body.length);
    },
  };

  // Deploy dash: your build races down the CI pipeline. One button: jump the failing tests.
  // y is height above the ground. Jump height and obstacle sizes scale together, and the gap
  // between tests is always longer than one jump, so every run is clearable.
  const GRAV = 2300;
  const runner = {
    title: 'deploy dash',
    help: 'space / ↑ / tap to jump · leap over failing tests',
    reset() { this.y = 0; this.vy = 0; this.obs = []; this.t = 0; this.dist = 0; this.next = 0.9; this.speed = 320; this.score = 0; this.dead = false; },
    jump() { if (this.y === 0) this.vy = 760 * Math.sqrt(scale()); },
    step(dt) {
      const k = scale(), ground = H - 40 * k, size = 26 * k, px = 90;
      const air = (2 * 760 * Math.sqrt(k)) / GRAV; // seconds spent in one jump
      this.t += dt;
      this.speed = Math.min(720, 320 + this.t * 9);
      this.dist += this.speed * dt;
      this.vy -= GRAV * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.vy = 0; }
      if ((this.next -= dt) <= 0) {
        this.next = air * (1.05 + Math.random() * 1.2);
        this.obs.push({ x: W + 10, w: (18 + rand(3) * 8) * k, h: (24 + rand(4) * 12) * k });
      }
      const pl = px - size / 2 + 3 * k, pr = px + size / 2 - 3 * k, pb = ground - this.y - 2 * k; // hitbox a touch smaller than the square
      for (const o of this.obs) {
        o.x -= this.speed * dt;
        if (pr > o.x && pl < o.x + o.w && pb > ground - o.h) { this.dead = true; return; }
        if (!o.passed && o.x + o.w < pl) { o.passed = true; this.score++; }
      }
      this.obs = this.obs.filter(o => o.x + o.w > -10);
    },
    draw() {
      const k = scale(), ground = H - 40 * k, size = 26 * k, px = 90;
      ctx.fillStyle = MUTED; ctx.globalAlpha = 0.4;
      ctx.fillRect(0, ground, W, 1);
      for (let x = -(this.dist % 48); x < W; x += 48) ctx.fillRect(x, ground + 10 * k, 20 * k, 2 * k); // pipeline rushing past
      ctx.globalAlpha = 1;
      ctx.font = `600 ${Math.round(12 * k)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = ctx.fillStyle = BAD;
      for (const o of this.obs) {
        ctx.strokeRect(o.x, ground - o.h, o.w, o.h);
        ctx.fillText('✕', o.x + o.w / 2, ground - o.h / 2);
      }
      ctx.fillStyle = ACC;
      if (this.y > 0) { ctx.globalAlpha = 0.25; ctx.fillRect(px - size / 2 - 10 * k, ground - this.y - size + this.vy * 0.02, size, size); ctx.globalAlpha = 1; } // motion ghost
      ctx.fillRect(px - size / 2, ground - this.y - size, size, size);
      ctx.fillStyle = MUTED;
      ctx.fillText('build', px, ground + 24 * k);
      hud(this.score, `${(this.speed / 320).toFixed(1)}x`);
    },
  };

  const games = { catcher, snake, runner };
  let game = catcher, running = false, last = 0;
  const bestKey = () => 'best:' + game.title;
  const best = () => { try { return +localStorage.getItem(bestKey()) || 0; } catch { return 0; } };

  function hud(score, right) {
    // canvas is drawn at 640 wide then shrunk to fit, so grow the font to stay >= 11 real px on small screens
    const px = Math.round(Math.max(14, (11 * W) / (cv.clientWidth || W)));
    ctx.font = `600 ${px}px "JetBrains Mono", monospace`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left'; ctx.fillStyle = ACC; ctx.fillText(`score ${score}`, 14, 12);
    ctx.textAlign = 'right'; ctx.fillStyle = MUTED; ctx.fillText(`${right}   best ${Math.max(best(), score)}`, W - 14, 12);
  }

  function show(title, text) {
    document.getElementById('ov-title').textContent = title;
    document.getElementById('ov-text').textContent = text;
    overlay.hidden = false;
  }

  function frame(t) {
    ctx.clearRect(0, 0, W, H);
    game.draw(t);
  }

  function loop(t) {
    if (!running) return;
    game.step(Math.min((t - last) / 1000, 0.05)); // clamp so a background tab doesn't teleport everything
    last = t;
    frame(t);
    if (game.dead) return end();
    requestAnimationFrame(loop);
  }

  function start() {
    game.reset();
    running = true;
    overlay.hidden = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }

  function end() {
    running = false;
    const record = game.score > best();
    if (record) try { localStorage.setItem(bestKey(), game.score); } catch {}
    show(record ? 'new high score!' : 'game over', `score ${game.score} · best ${best()}`);
  }

  function pick(name) {
    running = false;
    game = games[name];
    document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.game === name));
    game.reset();
    frame(0);
    show(game.title, game.help);
  }

  // focus the screen after picking, so the next Space starts the game instead of re-clicking the tab
  document.querySelector('.tabs').onclick = e => { const b = e.target.closest('button'); if (b) { pick(b.dataset.game); screen.focus(); } };

  const DIRS = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
  // listen on the whole page (it only holds the arcade), so keys work wherever focus is
  addEventListener('keydown', e => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.target.closest?.('a')) return; // let Enter/Space still follow nav links
    if (k === ' ' || k === 'Enter') { e.preventDefault(); if (!running) start(); else if (game === runner) runner.jump(); return; }
    if (!DIRS[k]) return;
    if (running) e.preventDefault(); // stop arrows scrolling the page mid-game
    if (game === snake) snake.turn(DIRS[k]);
    if (game === runner && DIRS[k][1] < 0) runner.jump();
    if (DIRS[k][0] < 0) keys.left = true;
    if (DIRS[k][0] > 0) keys.right = true;
  });
  addEventListener('keyup', e => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (DIRS[k]?.[0] < 0) keys.left = false;
    if (DIRS[k]?.[0] > 0) keys.right = false;
  });
  addEventListener('blur', () => { keys.left = keys.right = false; });

  // pointer: tap to start, drag to steer (catcher), swipe to turn (snake), tap to jump (runner)
  const toX = e => ((e.clientX - cv.getBoundingClientRect().left) / cv.clientWidth) * W;
  let swipe = null;
  screen.addEventListener('pointerdown', e => {
    screen.focus();
    if (!running) return start();
    swipe = [e.clientX, e.clientY];
    if (game === catcher) catcher.pointer(toX(e));
    if (game === runner) runner.jump();
  });
  screen.addEventListener('pointermove', e => {
    if (running && game === catcher && (e.buttons || e.pointerType === 'mouse')) catcher.pointer(toX(e));
  });
  screen.addEventListener('pointerup', e => {
    if (!swipe || game !== snake) return;
    const dx = e.clientX - swipe[0], dy = e.clientY - swipe[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 20) snake.turn(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
    swipe = null;
  });

  document.fonts?.ready.then(() => pick('catcher'));
  pick('catcher');
})();
