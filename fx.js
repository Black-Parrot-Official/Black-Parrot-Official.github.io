// Shared by every page: the reactive dot-field background and the konami "parrot mode".
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- background: dot field that reacts to the cursor ----
  const cv = document.getElementById('bg'), ctx = cv.getContext('2d'), G = 28;
  const acc = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim();
  let w, h, mx = -1e4, my = -1e4;
  const size = () => {
    const d = devicePixelRatio || 1;
    w = innerWidth; h = innerHeight;
    cv.width = w * d; cv.height = h * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    if (reduced) draw(0);
  };
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; });
  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    for (let x = G / 2; x < w; x += G) for (let y = G / 2; y < h; y += G) {
      const near = Math.max(0, 1 - Math.hypot(x - mx, y - my) / 180);
      const wave = (Math.sin(x * 0.012 + y * 0.008 + t * 0.0012) + 1) / 2;
      const r = 1 + near * 2.5;
      ctx.globalAlpha = 0.06 + wave * 0.1 + near * 0.8;
      ctx.fillStyle = near > 0.05 ? acc : '#9aa5ab';
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
    }
    if (!reduced) requestAnimationFrame(draw);
  }
  addEventListener('resize', size);
  size();
  if (!reduced) requestAnimationFrame(draw);

  // ---- konami: parrot mode ----
  const K = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a'.split(' ');
  let k = 0;
  addEventListener('keydown', e => {
    k = e.key === K[k] ? k + 1 : e.key === K[0] ? 1 : 0;
    if (k === K.length) { document.documentElement.classList.toggle('parrot'); k = 0; }
  });
})();
