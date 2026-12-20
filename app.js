// ---- config: edit these ----
const USER = 'Black-Parrot-Official';
const FEATURED = ['rtm-windows', 'Telegram-Form-Submission-Script', 'cloudflare-website-proxy']; // pinned first, in this order
const LINES = ['shipping open source tools', 'rust · javascript · cloudflare workers', 'vibe coder, professionally'];
// ----------------------------

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const COLORS = { JavaScript: '#f1e05a', TypeScript: '#3178c6', Rust: '#dea584', Python: '#3572A5', HTML: '#e34c26', CSS: '#663399', Go: '#00ADD8', Shell: '#89e051', Java: '#b07219', 'C++': '#f34b7d', C: '#555555', Dart: '#00B4AB', Kotlin: '#A97BFF', PHP: '#4F5D95', Vue: '#41b883' };
const color = l => COLORS[l] || `hsl(${[...l].reduce((h, c) => h + c.charCodeAt(0), 0) % 360} 60% 60%)`;

function ago(d) {
  const s = (Date.now() - new Date(d)) / 1000;
  for (const [n, u] of [[31536000, 'y'], [2592000, 'mo'], [86400, 'd'], [3600, 'h'], [60, 'm']]) if (s >= n) return Math.floor(s / n) + u + ' ago';
  return 'just now';
}

// Unauthenticated API = 60 req/h per visitor IP; cache an hour so reloads are free.
async function gh(path) {
  const key = 'gh:' + path;
  try { const c = JSON.parse(localStorage.getItem(key)); if (c && Date.now() - c.t < 36e5) return c.d; } catch {}
  const r = await fetch('https://api.github.com' + path);
  if (!r.ok) throw new Error(r.status === 403 ? 'GitHub rate limit hit, try again in a bit.' : 'GitHub API error ' + r.status);
  const d = await r.json();
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch {}
  return d;
}

function typer(el, lines) {
  if (reduced) return (el.textContent = lines[0]);
  let i = 0, j = 0, del = false;
  (function tick() {
    el.textContent = lines[i].slice(0, (j += del ? -1 : 1));
    let wait = del ? 30 : 70;
    if (!del && j === lines[i].length) { del = true; wait = 1800; }
    else if (del && j === 0) { del = false; i = (i + 1) % lines.length; wait = 300; }
    setTimeout(tick, wait);
  })();
}

function countUp(el, n) {
  if (reduced) return (el.textContent = n);
  const t0 = performance.now();
  requestAnimationFrame(function f(t) {
    const p = Math.min((t - t0) / 1200, 1);
    el.textContent = Math.round(n * (1 - (1 - p) ** 3));
    if (p < 1) requestAnimationFrame(f);
  });
}

// ---- projects ----
let repos = [], lang = 'all';

