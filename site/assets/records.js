// Records page (/records): list switch, search, year filter, sorting, row details, decade picker, "Show all" and bar tooltips.
// The industry comes from the shared selector (#gind); everything else is kept in the address so a view can be shared.
(() => {
  const root = document.querySelector('.rc'); if (!root) return;
  const $ = (s, el = root) => el.querySelector(s), $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const gind = document.getElementById('gind'), ind = () => gind?.value || window.SACIind?.get() || 'all';
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, '');
  const FIRST = 10, q = $('#rc-q'), y = $('#rc-y'), sortSel = $('#rc-s'), sorts = [...sortSel.options].map(o => o.value);
  const panels = Object.fromEntries($$('.rc-panel').map(p => [p.dataset.list, { el: p, body: $('tbody', p), rows: $$('.rc-r', p).map(tr => ({ tr, d: tr.nextElementSibling, ...tr.dataset, key: norm(tr.dataset.title) })) }]));
  $$('.ar-t').forEach(t => { t.dataset.ready = ''; }); // actors.css cuts an unready table at 25 rows
  const S = { list: 'ww', all: false, dec: null };

  // ---- address ----
  const P = new URLSearchParams(location.search), pick = (el, v) => { if (v && [...el.options].some(o => o.value === v)) el.value = v; };
  if (panels[P.get('list')]) S.list = P.get('list');
  q.value = P.get('q') ?? ''; pick(y, P.get('y')); pick(sortSel, P.get('sort'));
  let timer; const write = () => { clearTimeout(timer); timer = 0; const u = new URL(location.href);
    for (const [k, v, def] of [['list', S.list, 'ww'], ['q', q.value.trim(), ''], ['y', y.value, ''], ['sort', sortSel.value, 'rank'], ['dec', S.dec ?? '', $('.rc-decs button')?.dataset.dec ?? '']]) if (v && v !== def) u.searchParams.set(k, v); else u.searchParams.delete(k);
    if (u.href !== location.href) history.replaceState(null, '', u); };
  const save = () => { clearTimeout(timer); timer = setTimeout(write, 250); };
  addEventListener('pagehide', () => { if (timer) write(); });

  // ---- ranking ----
  const cmp = { rank: (a, b) => a.rank - b.rank, gross: (a, b) => b.gross - a.gross, year: (a, b) => (b.year || 0) - (a.year || 0), title: (a, b) => a.title.localeCompare(b.title, 'en', { numeric: true }) };
  const sorter = v => { const [k, dir] = v.split('-'), f = cmp[k]; return (a, b) => (dir ? f(b, a) : f(a, b)) || a.rank - b.rank; };
  const chips = $('#rc-chips'), none = $('#rc-none'), more = $('#rc-all');
  const chip = (text, clear, name) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${text} ×`; b.setAttribute('aria-label', `Remove filter: ${name ?? text}`); b.onclick = () => { clear(); draw(); save(); }; return b; };
  const indName = () => gind?.querySelector(`button[data-v="${ind()}"]`)?.textContent ?? '';
  const clearInd = () => gind?.querySelector('button[data-v="all"]')?.click();
  const open = (r, on) => { r.d.hidden = !on; $('.ar-exp', r.tr).setAttribute('aria-expanded', String(on)); };
  function draw() {
    const p = panels[S.list], i = ind(), key = norm(q.value), yv = y.value, filtered = !!(key || yv || i !== 'all');
    for (const [k, x] of Object.entries(panels)) x.el.hidden = k !== S.list;
    $$('.rc-tools [data-list]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.list === S.list)));
    const inYear = r => !yv || (yv.endsWith('s') ? r.year && Math.floor(r.year / 10) * 10 === parseInt(yv, 10) : r.year === yv);
    const match = p.rows.filter(r => (i === 'all' || r.ind.split(' ').includes(i)) && (!key || r.key.includes(key)) && inYear(r)).sort(sorter(sortSel.value));
    const shown = new Set(filtered || S.all ? match : match.slice(0, FIRST));
    for (const r of p.rows) { r.tr.hidden = !shown.has(r); if (r.tr.hidden) open(r, false); }
    p.body.append(...match.flatMap(r => [r.tr, r.d]));
    const [k, dir] = sortSel.value.split('-');
    $$('th[data-s]', p.el).forEach(th => { if (th.dataset.s !== k) th.removeAttribute('aria-sort'); else th.setAttribute('aria-sort', (['gross', 'year'].includes(k) !== !!dir) ? 'descending' : 'ascending'); });
    $('#rc-n').textContent = `${shown.size === p.rows.length ? `All ${shown.size} films` : filtered ? `${shown.size} of ${p.rows.length} films` : `Top ${shown.size} of ${p.rows.length} films`} · ${S.list === 'ww' ? 'worldwide gross' : 'gross in India'}`;
    if (!filtered && sortSel.value !== 'rank' && !S.all) $('#rc-n').textContent = `${shown.size} of ${p.rows.length} films · ${S.list === 'ww' ? 'worldwide gross' : 'gross in India'}`;
    const c = []; if (i !== 'all') c.push(chip(indName(), clearInd)); if (yv) c.push(chip(yv, () => { y.value = ''; }, `released ${yv}`)); if (q.value.trim()) c.push(chip(`“${q.value.trim()}”`, () => { q.value = ''; }, 'search'));
    if (c.length > 1) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ar-clr'; b.textContent = 'Clear all'; b.onclick = reset; c.push(b); }
    chips.replaceChildren(...c);
    none.hidden = match.length > 0; p.el.hidden = !match.length;
    if (!match.length) $('p', none).textContent = `No ${i !== 'all' ? `${indName()} ` : ''}film${key ? ` matching “${q.value.trim()}”` : ''}${yv ? ` from ${yv.endsWith('s') ? `the ${yv}` : yv}` : ''} is in the ${S.list === 'ww' ? 'worldwide' : 'India'} top ${p.rows.length}.`;
    more.hidden = filtered || p.rows.length <= FIRST; more.textContent = S.all ? `Show the first ${FIRST}` : `Show all ${p.rows.length}`; more.setAttribute('aria-expanded', String(S.all));
  }
  function reset() { q.value = ''; y.value = ''; if (ind() !== 'all') clearInd(); draw(); save(); q.focus({ preventScroll: true }); }
  $('[data-reset]').onclick = reset;
  q.addEventListener('input', () => { draw(); save(); });
  for (const el of [y, sortSel]) el.addEventListener('change', () => { draw(); save(); });
  $$('.rc-tools [data-list]').forEach(b => b.onclick = () => { S.list = b.dataset.list; draw(); save(); });
  more.onclick = () => { S.all = !S.all; draw(); if (!S.all) $('#rankings').scrollIntoView(); };
  $$('th[data-s] button').forEach(b => b.onclick = () => {
    const k = b.parentElement.dataset.s, back = ['rank', 'title'].includes(k) ? `${k}-desc` : `${k}-asc`;
    sortSel.value = sortSel.value === k && sorts.includes(back) ? back : k; draw(); save(); });
  $$('.ar-exp').forEach(b => b.onclick = () => { const r = Object.values(panels).flatMap(p => p.rows).find(x => x.tr.contains(b)); open(r, r.d.hidden); });

  // ---- decades ----
  const decs = $$('.rc-decs button'), dps = $$('.rc-dp');
  function decade(v) {
    const i = ind(), ok = decs.filter(b => i === 'all' || b.dataset.ind.split(' ').includes(i)), on = ok.find(b => b.dataset.dec === v) ?? ok[0]; if (!on) return;
    decs.forEach(b => b.setAttribute('aria-pressed', String(b === on))); dps.forEach(d => { d.hidden = d.dataset.dec !== on.dataset.dec; }); return on.dataset.dec;
  }
  decs.forEach(b => b.onclick = () => { S.dec = b.dataset.dec; decade(S.dec); save(); });

  // ---- long lists: an industry pick shows every match, however far down it is ----
  const cuts = $$('[data-cut]').map(el => ({ el, b: $(`[data-more="${el.id}"]`), open: false, n: el.children.length }));
  const drawCuts = () => cuts.forEach(c => { const f = ind() !== 'all'; c.el.classList.toggle('open', c.open || f); c.b.hidden = f; c.b.setAttribute('aria-expanded', String(c.open)); c.b.textContent = c.open ? `Show the first ${c.el.dataset.cut}` : `Show all ${c.n}`; });
  cuts.forEach(c => c.b.onclick = () => { c.open = !c.open; drawCuts(); if (!c.open) c.el.closest('section').scrollIntoView(); });

  const byInd = () => { decade(S.dec); drawCuts(); $$('.rc-byind [data-i]').forEach(li => li.classList.toggle('on', li.dataset.i === ind())); draw(); };
  gind?.addEventListener('change', byInd);

  // ---- a link to one list opens it ----
  const fromHash = () => { const l = { '#ww': 'ww', '#domestic': 'dom' }[location.hash]; if (l && l !== S.list) { S.list = l; draw(); save(); } if (l) $('#rankings').scrollIntoView(); };
  addEventListener('hashchange', fromHash);

  // ---- tooltip: the exact figure and how it compares ----
  const tip = $('#rc-tip'), hide = () => { tip.hidden = true; };
  const place = (x, top) => { const w = tip.offsetWidth, hgt = tip.offsetHeight; tip.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - w - 8))}px`; tip.style.top = `${top + hgt + 24 > innerHeight ? top - hgt - 12 : top + 18}px`; };
  root.addEventListener('pointermove', e => {
    const li = e.pointerType === 'mouse' && e.target.closest('[data-tip]'); if (!li) return hide();
    if (tip.dataset.for !== li.dataset.tip || tip.hidden) { const [t, v, s] = li.dataset.tip.split('|'); tip.dataset.for = li.dataset.tip; tip.replaceChildren(...[['b', v], ['span', t], ['small', s]].map(([n, x]) => Object.assign(document.createElement(n), { textContent: x }))); tip.hidden = false; }
    place(e.clientX, e.clientY);
  });
  root.addEventListener('pointerleave', hide); addEventListener('scroll', hide, { passive: true });

  S.dec = P.get('dec'); byInd(); root.dataset.ready = ''; if (location.hash) fromHash();
})();
