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
// `pick` trims the response before caching so big lists stay small in storage.
// Paths go to api.github.com; a full https:// URL is fetched as-is (same caching).
async function gh(path, pick = d => d) {
  const key = 'gh:' + path;
  try { const c = JSON.parse(localStorage.getItem(key)); if (c && Date.now() - c.t < 36e5) return c.d; } catch {}
  const r = await fetch(path.startsWith('https://') ? path : 'https://api.github.com' + path);
  if (!r.ok) throw new Error(r.status === 403 ? 'GitHub rate limit hit, try again in a bit.' : 'GitHub API error ' + r.status);
  const d = pick(await r.json());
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
  <header><h3><a href="${esc(r.html_url)}" target="_blank" rel="noopener">${esc(r.name)}</a></h3>${hot ? '<span class="badge hot">featured</span>' : ''}${r.archived ? '<span class="badge">archived</span>' : ''}</header>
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
  const langs = [...new Set(repos.map(r => r.language).filter(Boolean))];
  $('#filters').innerHTML = ['all', ...langs].map(l => `<button data-lang="${esc(l)}" aria-pressed="${l === lang}">${esc(l)}</button>`).join('');
  const list = repos.filter(r => lang === 'all' || r.language === lang);
  $('#grid').innerHTML = list.map(card).join('') || '<p class="muted">nothing here yet.</p>';
}

$('#filters').onclick = e => { const b = e.target.closest('button'); if (b) { lang = b.dataset.lang; renderProjects(); } };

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
  const src = repos.filter(r => r.language);
  const counts = {};
  src.forEach(r => (counts[r.language] = (counts[r.language] || 0) + 1));
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  $('#langbar').innerHTML = sorted.map(([l, n]) => `<span style="--c:${color(l)};flex:${n}" title="${esc(l)}"></span>`).join('');
  $('#langlist').innerHTML = sorted.map(([l, n]) => `<li><i style="--c:${color(l)}"></i>${esc(l)}<b>${Math.round((n / src.length) * 100)}%</b></li>`).join('');
}

// Resolves (and adds .on to light the section up) the first time `el` scrolls into view.
const onView = el => new Promise(res => {
  if (reduced || !('IntersectionObserver' in window)) return res();
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); res(); } }, { threshold: 0.15 });
  io.observe(el);
}).then(() => el.classList.add('on'));

// ---- activity calendar ----
// GitHub's contribution calendar isn't in its public REST API, so this reads it from a free public mirror.
// Drawn as a dot matrix: one dot per day, columns are weeks starting Sunday, dot size/colour = activity.
async function renderCalendar() {
  const { contributions: days, total } = await gh(`https://github-contributions-api.jogruber.de/v4/${USER}?y=last`);
  const date = s => new Date(s + 'T00:00'); // API dates are YYYY-MM-DD; read them as local days
  const fmt = (s, o) => date(s).toLocaleDateString('en', o);
  const max = Math.max(1, ...days.map(d => d.count));
  const lead = date(days[0].date).getDay(); // blank cells so the first column starts on Sunday
  const weeks = Math.ceil((days.length + lead) / 7);

  // own 0-4 levels relative to the busiest day; GitHub's are quartiles, which flatten sparse years
  $('#cal').innerHTML = '<span class="pad"></span>'.repeat(lead) + days.map((d, i) => {
    const l = d.count ? Math.ceil((d.count / max) * 4) : 0, n = i + lead;
    return `<span style="--l:${l};--d:${Math.floor(n / 7) + (n % 7)}" data-date="${esc(d.date)}" data-n="${d.count}"></span>`;
  }).join('');

  const months = [];
  for (let c = 0; c < weeks; c++) {
    const first = days[Math.max(0, c * 7 - lead)].date, m = date(first).getMonth();
    if (m !== months.at(-1)?.m) months.push({ c, m, label: fmt(first, { month: 'short' }) });
  }
  if (months[1]?.c - months[0].c < 3) months.shift(); // partial first month would overlap the next label
  $('#cal-months').innerHTML = months.map(x => `<span style="grid-column:${x.c + 1} / span 3">${x.label}</span>`).join('');
  for (const el of [$('#cal'), $('#cal-months')]) el.style.setProperty('--w', weeks);
  $('.cal-wrap').scrollLeft = 1e6; // narrow screens scroll inside the box; start at the latest weeks

  $('#cal').onpointerover = e => {
    const c = e.target.closest('[data-date]'); if (!c) return;
    const n = +c.dataset.n;
    $('#cal-readout').innerHTML = `<span class="prompt">&gt;</span> ${fmt(c.dataset.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} · <b>${n}</b> contribution${n === 1 ? '' : 's'}`;
  };

  let longest = 0, run = 0;
  for (const d of days) { run = d.count ? run + 1 : 0; longest = Math.max(longest, run); }
  const best = days.reduce((a, b) => (b.count > a.count ? b : a));
  if (best.count) $('#y-best-label').textContent = `busiest day · ${fmt(best.date, { month: 'short', day: 'numeric' })}`;

  await onView($('#calendar'));
  countUp($('#y-total'), total.lastYear ?? days.reduce((s, d) => s + d.count, 0));
  countUp($('#y-days'), days.filter(d => d.count).length);
  countUp($('#y-streak'), longest);
  countUp($('#y-best'), best.count);
}

