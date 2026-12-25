// Profile filmography (people and production houses; one row per film; data-c lists every credit type on it): filmography explorer (credit tabs, search, filters, sort, pagination) and decade shortcuts from
// the career timeline. Rows are server-rendered (all visible without JS); this script only shows, orders and pages them.
(() => {
  const root = document.getElementById('filmography'); if (!root) return;
  const $ = (s, el = root) => el.querySelector(s), $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const tbody = $('.pf-t tbody'), bar = $('.pf-bar'), pg = $('.pf-pg'), cnt = $('.pf-cnt'), empty = $('.pf-empty'), tw = $('.pf-tw');
  // DEF.c: the page's own credit type (data-def), so an actor page opens on acting credits and a director page on directing.
  const PAGE = 20, DEF = { c: root.dataset.def || '', q: '', y: '', d: '', r: '', v: '', a: '', dr: '', pr: '', gr: '', i: '', gn: '', rl: '', o: '-y' };
  const st = { ...DEF, p: 1 };
  const num = v => (v === '' ? null : Number(v));
  const data = [...tbody.rows].map((tr, i) => ({ tr, i, c: tr.dataset.c.split(' '), y: tr.dataset.y, d: tr.dataset.d, r: tr.dataset.r, v: tr.dataset.v,
    a: tr.dataset.a.split(' ').filter(Boolean), dr: (tr.dataset.dr || '').split(' '), pr: (tr.dataset.pr || '').split(' '), ind: tr.dataset.i ?? '', gn: (tr.dataset.gn || '').split('|'), rl: tr.dataset.rl ?? '', g: num(tr.dataset.g), s: num(tr.dataset.s), yn: num(tr.dataset.y), t: tr.cells[1].textContent.trim().toLowerCase() }));
  const fmt = n => n.toLocaleString('en-IN');
  bar.hidden = false;

  const match = x => (!st.c || x.c.includes(st.c)) && (!st.q || x.t.includes(st.q)) && (!st.y || (st.y === 'u' ? x.y === '' : x.y === st.y))
    && (!st.d || x.d === st.d) && (!st.r || (st.r === 'lc' ? x.r === 'lead' || x.r === 'co_lead' : st.r === 'bl' ? ['lead', 'co_lead', 'supporting', 'villain'].includes(x.r) : x.r === st.r)) && (!st.v || x.v === st.v)
    && (!st.dr || x.dr.includes(st.dr)) && (!st.pr || x.pr.includes(st.pr)) && (!st.i || x.ind === st.i) && (!st.gn || x.gn.includes(st.gn)) && (!st.rl || x.rl === st.rl) && (!st.gr || (x.g != null && (Number(st.gr) < 0 ? x.g < -Number(st.gr) : x.g >= Number(st.gr))))
    && (!st.a || (st.a === '-' ? !x.a.includes('v') && !x.a.includes('g') : st.a === '-g' ? !x.a.includes('g') : x.a.includes(st.a)));
  // Missing values always sort last, whatever the direction; ties keep the server order (year, title, role).
  const key = { y: x => x.yn, g: x => x.g, s: x => x.s, t: x => x.t };
  const order = (a, b) => {
    const desc = st.o.startsWith('-'), k = key[st.o.replace('-', '')], va = k(a), vb = k(b);
    if (va === null || vb === null) return va === vb ? a.i - b.i : va === null ? 1 : -1;
    const c = typeof va === 'string' ? va.localeCompare(vb) : va - vb;
    return (desc ? -c : c) || a.i - b.i;
  };

  const ths = $$('.pf-t thead th[data-o]');
  ths.forEach(th => { const b = document.createElement('button'); b.type = 'button'; b.append(...th.childNodes); th.append(b);
    b.addEventListener('click', () => { const k = th.dataset.o, cur = st.o.replace('-', ''); st.o = cur === k ? (st.o.startsWith('-') ? k : `-${k}`) : (k === 'y' || k === 't' ? k : `-${k}`); st.p = 1; render(); }); });

  function pager(pages) {
    if (pages < 2) { pg.hidden = true; pg.replaceChildren(); return; }
    const win = new Set([1, pages, st.p - 1, st.p, st.p + 1].filter(n => n >= 1 && n <= pages)), list = [...win].sort((a, b) => a - b), parts = [];
    const btn = (label, p, extra = {}) => `<button type="button" data-p="${p}"${extra.cur ? ' aria-current="page"' : ''}${extra.dis ? ' disabled' : ''}${extra.aria ? ` aria-label="${extra.aria}"` : ''}>${label}</button>`;
    parts.push(btn('‹ Prev', st.p - 1, { dis: st.p === 1, aria: 'Previous page' }));
    list.forEach((n, i) => { if (i && n - list[i - 1] > 1) parts.push('<span class="muted" aria-hidden="true">…</span>'); parts.push(btn(n, n, { cur: n === st.p, aria: `Page ${n}` })); });
    parts.push(btn('Next ›', st.p + 1, { dis: st.p === pages, aria: 'Next page' }));
    pg.innerHTML = parts.join(''); pg.hidden = false;
  }

  // Actor profiles: the filters in force as chips, each removable, and the button that opens the rest of the filters.
  const chips = $('.pf-chips', bar), fold = $('.ap-fb', bar), rs = $('.ap-state .pf-reset', bar);
  const drawChips = () => {
    const on = Object.keys(DEF).filter(k => !['c', 'o'].includes(k) && st[k]);
    chips.replaceChildren(...on.map(k => { const el = $(`[data-f=${k}]`, bar), l = k === 'q' ? `“${st.q}”` : el?.selectedOptions[0]?.textContent ?? st[k], b = document.createElement('button');
      b.type = 'button'; b.className = 'ap-chip'; b.dataset.off = k; b.textContent = l; b.setAttribute('aria-label', `Remove filter: ${l}`); return b; }));
    rs.hidden = !on.length;
  };
  fold?.addEventListener('click', () => { const open = bar.classList.toggle('ap-open'); fold.setAttribute('aria-expanded', String(open)); });

  // What a "Show films" button asks for; on an actor page a filter without a control would change nothing and is left out. Director and studio pages also set a year or genre that no control shows.
  const goal = b => ({ ...DEF, c: b.dataset.c, ...(b.dataset.decade ? { d: b.dataset.decade } : {}), ...Object.fromEntries([...new URLSearchParams(b.dataset.set || '')].filter(([k]) => !chips || $(`[data-f=${k}]`, bar))) });

  function render() {
    const hit = data.filter(match).sort(order), pages = Math.max(1, Math.ceil(hit.length / PAGE));
    st.p = Math.min(Math.max(1, st.p), pages);
    const from = (st.p - 1) * PAGE, slice = hit.slice(from, from + PAGE);
    tbody.replaceChildren(...slice.map(x => x.tr));
    tw.hidden = !hit.length; empty.hidden = !!hit.length;
    const scope = data.filter(x => !st.c || x.c.includes(st.c)).length;
    cnt.textContent = hit.length ? `${hit.length > PAGE ? `${fmt(from + 1)}–${fmt(from + slice.length)} of ` : ''}${fmt(hit.length)}${hit.length < scope ? ` (of ${fmt(scope)})` : ''} film${hit.length === 1 ? '' : 's'}` : 'No matches';
    pager(pages);
    const ok = st.o.replace('-', '');
    ths.forEach(th => th.dataset.o === ok ? th.setAttribute('aria-sort', st.o.startsWith('-') ? 'descending' : 'ascending') : th.removeAttribute('aria-sort'));
    $$('[data-f]', bar).forEach(el => { if (el.dataset.f !== 'q') el.value = st[el.dataset.f]; el.toggleAttribute('data-on', st[el.dataset.f] !== DEF[el.dataset.f]); });
    $$('.pf-reset', bar).forEach(b => b.toggleAttribute('data-on', Object.keys(DEF).some(k => k !== 'c' && st[k] !== DEF[k])));
    const role = $('[data-f=r]', bar); if (role) role.disabled = !!st.c && st.c !== 'acting';
    if (chips) drawChips();
    $$('.pf-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === st.c)));
    document.querySelectorAll('.pf-go').forEach(b => b.setAttribute('aria-pressed', String(Object.entries(goal(b)).every(([k, v]) => k === 'o' || st[k] === v))));
  }

  const set = (patch, keepPage) => { Object.assign(st, patch); if (!keepPage) st.p = 1; render(); };
  let qt; bar.addEventListener('input', e => { const f = e.target.dataset.f; if (f !== 'q') return; clearTimeout(qt); qt = setTimeout(() => set({ q: e.target.value.trim().toLowerCase() }), 120); });
  bar.addEventListener('change', e => { const f = e.target.dataset.f; if (!f || f === 'q') return; set({ [f]: e.target.value }); });
  root.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.closest('.pf-tabs')) set({ c: t.dataset.c, r: t.dataset.c && t.dataset.c !== 'acting' ? '' : st.r });
    else if (t.dataset.off) { const k = t.dataset.off; set({ [k]: '' }); if (k === 'q') $('[data-f=q]', bar).value = ''; (chips.querySelector('button') ?? $('[data-f=q]', bar)).focus(); }
    else if (t.classList.contains('pf-reset')) { set({ ...DEF, ...(chips ? { c: st.c, o: st.o } : {}) }); $('[data-f=q]', bar).value = ''; }
    else if (t.dataset.p) { set({ p: Number(t.dataset.p) }, true); if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start' }); }
  });
  // Timeline shortcuts: filter the filmography to one decade of the timeline's credit type.
  document.querySelectorAll('.pf-go').forEach(b => { b.hidden = false; b.addEventListener('click', () => {
    set(goal(b)); $('[data-f=q]', bar).value = '';
    root.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    $('h2').setAttribute('tabindex', '-1'); $('h2').focus({ preventScroll: true });
  }); });
  render();
})();

// "All Indian films": the first rows show, the rest open with one button (rows are server-rendered; no JS shows them hidden).
document.querySelectorAll('#indian [data-more]').forEach(b => b.addEventListener('click', () => {
  b.closest('section').querySelectorAll('[data-more-row]').forEach(tr => { tr.hidden = false; });
  const note = b.closest('section').querySelector('[data-more-note]'); if (note) note.textContent = note.dataset.all;
  b.parentElement.remove();
}));