const card = (r, i) => {
  const hot = FEATURED.includes(r.name);
  const live = /^https?:\/\//.test(r.homepage || '') ? `<a href="${esc(r.homepage)}" target="_blank" rel="noopener">live ↗</a>` : '';
  return `<article class="card${hot ? ' featured' : ''}" style="animation-delay:${Math.min(i, 12) * 40}ms">
  <header><h3><a href="${esc(r.html_url)}" target="_blank" rel="noopener">${esc(r.name)}</a></h3>${hot ? '<span class="badge hot">featured</span>' : ''}${r.fork ? '<span class="badge">fork</span>' : ''}${r.archived ? '<span class="badge">archived</span>' : ''}</header>
  <p>${esc(r.description) || '<span class="muted">no description yet</span>'}</p>
  ${r.topics?.length ? `<ul class="topics">${r.topics.slice(0, 4).map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  <footer>
    ${r.language ? `<span><i style="--c:${color(r.language)}"></i>${esc(r.language)}</span>` : ''}
    <span title="stars">★ ${r.stargazers_count}</span><span title="forks">⑂ ${r.forks_count}</span>
    <span>${ago(r.pushed_at)}</span>${live}
  </footer>
</article>`;
};

function renderProjects() {
  const pool = repos.filter(r => $('#show-forks').checked || !r.fork);
  const langs = [...new Set(pool.map(r => r.language).filter(Boolean))];
  if (!langs.includes(lang)) lang = 'all';
  $('#filters').innerHTML = ['all', ...langs].map(l => `<button data-lang="${esc(l)}" aria-pressed="${l === lang}">${esc(l)}</button>`).join('');
  const list = pool.filter(r => lang === 'all' || r.language === lang);
  $('#grid').innerHTML = list.map(card).join('') || '<p class="muted">nothing here yet.</p>';
}

$('#filters').onclick = e => { const b = e.target.closest('button'); if (b) { lang = b.dataset.lang; renderProjects(); } };
$('#show-forks').onchange = renderProjects;

// cursor spotlight + tilt
$('#grid').addEventListener('pointermove', e => {
  const c = e.target.closest('.card'); if (!c) return;
  const b = c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
  c.style.setProperty('--x', x * 100 + '%');
  c.style.setProperty('--y', y * 100 + '%');
  if (!reduced) c.style.transform = `perspective(800px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 6}deg)`;
});
$('#grid').addEventListener('pointerout', e => {
  const c = e.target.closest('.card');
  if (c && !c.contains(e.relatedTarget)) c.style.transform = '';
});

// ---- stack ----
function renderStack() {
  const own = repos.filter(r => !r.fork && r.language);
  const src = own.length ? own : repos.filter(r => r.language);
  const counts = {};
  src.forEach(r => (counts[r.language] = (counts[r.language] || 0) + 1));
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  $('#langbar').innerHTML = sorted.map(([l, n]) => `<span style="--c:${color(l)};flex:${n}" title="${esc(l)}"></span>`).join('');
  $('#langlist').innerHTML = sorted.map(([l, n]) => `<li><i style="--c:${color(l)}"></i>${esc(l)}<b>${Math.round((n / src.length) * 100)}%</b></li>`).join('');
}

// ---- activity ----
function describe(e) {
  const repo = `<a href="https://github.com/${esc(e.repo.name)}" target="_blank" rel="noopener">${esc(e.repo.name)}</a>`;
  const p = e.payload || {};
  switch (e.type) {
    case 'PushEvent': return `pushed ${p.size ? `${p.size} commit${p.size > 1 ? 's' : ''} ` : ''}to ${repo}`;
    case 'CreateEvent': return p.ref_type === 'repository' ? `created ${repo}` : `created ${esc(p.ref_type)} <code>${esc(p.ref)}</code> in ${repo}`;
    case 'DeleteEvent': return `deleted ${esc(p.ref_type)} <code>${esc(p.ref)}</code> in ${repo}`;
    case 'WatchEvent': return `starred ${repo}`;
    case 'ForkEvent': return `forked ${repo}`;
    case 'IssuesEvent': return `${esc(p.action)} an issue in ${repo}`;
    case 'IssueCommentEvent': return `commented on an issue in ${repo}`;
    case 'PullRequestEvent': return `${esc(p.action)} a pull request in ${repo}`;
    case 'ReleaseEvent': return `released <code>${esc(p.release?.tag_name)}</code> of ${repo}`;
    case 'PublicEvent': return `open-sourced ${repo}`;
    default: return `${esc(e.type.replace('Event', '').toLowerCase())} on ${repo}`;
  }
}

// ---- background: dot field that reacts to the cursor ----
function field() {
  const cv = $('#bg'), ctx = cv.getContext('2d'), G = 28;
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
}

// ---- konami: parrot mode ----
const K = 'ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a'.split(' ');
let k = 0;
addEventListener('keydown', e => {
  k = e.key === K[k] ? k + 1 : e.key === K[0] ? 1 : 0;
  if (k === K.length) { document.documentElement.classList.toggle('parrot'); k = 0; }
});

// ---- boot ----
field();
typer($('#typed'), LINES);

(async () => {
  try {
    const [user, list] = await Promise.all([gh(`/users/${USER}`), gh(`/users/${USER}/repos?per_page=100&sort=pushed`)]);
    $('#avatar').src = user.avatar_url;
    $('#name').textContent = $('#name').dataset.text = user.name || user.login;
    $('#handle').textContent = '@' + user.login;
    if (user.bio) $('#bio').textContent = user.bio.toLowerCase();
    if (user.blog) { const url = /^https?:\/\//.test(user.blog) ? user.blog : 'https://' + user.blog; $('#blog').href = url; $('#blog').textContent = user.blog; }

    const rank = r => { const i = FEATURED.indexOf(r.name); return i < 0 ? Infinity : i; };
    repos = list.filter(r => r.name.toLowerCase() !== `${USER}.github.io`.toLowerCase()).sort((a, b) => rank(a) - rank(b) || b.stargazers_count - a.stargazers_count || new Date(b.pushed_at) - new Date(a.pushed_at));

    countUp($('#s-repos'), user.public_repos);
    countUp($('#s-stars'), repos.filter(r => !r.fork).reduce((s, r) => s + r.stargazers_count, 0));
    countUp($('#s-followers'), user.followers);
    countUp($('#s-years'), Math.floor((Date.now() - new Date(user.created_at)) / 31557600000));
    renderProjects();
    renderStack();
  } catch (err) {
    $('#grid').innerHTML = `<p class="err">${esc(err.message)}</p>`;
  }

  try {
    const events = await gh(`/users/${USER}/events/public?per_page=30`);
    $('#feed').innerHTML = events.slice(0, 12).map(e => `<li>${describe(e)}<time datetime="${esc(e.created_at)}">${ago(e.created_at)}</time></li>`).join('') || '<li class="muted">quiet lately.</li>';
  } catch (err) {
    $('#feed').innerHTML = `<li class="err">${esc(err.message)}</li>`;
  }
})();