// ---- commits ----
const revealed = onView($('#activity'));

async function renderCommits() {
  // ponytail: last 100 commits from the 5 most recently pushed repos; 30-day stats undercount beyond that
  const active = [...repos].sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at)).slice(0, 5);
  let err;
  const lists = await Promise.all(active.map(r =>
    // no author= filter: commits made from an email not linked to the account wouldn't match it
    gh(`/repos/${r.full_name}/commits?per_page=100`, d => d.map(c => ({
      sha: c.sha, msg: c.commit.message.split('\n')[0], date: c.commit.author.date, url: c.html_url, repo: r.name, lang: r.language,
    }))).catch(e => ((err = e), [])) // empty repos answer 409, so one failure isn't fatal
  ));
  const commits = lists.flat().sort((a, b) => new Date(b.date) - new Date(a.date));
  if (!commits.length && err) throw err;

  const day = d => new Date(d).toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
  const counts = {};
  commits.forEach(c => (counts[day(c.date)] = (counts[day(c.date)] || 0) + 1));
  const days = Array.from({ length: 30 }, (_, i) => day(Date.now() - (29 - i) * 864e5));
  const vals = days.map(d => counts[d] || 0), max = Math.max(1, ...vals);
  let streak = 0;
  for (let i = vals[29] ? 29 : 28; i >= 0 && vals[i]; i--) streak++; // today not counted against you until it's over

  $('#bars').innerHTML = vals.map((n, i) => `<span style="--h:${n / max};--i:${i}" title="${days[i]} · ${n} commit${n === 1 ? '' : 's'}"></span>`).join('');
  $('#log').innerHTML = commits.slice(0, 15).map((c, i) => `<li style="--i:${i}">
    <a class="sha" href="${esc(c.url)}" target="_blank" rel="noopener">${c.sha.slice(0, 7)}</a>${i === 0 ? '<span class="head">HEAD →</span>' : ''}
    <span class="msg">${esc(c.msg)}</span>
    <span class="repo"><i style="--c:${c.lang ? color(c.lang) : 'var(--muted)'}"></i>${esc(c.repo)}</span>
    <time datetime="${esc(c.date)}">${ago(c.date)}</time></li>`).join('') || '<li class="muted">no commits yet.</li>';

  await revealed;
  countUp($('#c-total'), vals.reduce((a, b) => a + b, 0));
  countUp($('#c-days'), vals.filter(Boolean).length);
  countUp($('#c-streak'), streak);
}

// Name glitches on its own now and then (same effect as hover): a short burst every 3-9s.
function glitchNow() {
  const h = $('#name');
  h.classList.add('glitch');
  setTimeout(() => h.classList.remove('glitch'), 250 + Math.random() * 350);
  setTimeout(glitchNow, 3000 + Math.random() * 6000);
}

// ---- boot ----
typer($('#typed'), LINES);
if (!reduced) setTimeout(glitchNow, 1500);
renderCalendar().catch(() => {
  $('#cal-readout').innerHTML = '<span class="err">couldn\'t load the activity calendar right now.</span>';
});

(async () => {
  try {
    const [user, list] = await Promise.all([gh(`/users/${USER}`), gh(`/users/${USER}/repos?per_page=100&sort=pushed`)]);
    $('#avatar').src = user.avatar_url;
    $('#name').textContent = $('#name').dataset.text = user.name || user.login;
    $('#handle').textContent = '@' + user.login;
    if (user.bio) $('#bio').textContent = user.bio.toLowerCase();
    if (user.blog) { const url = /^https?:\/\//.test(user.blog) ? user.blog : 'https://' + user.blog; $('#blog').href = url; $('#blog').textContent = user.blog; }

    const rank = r => { const i = FEATURED.indexOf(r.name); return i < 0 ? Infinity : i; };
    repos = list
      .filter(r => !r.fork && r.name.toLowerCase() !== `${USER}.github.io`.toLowerCase())
      .sort((a, b) => rank(a) - rank(b) || b.stargazers_count - a.stargazers_count || new Date(b.pushed_at) - new Date(a.pushed_at));

    countUp($('#s-repos'), repos.length);
    countUp($('#s-stars'), repos.reduce((s, r) => s + r.stargazers_count, 0));
    countUp($('#s-followers'), user.followers);
    countUp($('#s-years'), Math.floor((Date.now() - new Date(user.created_at)) / 31557600000));
    renderProjects();
    renderStack();
  } catch (err) {
    $('#grid').innerHTML = `<p class="err">${esc(err.message)}</p>`;
    return;
  }

  try {
    await renderCommits();
  } catch (err) {
    $('#log').innerHTML = `<li class="err">${esc(err.message)}</li>`;
  }
})();
