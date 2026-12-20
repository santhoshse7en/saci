// Kolly Index leaderboard: search, era/film/score/range filters, sorting and pagination over the server-embedded
// ranking (#ki-data). State lives in the URL (?q=&era=&min=&smin=&wmax=&sort=&dir=&page=) so views are shareable and
// the back button works. Ordering is deterministic: every sort falls back to the official rank. No dependencies.
(() => {
  const data = document.getElementById('ki-data'); if (!data) return;
  const { rows, pageSize, metrics } = JSON.parse(data.textContent);
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const norm = s => String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const f1 = v => v == null ? '—' : Number(v).toFixed(1);
  const tools = $('ki-tools'), tbody = $('ki-table').tBodies[0], cards = $('ki-cards'), pager = $('ki-pager'), empty = $('ki-empty'), count = $('ki-count');
  const el = { q: $('ki-q'), era: $('ki-era'), min: $('ki-min'), smin: $('ki-smin'), wmax: $('ki-wmax'), sort: $('ki-sort') };
  const chips = [...document.querySelectorAll('#ki-eras [data-era]')];
  const dirBtn = $('ki-dir'), advBtn = $('ki-adv'), advP = $('ki-advp');
  const keys = rows.map(r => norm(r.name));
  const minDefault = el.min.options[0].value;

  // value per sort key; 'rank' sorts on the official order. Default direction is the "best first" reading.
  const VAL = { rank: r => -r.rank, perf: r => r.perf, box: r => r.box, success: r => r.success, cf: r => r.cf, prod: r => r.prod, longevity: r => r.longevity, films: r => r.films, reach: r => r.reach, width: r => r.high - r.low, name: r => r.name };
  const DEF_DIR = { width: 'asc', name: 'asc' };
  const defDir = k => DEF_DIR[k] ?? 'desc';
  const DEFAULTS = { q: '', era: '', min: minDefault, smin: '', wmax: '', sort: 'rank', dir: 'desc', page: 1 };
  const st = { ...DEFAULTS };

  const readUrl = () => {
    const u = new URLSearchParams(location.search);
    for (const k of ['q', 'era', 'min', 'smin', 'wmax', 'sort']) if (u.has(k)) st[k] = u.get(k);
    if (!VAL[st.sort]) st.sort = 'rank';
    st.dir = u.get('dir') === 'asc' || u.get('dir') === 'desc' ? u.get('dir') : defDir(st.sort);
    st.page = Math.max(1, parseInt(u.get('page'), 10) || 1);
    for (const k of ['era', 'min', 'smin', 'wmax', 'sort']) if (![...el[k].options].some(o => o.value === st[k])) st[k] = DEFAULTS[k];
  };
  const writeUrl = push => {
    const u = new URLSearchParams();
    for (const k of ['q', 'era', 'min', 'smin', 'wmax', 'sort']) if (st[k] !== DEFAULTS[k]) u.set(k, st[k]);
    if (st.dir !== defDir(st.sort)) u.set('dir', st.dir);
    if (st.page > 1) u.set('page', st.page);
    const s = u.toString(), url = `${location.pathname}${s ? `?${s}` : ''}${location.hash}`;
    if (url !== `${location.pathname}${location.search}${location.hash}`) history[push ? 'pushState' : 'replaceState'](null, '', url);
  };

  const filtered = () => {
    const words = norm(st.q).split(' ').filter(Boolean), min = +st.min || 0, smin = st.smin === '' ? -1 : +st.smin, wmax = st.wmax === '' ? Infinity : +st.wmax;
    const out = rows.filter((r, i) => words.every(w => keys[i].includes(w)) && (!st.era || r.era === st.era) && r.films >= min && r.score >= smin && (r.high - r.low) <= wmax);
    const v = VAL[st.sort], sgn = st.dir === 'asc' ? 1 : -1;
    return out.sort((a, b) => {
      const x = v(a), y = v(b);
      if (x == null || y == null) { if (x == null && y == null) return a.rank - b.rank; return x == null ? 1 : -1; } // missing values last
      const c = typeof x === 'string' ? x.localeCompare(y, 'en') : x - y;
      return c * sgn || a.rank - b.rank;                                                                                  // ties: official order
    });
  };

  const initials = s => String(s).split(/\s+/).filter(w => /^[\p{L}\p{N}]/u.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  const img = (r, size, cls) => r.img ? `<img class="${cls}" src="${esc(r.img)}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">` : `<span class="${cls} ki-ini" aria-hidden="true">${esc(initials(r.name))}</span>`;
  const link = r => r.href ? `<a href="${esc(r.href)}">${esc(r.name)}</a>` : `<span>${esc(r.name)}</span>`;
  const bar = r => `<span class="ki-bar" aria-hidden="true"><i style="width:${r.score}%"></i><u style="left:${r.low}%;width:${(r.high - r.low).toFixed(1)}%"></u></span>`;
  // Mirrors kiHeat / kiReach / kiRange in pipeline/lib/kollypage.mjs.
  const ec = r => `ki-e${r.era || 'n'}`;
  const heat = (v, miss = 'Not enough data') => v == null ? `<td class="num ki-na" title="${miss}">—</td>` : `<td class="num ki-h" style="--v:${Math.round(v)}">${f1(v)}</td>`;
  const reach = r => r.reach == null ? '<span class="ki-na" title="No verified figure">—</span>' : `${r.reach >= 10 ? r.reach.toFixed(1) : r.reach.toFixed(2)}M${r.reach_flag ? '<sup title="Unverified or flagged account">*</sup>' : ''}`;
  const range = r => `<span class="ki-rbar" role="img" aria-label="Likely range ${f1(r.low)} to ${f1(r.high)}"><u style="left:${r.low}%;width:${Math.max(0.8, r.high - r.low).toFixed(1)}%"></u><i style="left:${r.score}%"></i></span><span class="ki-sub">${f1(r.low)}–${f1(r.high)}</span>`;
  const best = r => r.best ? `${r.best.href ? `<a href="${esc(r.best.href)}">${esc(r.best.title)}</a>` : esc(r.best.title)} <span class="ki-sub">${r.best.year}</span>` : '<span class="ki-na">—</span>';
  const rowHtml = r => `<tr data-id="${esc(r.id)}"${r.href ? ' class="ki-go"' : ''}><td class="num ki-rk">${r.rank}</td><td class="ki-actor ${ec(r)}">${img(r, 40, 'ki-av')}<span class="ki-nm">${link(r)}<span class="ki-sub">${r.debut ? `Debut ${r.debut} · ` : ''}${r.films} films</span></span></td>
<td class="num ki-sc ${ec(r)}"><i class="ki-dot" aria-hidden="true"></i><b>${f1(r.score)}</b><span class="ki-pm">± ${f1((r.high - r.low) / 2)}</span></td><td class="ki-rg">${range(r)}</td>
${heat(r.perf)}${heat(r.box, 'No tracked worldwide gross')}${heat(r.success)}${heat(r.cf)}<td class="num ki-reach">${reach(r)}</td><td class="ki-best">${best(r)}</td></tr>`;
  const kv = (k, v, sub = '') => `<div><dt>${esc(metrics[k][0])}</dt><dd>${v}${sub}</dd></div>`;
  const cardHtml = r => `<li class="ki-card ${ec(r)}"><div class="ki-ch"><span class="ki-crk" aria-label="Rank ${r.rank}">#${r.rank}</span>${img(r, 52, 'ki-cav')}<span class="ki-cn">${link(r)}${r.debut ? `<span class="ki-sub">Debut ${r.debut}</span>` : ''}</span>
<span class="ki-cs"><b>${f1(r.score)}</b><span class="ki-sub">± ${f1((r.high - r.low) / 2)} · SACI RANK score</span></span></div>${bar(r)}
<dl class="ki-ck">${kv('perf', f1(r.perf))}${kv('box', f1(r.box))}${kv('success', f1(r.success))}</dl>${r.best ? `<p class="ki-cbest">Best: ${best(r)}</p>` : ''}
<details class="ki-cd"><summary>More metrics</summary><dl class="ki-ck">${kv('range', `${f1(r.low)}–${f1(r.high)}`)}${kv('films', r.films)}${kv('cf', f1(r.cf))}${kv('reach', reach(r))}${kv('prod', f1(r.prod))}${kv('longevity', f1(r.longevity))}</dl>
<p class="ki-sub">Box-office data: ${r.gross_n ?? 0} of ${r.films} films have a tracked worldwide gross; ${r.verdict_n ?? 0} have a sourced verdict.</p>
<p class="ki-sub">Score range: narrower means more certain, not better. ${esc(metrics.range[1].split('. ')[0])}.</p></details></li>`;

  const pageList = (cur, n) => { const s = new Set([1, n, cur - 1, cur, cur + 1].filter(p => p >= 1 && p <= n)); const out = []; let last = 0; for (const p of [...s].sort((a, b) => a - b)) { if (p - last > 1) out.push('…'); out.push(p); last = p; } return out; };

  const render = (focusBoard = false) => {
    const list = filtered(), n = Math.max(1, Math.ceil(list.length / pageSize));
    st.page = Math.min(Math.max(1, st.page), n);
    const from = (st.page - 1) * pageSize, slice = list.slice(from, from + pageSize);
    tbody.innerHTML = slice.map(rowHtml).join('');
    cards.innerHTML = slice.map(cardHtml).join('');
    const none = !list.length;
    empty.hidden = !none; $('ki-table').closest('.ki-tw').classList.toggle('ki-none', none); cards.classList.toggle('ki-none', none);
    const filt = ['q', 'era', 'min', 'smin', 'wmax'].some(k => st[k] !== DEFAULTS[k]);
    count.textContent = none ? 'No actors match' : `Showing ${from + 1}–${from + slice.length} of ${list.length} actors${filt ? ` (filtered from ${rows.length})` : ''}`;
    $('ki-reset').hidden = !filt && st.sort === 'rank' && st.dir === 'desc';
    pager.hidden = n <= 1;
    pager.innerHTML = n <= 1 ? '' : `<button type="button" class="ki-pg" data-p="${st.page - 1}"${st.page === 1 ? ' disabled' : ''}>‹ Previous</button><span class="ki-pgs">${pageList(st.page, n).map(p => p === '…' ? '<span class="ki-gap" aria-hidden="true">…</span>' : `<button type="button" class="ki-pg" data-p="${p}"${p === st.page ? ' aria-current="page"' : ''} aria-label="Page ${p}">${p}</button>`).join('')}</span><button type="button" class="ki-pg" data-p="${st.page + 1}"${st.page === n ? ' disabled' : ''}>Next ›</button>`;
    // controls mirror state
    for (const k of ['q', 'era', 'min', 'smin', 'wmax', 'sort']) if (el[k].value !== st[k]) el[k].value = st[k];
    chips.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.era === st.era)));
    dirBtn.textContent = st.sort === 'name' ? (st.dir === 'asc' ? '↓ A–Z' : '↑ Z–A') : st.sort === 'width' ? (st.dir === 'asc' ? '↓ Narrowest' : '↑ Widest') : (st.dir === 'desc' ? '↓ High–low' : '↑ Low–high');
    dirBtn.setAttribute('aria-label', `Sort direction: ${dirBtn.textContent.slice(2)}`);
    // aria-sort describes the column's own values: under the official order, Rank ascends while SACI RANK score descends.
    const AS = { rank: ['rank', 'score'], name: ['name'], width: ['range'], films: [], reach: ['reach'], perf: ['perf'], box: ['box'], success: ['success'], cf: ['cf'], prod: [], longevity: [] };
    document.querySelectorAll('#ki-table thead th').forEach(th => {
      const k = th.dataset.k; if (!AS[st.sort].includes(k)) return th.removeAttribute('aria-sort');
      const asc = k === 'rank' ? st.dir === 'desc' : st.dir === 'asc';
      th.setAttribute('aria-sort', asc ? 'ascending' : 'descending');
    });
    if (focusBoard) { const h = $('ki-board-h'); h.tabIndex = -1; h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
  };
  const update = (patch, { push = false, keepPage = false, focus = false } = {}) => { Object.assign(st, patch); if (!keepPage) st.page = 1; writeUrl(push); render(focus); };

  // ---- wire controls
  let qt; el.q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => update({ q: el.q.value }), 120); });
  for (const k of ['era', 'min', 'smin', 'wmax']) el[k].addEventListener('change', () => update({ [k]: el[k].value }));
  el.sort.addEventListener('change', () => update({ sort: el.sort.value, dir: defDir(el.sort.value) }));
  dirBtn.addEventListener('click', () => update({ dir: st.dir === 'asc' ? 'desc' : 'asc' }));
  advBtn.addEventListener('click', () => { const open = advP.hidden; advP.hidden = !open; advBtn.setAttribute('aria-expanded', String(open)); });
  const reset = () => { Object.assign(st, DEFAULTS); writeUrl(true); render(); el.q.focus(); };
  $('ki-reset').addEventListener('click', reset); empty.querySelector('[data-reset]')?.addEventListener('click', reset);
  pager.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b && !b.disabled) update({ page: +b.dataset.p }, { push: true, keepPage: true, focus: true }); });
  window.addEventListener('popstate', () => { Object.assign(st, DEFAULTS); readUrl(); render(); });

  // Column headers sort too: the label becomes a button (the "?" tooltip button stays separate).
  const COL_SORT = { rank: 'rank', name: 'name', score: 'rank', range: 'width', perf: 'perf', box: 'box', success: 'success', cf: 'cf', reach: 'reach' };
  document.querySelectorAll('#ki-table thead th').forEach(th => {
    const lab = th.querySelector('.ki-th'), txt = lab.firstChild, k = COL_SORT[th.dataset.k]; if (!k) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ki-sb'; b.textContent = txt.textContent; b.setAttribute('aria-label', `Sort by ${txt.textContent}`); txt.replaceWith(b);
    b.addEventListener('click', () => update(st.sort === k ? { dir: st.dir === 'asc' ? 'desc' : 'asc' } : { sort: k, dir: defDir(k) }));
  });
  // Whole row opens the profile (the name link stays the keyboard target); text selection is left alone.
  tbody.addEventListener('click', e => { if (e.target.closest('a,button') || getSelection()?.toString()) return; const a = e.target.closest('tr')?.querySelector('a[href]'); if (a) { if (e.ctrlKey || e.metaKey) window.open(a.href, '_blank', 'noopener'); else location.href = a.href; } });
  // Tooltips: Escape dismisses the one in focus or under the pointer.
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.ki-tip').forEach(t => t.classList.add('ki-off')); });
  document.addEventListener('pointerover', e => { const t = e.target.closest?.('.ki-tip'); if (t) t.classList.remove('ki-off'); });
  document.addEventListener('focusin', e => { const t = e.target.closest?.('.ki-tip'); if (t) t.classList.remove('ki-off'); });

  chips.forEach(b => b.addEventListener('click', () => update({ era: st.era === b.dataset.era ? '' : b.dataset.era }, { push: true })));
  if ($('ki-eras')) $('ki-eras').hidden = false;
  tools.hidden = false; cards.hidden = false;
  document.documentElement.classList.add('ki-on');
  readUrl(); render();
})();
