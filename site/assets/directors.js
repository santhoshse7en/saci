// Director Performance Index leaderboard: search, period / film-count / hit-rate filters, sorting and
// pagination over the server-embedded ranking (#dp-data). Same conventions as kolly.js: state in the URL
// (?q=&per=&min=&hit=&sort=&dir=&page=), every sort falls back to the official rank, missing values sort last.
(() => {
  const data = document.getElementById('dp-data'); if (!data) return;
  const { rows, pageSize, metrics, periods } = JSON.parse(data.textContent);
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const norm = s => String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const f1 = v => v == null ? '—' : Number(v).toFixed(1);
  const tools = $('dp-tools'), table = $('dp-table'), tbody = table.tBodies[0], cards = $('dp-cards'), pager = $('dp-pager'), empty = $('dp-empty'), count = $('dp-count');
  const el = { q: $('dp-q'), per: $('dp-per'), min: $('dp-min'), hit: $('dp-hit'), sort: $('dp-sort') };
  const dirBtn = $('dp-dir'), keys = rows.map(r => norm(r.name)), FILTERS = ['q', 'per', 'min', 'hit'], FIELDS = [...FILTERS, 'sort'];
  const span = new Map(periods.map(([v, a, b]) => [v, [a, b]]));

  const VAL = { rank: r => -r.rank, perf: r => r.perf, box: r => r.box, success: r => r.success, cf: r => r.cf, prod: r => r.prod, longevity: r => r.longevity, films: r => r.films, hitRate: r => r.hitRate, avg: r => r.avg, last: r => r.last, width: r => r.high - r.low, name: r => r.name };
  const DEF_DIR = { width: 'asc', name: 'asc' }, defDir = k => DEF_DIR[k] ?? 'desc';
  const DEFAULTS = { q: '', per: '', min: el.min.options[0].value, hit: '', sort: 'rank', dir: 'desc', page: 1 };
  const st = { ...DEFAULTS };

  const readUrl = () => {
    const u = new URLSearchParams(location.search);
    for (const k of FIELDS) if (u.has(k)) st[k] = u.get(k);
    if (!VAL[st.sort]) st.sort = 'rank';
    st.dir = u.get('dir') === 'asc' || u.get('dir') === 'desc' ? u.get('dir') : defDir(st.sort);
    st.page = Math.max(1, parseInt(u.get('page'), 10) || 1);
    for (const k of FIELDS.slice(1)) if (![...el[k].options].some(o => o.value === st[k])) st[k] = DEFAULTS[k];
  };
  const writeUrl = push => {
    const u = new URLSearchParams();
    for (const k of FIELDS) if (st[k] !== DEFAULTS[k]) u.set(k, st[k]);
    if (st.dir !== defDir(st.sort)) u.set('dir', st.dir);
    if (st.page > 1) u.set('page', st.page);
    const s = u.toString(), url = `${location.pathname}${s ? `?${s}` : ''}${location.hash}`;
    if (url !== `${location.pathname}${location.search}${location.hash}`) history[push ? 'pushState' : 'replaceState'](null, '', url);
  };

  const filtered = () => {
    const words = norm(st.q).split(' ').filter(Boolean), min = +st.min || 0, per = span.get(st.per), hit = st.hit === '' ? null : +st.hit;
    const out = rows.filter((r, i) => words.every(w => keys[i].includes(w)) && r.films >= min && (!per || r.years.some(y => y >= per[0] && y <= per[1]))
      && (hit == null || (r.hitRate != null && r.hitRate >= hit)));  // no sourced verdict: unknown, so not a match
    const v = VAL[st.sort], sgn = st.dir === 'asc' ? 1 : -1;
    return out.sort((a, b) => {
      const x = v(a), y = v(b);
      if (x == null || y == null) { if (x == null && y == null) return a.rank - b.rank; return x == null ? 1 : -1; }
      const c = typeof x === 'string' ? x.localeCompare(y, 'en') : x - y;
      return c * sgn || a.rank - b.rank;
    });
  };

  // Mirrors the server templates in pipeline/lib/directorpage.mjs (and kiHeat / kiRange in kollypage.mjs).
  const initials = s => String(s).split(/\s+/).filter(w => /^[\p{L}\p{N}]/u.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  const img = (r, size, cls) => r.img ? `<img class="${cls}" src="${esc(r.img)}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">` : `<span class="${cls} ki-ini" aria-hidden="true">${esc(initials(r.name))}</span>`;
  const link = r => r.href ? `<a href="${esc(r.href)}">${esc(r.name)}</a>` : `<span>${esc(r.name)}</span>`;
  const yrs = r => r.first == null ? '' : r.first === r.last ? `${r.first}` : `${r.first}–${r.last}`;
  const heat = (v, miss = 'Not enough data', sub = '') => v == null ? `<td class="num ki-na" title="${miss}">—${sub}</td>` : `<td class="num ki-h" style="--v:${Math.round(v)}">${f1(v)}${sub}</td>`;
  const range = r => `<span class="ki-rbar" role="img" aria-label="Likely range ${f1(r.low)} to ${f1(r.high)}"><u style="left:${r.low}%;width:${Math.max(0.8, r.high - r.low).toFixed(1)}%"></u><i style="left:${r.score}%"></i></span><span class="ki-sub">${f1(r.low)}–${f1(r.high)}</span>`;
  const hitsTxt = r => r.verdicts ? `${r.hits} of ${r.verdicts} hits` : 'No sourced verdict';
  const bar = r => `<span class="ki-bar" aria-hidden="true"><i style="width:${r.score}%"></i><u style="left:${r.low}%;width:${(r.high - r.low).toFixed(1)}%"></u></span>`;
  const rowHtml = r => `<tr data-id="${esc(r.id)}"${r.href ? ' class="ki-go"' : ''}><td class="num ki-rk">${r.rank}</td><td class="ki-actor dp-dir">${img(r, 40, 'ki-av')}<span class="ki-nm">${link(r)}${yrs(r) ? `<span class="ki-sub">${yrs(r)}</span>` : ''}</span></td>
<td class="num ki-sc"><b>${f1(r.score)}</b><span class="ki-pm">± ${f1((r.high - r.low) / 2)}</span></td><td class="ki-rg">${range(r)}</td><td class="num dp-n">${r.films}<span class="ki-sub">${r.gross_n} with gross</span></td>
${heat(r.perf)}${heat(r.box, 'No tracked worldwide gross')}${heat(r.success, 'Not enough data', `<span class="ki-sub">${hitsTxt(r)}</span>`)}${heat(r.cf)}</tr>`;
  const kv = (k, v) => `<div><dt>${esc(metrics[k][0])}</dt><dd>${v}</dd></div>`;
  const chip = f => `<a class="dp-chip dp-${f.g}" href="${esc(f.href)}" title="${esc(`${f.t} (${f.y}): film score ${f.s}${f.v ? `, ${f.v}` : ', no sourced verdict'}`)}"><b>${f1(f.s)}</b><span>${esc(f.t)}</span></a>`;
  const cardHtml = r => `<li class="ki-card dp-card"><div class="ki-ch"><span class="ki-crk" aria-label="Rank ${r.rank}">#${r.rank}</span>${img(r, 52, 'ki-cav')}<span class="ki-cn">${link(r)}<span class="ki-sub">${r.films} directed films since 2000${yrs(r) ? ` · ${yrs(r)}` : ''}</span></span>
<span class="ki-cs"><b>${f1(r.score)}</b><span class="ki-sub">± ${f1((r.high - r.low) / 2)} · Score</span></span></div>${bar(r)}
<dl class="ki-ck">${kv('perf', f1(r.perf))}${kv('box', f1(r.box))}${kv('success', `${f1(r.success)}<span class="ki-sub">${hitsTxt(r)}</span>`)}</dl>
${r.recent.length ? `<p class="dp-crec"><span class="ki-sub">Latest directed films</span><span class="dp-fr">${r.recent.map(chip).join('')}</span></p>` : ''}
<details class="ki-cd"><summary>More metrics</summary><dl class="ki-ck">${kv('range', `${f1(r.low)}–${f1(r.high)}`)}${kv('cf', f1(r.cf))}${kv('avg', f1(r.avg))}${kv('prod', f1(r.prod))}${kv('longevity', f1(r.longevity))}</dl>
<p class="ki-sub">Evidence: ${r.verdict_n} of ${r.films} directed films have a sourced verdict and ${r.gross_n} a tracked worldwide gross.</p></details></li>`;

  const pageList = (cur, n) => { const s = new Set([1, n, cur - 1, cur, cur + 1].filter(p => p >= 1 && p <= n)); const out = []; let last = 0; for (const p of [...s].sort((a, b) => a - b)) { if (p - last > 1) out.push('…'); out.push(p); last = p; } return out; };
  const AS = { rank: ['rank', 'score'], name: ['name'], width: ['range'], films: ['films'], perf: ['perf'], box: ['box'], success: ['success'], cf: ['cf'] };

  const render = (focusBoard = false) => {
    const list = filtered(), n = Math.max(1, Math.ceil(list.length / pageSize));
    st.page = Math.min(Math.max(1, st.page), n);
    const from = (st.page - 1) * pageSize, slice = list.slice(from, from + pageSize);
    tbody.innerHTML = slice.map(rowHtml).join('');
    cards.innerHTML = slice.map(cardHtml).join('');
    const none = !list.length, filt = FILTERS.some(k => st[k] !== DEFAULTS[k]);
    empty.hidden = !none; table.closest('.ki-tw').classList.toggle('ki-none', none); cards.classList.toggle('ki-none', none);
    count.textContent = none ? 'No directors match' : `Showing ${from + 1}–${from + slice.length} of ${list.length} directors${filt ? ` (filtered from ${rows.length})` : ''}`;
    $('dp-reset').hidden = !filt && st.sort === 'rank' && st.dir === 'desc';
    pager.hidden = n <= 1;
    pager.innerHTML = n <= 1 ? '' : `<button type="button" class="ki-pg" data-p="${st.page - 1}"${st.page === 1 ? ' disabled' : ''}>‹ Previous</button><span class="ki-pgs">${pageList(st.page, n).map(p => p === '…' ? '<span class="ki-gap" aria-hidden="true">…</span>' : `<button type="button" class="ki-pg" data-p="${p}"${p === st.page ? ' aria-current="page"' : ''} aria-label="Page ${p}">${p}</button>`).join('')}</span><button type="button" class="ki-pg" data-p="${st.page + 1}"${st.page === n ? ' disabled' : ''}>Next ›</button>`;
    for (const k of FIELDS) if (el[k].value !== st[k]) el[k].value = st[k];
    dirBtn.textContent = st.sort === 'name' ? (st.dir === 'asc' ? '↓ A–Z' : '↑ Z–A') : st.sort === 'width' ? (st.dir === 'asc' ? '↓ Narrowest' : '↑ Widest') : (st.dir === 'desc' ? '↓ High–low' : '↑ Low–high');
    dirBtn.setAttribute('aria-label', `Sort direction: ${dirBtn.textContent.slice(2)}`);
    table.querySelectorAll('thead th').forEach(th => {
      const k = th.dataset.k; if (!(AS[st.sort] ?? []).includes(k)) return th.removeAttribute('aria-sort');
      th.setAttribute('aria-sort', (k === 'rank' ? st.dir === 'desc' : st.dir === 'asc') ? 'ascending' : 'descending');
    });
    if (focusBoard) { const h = $('dp-board-h'); h.tabIndex = -1; h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  };
  const update = (patch, { push = false, keepPage = false, focus = false } = {}) => { Object.assign(st, patch); if (!keepPage) st.page = 1; writeUrl(push); render(focus); };

  let qt; el.q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => update({ q: el.q.value }), 120); });
  for (const k of ['per', 'min', 'hit']) el[k].addEventListener('change', () => update({ [k]: el[k].value }));
  el.sort.addEventListener('change', () => update({ sort: el.sort.value, dir: defDir(el.sort.value) }));
  dirBtn.addEventListener('click', () => update({ dir: st.dir === 'asc' ? 'desc' : 'asc' }));
  const reset = () => { Object.assign(st, DEFAULTS); writeUrl(true); render(); el.q.focus(); };
  $('dp-reset').addEventListener('click', reset); empty.querySelector('[data-reset]')?.addEventListener('click', reset);
  pager.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b && !b.disabled) update({ page: +b.dataset.p }, { push: true, keepPage: true, focus: true }); });
  window.addEventListener('popstate', () => { Object.assign(st, DEFAULTS); readUrl(); render(); });

  // Column headers sort too (the "?" tooltip button stays separate).
  const COL_SORT = { rank: 'rank', name: 'name', score: 'rank', range: 'width', films: 'films', perf: 'perf', box: 'box', success: 'success', cf: 'cf' };
  table.querySelectorAll('thead th').forEach(th => {
    const lab = th.querySelector('.ki-th'), txt = lab.firstChild, k = COL_SORT[th.dataset.k]; if (!k) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ki-sb'; b.textContent = txt.textContent; b.setAttribute('aria-label', `Sort by ${txt.textContent}`); txt.replaceWith(b);
    b.addEventListener('click', () => update(st.sort === k ? { dir: st.dir === 'asc' ? 'desc' : 'asc' } : { sort: k, dir: defDir(k) }));
  });
  // Whole row opens the profile (the name link stays the keyboard target); text selection is left alone.
  tbody.addEventListener('click', e => { if (e.target.closest('a,button') || getSelection()?.toString()) return; const a = e.target.closest('tr')?.querySelector('a[href]'); if (a) { if (e.ctrlKey || e.metaKey) window.open(a.href, '_blank', 'noopener'); else location.href = a.href; } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.ki-tip').forEach(t => t.classList.add('ki-off')); });
  document.addEventListener('pointerover', e => { const t = e.target.closest?.('.ki-tip'); if (t) t.classList.remove('ki-off'); });
  document.addEventListener('focusin', e => { const t = e.target.closest?.('.ki-tip'); if (t) t.classList.remove('ki-off'); });

  tools.hidden = false; cards.hidden = false;
  document.documentElement.classList.add('ki-on');
  readUrl(); render();
})();
