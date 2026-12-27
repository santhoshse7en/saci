// Site search (loads /data/search.json on first focus), mobile menu, sortable/filterable tables, tabs,
// chart tooltips and filters, and Pick a star. No dependencies.
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  // Footer link groups: open on wider screens, collapsed into tap-to-open groups on phones.
  { const mq = matchMedia('(max-width:640px)'), sync = () => $$('.fgrp').forEach(d => { d.open = !mq.matches; }); sync(); mq.addEventListener('change', sync); }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---------- mobile menu ----------
  const top = $('.top'), menuBtns = $$('.top .navt'), srt = $('.srt'), hs = $('#hsrch');
  const setSearch = open => { if (!hs || hs.hidden === !open) return; if (open) hs.style.setProperty('--sw', `${srt.offsetWidth}px`); hs.hidden = !open; srt.setAttribute('aria-expanded', String(open)); if (open) { setMenu(false); requestAnimationFrame(() => $('input', hs).focus()); } };
  const setMenu = open => { top?.classList.toggle('open', open); menuBtns.forEach(b => { b.setAttribute('aria-expanded', String(open)); b.setAttribute('aria-label', open ? 'Close menu' : 'Menu'); }); };
  $('.navt')?.addEventListener('click', () => { setSearch(false); setMenu(!top.classList.contains('open')); });
  srt?.addEventListener('click', () => setSearch(hs.hidden));
  // One search at a time: while the page's own search is on screen (home, 404, Releases), the header one steps aside; it comes
  // back once that has scrolled away (html.hsoff; the same list is in full.css). Other scoped searches do not count.
  const BIG = '.hs:not([data-kinds],[data-plain]),.rl-find,.rl-more .hs', seen = new Set();
  const bigIO = srt && new IntersectionObserver(es => {
    es.forEach(e => seen[e.isIntersecting ? 'add' : 'delete'](e.target));
    document.documentElement.classList.toggle('hsoff', !seen.size); if (seen.size) setSearch(false);
  }, { rootMargin: `-${top.offsetHeight}px 0px 0px` });
  const watchBig = root => { if (bigIO) $$(BIG, root).forEach(b => bigIO.observe(b)); }; // also for industry blocks loaded later
  watchBig(document);
  // Escape on an empty box closes it (capture: the box keeps its own Escape to itself). On wide screens the box takes the
  // button's place (full.css), so leaving it empty or clicking elsewhere puts the button back.
  const wide = matchMedia('(min-width:1001px)');
  hs?.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('input', hs).value) { e.stopPropagation(); setSearch(false); srt.focus(); } }, true);
  hs?.addEventListener('focusout', e => { if (wide.matches && document.hasFocus() && !hs.contains(e.relatedTarget) && !$('input', hs).value) setSearch(false); });
  document.addEventListener('click', e => { if (wide.matches && hs && !hs.hidden && !e.target.closest('.hsrch, .srt')) setSearch(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && top?.classList.contains('open')) { setMenu(false); $('.navt')?.focus(); }
    // "/" focuses the page's own search box, or the header one once that has scrolled away, unless typing in a field.
    if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')) {
      const own = [...seen][0] ?? ($(BIG) ? null : $('.hs')); e.preventDefault(); if (own) $('input:not([type=hidden])', own).focus(); else setSearch(true);
    }
  });
  $$('#menu a').forEach(a => a.addEventListener('click', () => setMenu(false)));

  // ---------- header over a page opening (html.full) ----------
  // It scrolls away with the picture; past it, only the industry bar stays and the header slides back in on the way up.
  // Over the opening it stays see-through (.hpic); below it, it is solid.
  // It never hides while it is in use (menu or search open, or keyboard focus inside). Styles: full.css.
  const root = document.documentElement;
  if (top && root.classList.contains('full')) {
    let last = scrollY, turn = scrollY, hold = false, holdT = 0;
    const back = on => root.classList.toggle('hback', on), fixed = () => root.classList.contains('hfix');
    const busy = () => top.classList.contains('open') || (hs && !hs.hidden) || !!top.querySelector(':focus-visible');
    const opening = $('.fhero, .fopen');
    const track = () => { const y = Math.max(0, Math.min(scrollY, root.scrollHeight - innerHeight)); // ignore the bounce past either end
      if (y === 0) { root.classList.remove('hfix', 'hlive', 'hback', 'hpic'); last = turn = 0; return; }
      root.classList.toggle('hpic', !!opening && opening.getBoundingClientRect().bottom > top.offsetHeight);
      if (!fixed() && y > top.offsetHeight) { root.classList.add('hfix'); if (busy()) back(true); void top.offsetWidth; root.classList.add('hlive'); }
      if ((y > last) !== (last > turn)) turn = last; // direction changed
      last = y;
      if (fixed()) { if (y > turn + 6 && !busy()) back(false); else if (y < turn - 6 && !hold) back(true); }
    };
    addEventListener('scroll', track, { passive: true }); track();
    top.addEventListener('focusin', () => { if (fixed()) back(true); });
    // A link that scrolls up to a section is not a request for the menu.
    document.addEventListener('click', e => { if (!e.target.closest('a[href^="#"]')) return; hold = true; clearTimeout(holdT); holdT = setTimeout(() => { hold = false; turn = last; }, 1000); });
  }

  // ---------- search ----------
  const KIND = { p: 'People', f: 'Films', c: 'Studios', y: 'Years', x: 'Full catalogue' }, ORDER = ['p', 'f', 'c', 'y'];
  const norm = s => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9஀-௿]+/g, ' ').trim();
  // Spelling variants of transliterated names differ mostly in doubled letters (Baahubali, Bahubali): fold them to one. Digits stay.
  const fold = s => s.replace(/([a-z])\1+/g, '$1');
  // Folded and without spaces, so "shahrukh" finds "Shah Rukh Khan": five letters or more, starting where a word starts.
  const joined = (text, words) => { const j = fold(words.join('')); return j.length > 4 && fold(text.replace(/ /g, '')).includes(j) && text.split(' ').some((w, i, a) => fold(a.slice(i).join('')).startsWith(j)); };
  // The initials of a name of three words or more ("srk", "ddlj").
  const initials = (text, words) => words.length === 1 && words[0].length > 2 && text.split(' ').map(w => w[0]).join('') === words[0];
  // 2 = every word as typed, 1 = every word once folded (a word folded below 3 letters must match as typed) or joined, 0.5 = initials, 0 = no match.
  const matchLevel = (text, folded, words) => words.every(w => text.includes(w)) ? 2 : words.every(w => { const v = fold(w); return v.length < 3 ? text.includes(w) : folded.includes(v); }) || joined(text, words) ? 1 : initials(text, words) ? 0.5 : 0;
  window.SACImatch = (name, q) => { const t = norm(name), words = norm(q).split(' ').filter(Boolean); return words.length ? matchLevel(t, fold(t), words) : 2; }; // also the Compare picker
  let idx = null;
  const load = () => idx || (idx = fetch('/data/search.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { idx = null; throw e; }).then(rows => rows.map(r => ({ k: r[0], n: r[1], y: r[2], u: r[3], l: r[5] ?? (r[0] === 'f' ? 'Film' : ''), t: norm(`${r[1]} ${r[4] ?? ''}`), nt: norm(r[1]) })).map(r => ({ ...r, ft: fold(r.t) }))));
  const mark = (name, words) => { // highlight matched words in the display name, safely
    let html = esc(name); for (const w of words.filter(w => w.length > 1)) html = html.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'), '<mark>$1</mark>'); return html;
  };
  let sN = 0; // search boxes across the page and any industry block loaded later (unique list ids)
  const initSearch = root => $$('.search:not([data-plain])', root).forEach(box => { const bi = sN++;
    const q = $('input', box), out = $('ul', box);
    if (!q || !out) return;
    out.id ||= `sr${bi}`; out.setAttribute('role', 'listbox'); out.setAttribute('aria-label', 'Search results');
    q.setAttribute('role', 'combobox'); q.setAttribute('aria-autocomplete', 'list'); q.setAttribute('aria-controls', out.id); q.setAttribute('aria-expanded', 'false');
    const kinds = box.dataset.kinds?.split(' '); // optional: limit a box to some result kinds (e.g. "f y": films and years)
    let items = [], sel = -1, words = [];
    const render = (empty = false, note = '') => {
      const lis = []; let last = null;
      items.forEach((r, i) => {
        if (r.k !== last) { const h = document.createElement('li'); h.className = 'gh'; h.setAttribute('role', 'presentation'); h.textContent = KIND[r.k]; lis.push(h); last = r.k; }
        const li = document.createElement('li'); li.setAttribute('role', 'presentation');
        const a = document.createElement('a'); a.href = r.u; a.id = `${out.id}-${i}`; a.setAttribute('role', 'option'); a.setAttribute('aria-selected', String(i === sel)); a.tabIndex = -1; if (i === sel) a.className = 'on';
        a.innerHTML = `<span>${mark(r.n, words)}</span><span class="k">${esc([r.l, r.k !== 'y' && r.y ? r.y : ''].filter(Boolean).join(' · '))}</span>`;
        li.append(a); lis.push(li);
      });
      if (empty || note) { const li = document.createElement('li'); li.className = 'none'; li.textContent = note || `No matches for “${q.value.trim()}”. Try a shorter name or a year.`; lis.push(li); }
      out.replaceChildren(...lis); out.hidden = !lis.length;
      q.setAttribute('aria-expanded', String(!!lis.length));
      if (sel >= 0) { q.setAttribute('aria-activedescendant', `${out.id}-${sel}`); $(`#${out.id}-${sel}`)?.scrollIntoView({ block: 'nearest' }); } else q.removeAttribute('aria-activedescendant');
    };
    q.addEventListener('focus', load, { once: true });
    q.addEventListener('input', async () => {
      const t = norm(q.value); sel = -1; words = t.split(' ');
      if (t.length < 2) { items = []; return render(); }
      if (!idx) render(false, 'Loading search…');
      let rows; try { rows = await load(); } catch { items = []; return render(false, 'Search is unavailable right now. Please try again.'); }
      if (norm(q.value) !== t) return; // a newer keystroke owns the list
      const lv = new Map(), hit = rows.filter(r => { if (kinds && !kinds.includes(r.k)) return false; const m = matchLevel(r.t, r.ft, words); if (m) lv.set(r, m); return m > 0; });
      const score = r => (r.nt === t ? 0 : r.nt.startsWith(t) ? 1 : r.nt.split(' ').some(w => w.startsWith(words[0])) ? 2 : 3) - (r.l.includes('#') ? 0.5 : 0);
      hit.sort((a, b) => lv.get(b) - lv.get(a) || score(a) - score(b) || a.nt.length - b.nt.length || String(b.y).localeCompare(String(a.y)));
      // Up to 5 per group, 14 in all, groups in a fixed order.
      const per = new Map(); for (const r of hit) { const g = per.get(r.k) ?? []; if (g.length < 5) g.push(r); per.set(r.k, g); }
      items = ORDER.flatMap(k => per.get(k) ?? []).slice(0, 14);
      const none = !items.length; // the catalogue row below always offers every Indian film and person on TMDB
      if (!kinds || kinds.includes('f')) items.push({ k: 'x', n: `Search all Indian cinema for “${q.value.trim()}”`, u: `/cinema/browse?ind=all${kinds ? '&kind=films' : ''}&q=${encodeURIComponent(q.value.trim())}`, l: 'Films, people, studios', y: '' });
      render(none);
    });
    q.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!items.length) return; e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; render(); }
      else if (e.key === 'Enter' && items.length) { e.preventDefault(); location.href = items[Math.max(sel, 0)].u; }
      else if (e.key === 'Escape') { e.stopPropagation(); if (items.length || !out.hidden) { items = []; render(); } else q.blur(); }
    });
    document.addEventListener('click', e => { if (!box.contains(e.target)) { items = []; render(); } });
  });
  initSearch(document);

  // ---------- tables: keyboard-accessible sorting, text filter and column facets ----------
  const cellVal = (tr, col) => { const s = tr.children[col]?.textContent.trim() ?? ''; const n = parseFloat(s.replace(/[₹,#]/g, '')); return Number.isNaN(n) ? s.toLowerCase() : n; };
  let tN = 0; // table counter across the page and any industry block loaded later (unique filter ids)
  const initTables = root => $$('table.sortable', root).forEach(table => { const ti = tN++;
    const ths = $$('thead th', table), body = table.tBodies[0]; let rows = [...body.rows];
    // data-rest: rows past the first screenful, fetched once when a sort, a filter or "Show all" needs them (data-n: the full count).
    let rest = table.dataset.rest || null, onRows = () => {}, onFail = () => {}, wait = null; const total = Number(table.dataset.n) || rows.length;
    const full = () => !rest ? Promise.resolve() : wait ??= fetch(rest).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(d => { body.insertAdjacentHTML('beforeend', d.html); rest = null; rows = [...body.rows]; onRows(); }).catch(e => { wait = null; onFail(); throw e; });
    ths.forEach((th, col) => {
      const b = document.createElement('button'); b.type = 'button'; b.append(...th.childNodes); th.append(b);
      b.addEventListener('click', async () => {
        if (rest) try { await full(); } catch { return; }
        // data-desc (table): a number column opens highest first, unless the column says data-asc.
        const was = th.getAttribute('aria-sort'), asc = was ? was !== 'ascending' : !(table.hasAttribute('data-desc') && th.classList.contains('num') && !th.hasAttribute('data-asc'));
        ths.forEach(h => h.removeAttribute('aria-sort')); th.setAttribute('aria-sort', asc ? 'ascending' : 'descending');
        const sorted = [...body.rows].sort((a, c) => { const x = cellVal(a, col), y = cellVal(c, col), xn = typeof x === 'number', yn = typeof y === 'number';
          if (xn !== yn) return xn ? -1 : 1; return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1); });
        body.append(...sorted); table.dispatchEvent(new Event('sorted'));
      });
    });
    if (rows.length < 12) return;
    const bar = document.createElement('div'); bar.className = 'tbar';
    const id = `tf${ti}`;
    bar.innerHTML = `<label class="sr" for="${id}">Filter rows</label><input id="${id}" type="search" placeholder="Filter ${total.toLocaleString('en-IN')} rows…" autocomplete="off">`;
    const fv = (r, col) => { const c = r.children[col]; return (c?.dataset.f ?? c?.textContent ?? '').trim(); };
    const facets = ths.map((th, col) => [th, col]).filter(([th]) => th.hasAttribute('data-facet')).map(([th, col]) => {
      const vals = [...new Set(rows.map(r => fv(r, col)).filter(Boolean))];
      if (vals.length < 2 || vals.length > 150) return null;
      vals.sort((a, b) => (parseFloat(b) - parseFloat(a)) || a.localeCompare(b));
      const s = document.createElement('select'); s.setAttribute('aria-label', `Filter by ${th.textContent.trim().toLowerCase()}`);
      s.innerHTML = `<option value="">Any ${esc(th.textContent.trim().toLowerCase())}</option>${vals.map(v => `<option>${esc(v)}</option>`).join('')}`;
      bar.append(s); return [s, col];
    }).filter(Boolean);
    // data-facet-min: a numeric "at least" filter (Any, ≥ 5, ≥ 10, …) on that column.
    ths.forEach((th, col) => { if (!th.hasAttribute('data-facet-min')) return;
      const max = Math.max(...rows.map(r => parseFloat(r.children[col]?.textContent) || 0)), steps = [5, 10, 15, 20, 30, 50].filter(v => v < max);
      if (!steps.length) return; const s = document.createElement('select'), lab = th.textContent.trim().toLowerCase(); s.setAttribute('aria-label', `Minimum ${lab}`);
      s.innerHTML = `<option value="">Any ${esc(lab)}</option>${steps.map(v => `<option value="${v}">${v}+ ${esc(lab)}</option>`).join('')}`;
      s.dataset.min = '1'; bar.append(s); facets.push([s, col]); });
    const cnt = document.createElement('span'); cnt.className = 'cnt muted'; cnt.setAttribute('role', 'status'); bar.append(cnt);
    let text = null; const textOf = r => { text ??= new Map(rows.map(x => [x, x.textContent.toLowerCase()])); return text.get(r); };
    onRows = () => { text = null; }; onFail = () => { cnt.textContent = 'The full list could not be loaded. Please try again.'; };
    // data-top="N": a long ranking opens on its first N rows (in the current sort order); a filter, a facet or "Show all" lists every match.
    const top = Number(table.dataset.top) || 0, more = top && total > top ? document.createElement('button') : null; let all = false;
    if (more) { more.type = 'button'; more.className = 'btn btn-soft tmore'; more.textContent = `Show all ${total.toLocaleString('en-IN')}`; if (!table.id) table.id = `tbl${ti}`; more.setAttribute('aria-controls', table.id); more.setAttribute('aria-expanded', 'false');
      more.addEventListener('click', async () => { if (rest) try { await full(); } catch { return; } all = true; more.setAttribute('aria-expanded', 'true'); apply(); }); table.closest('.tw')?.after(more); table.addEventListener('sorted', () => apply()); }
    const apply = () => {
      const t = $('input', bar).value.trim().toLowerCase(), cut = more && !all && !t && facets.every(([s]) => !s.value); if (rest && !cut) { full().then(apply, () => {}); return; } let shown = 0, vis = 0;
      for (const r of [...body.rows]) { const ok = (!t || textOf(r).includes(t)) && facets.every(([s, col]) => !s.value || (s.dataset.min ? (parseFloat(fv(r, col)) || 0) >= Number(s.value) : fv(r, col) === s.value)); if (ok) shown++; r.hidden = !ok || (cut && shown > top); if (!r.hidden) vis++; }
      if (more) more.hidden = !cut;
      cnt.textContent = vis === total ? `${total.toLocaleString('en-IN')} rows` : `Showing ${vis.toLocaleString('en-IN')} of ${total.toLocaleString('en-IN')}`;
    };
    bar.addEventListener('input', apply); bar.addEventListener('change', apply);
    table.closest('.tw')?.before(bar); apply();
  });
  initTables(document);

  // ---------- tabs (WAI-ARIA pattern) ----------
  const initTabs = root => $$('[role=tablist]', root).forEach(list => {
    const tabs = $$('[role=tab]', list);
    const pick = t => tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => pick(t));
      t.addEventListener('keydown', e => {
        const d = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: tabs.length - 1 - i }[e.key];
        if (d === undefined) return; e.preventDefault();
        const nt = tabs[(i + d + tabs.length) % tabs.length]; pick(nt); nt.focus();
      });
    });
  });
  initTabs(document);
  // An industry block loaded on demand (ranking pages) gets the same table and tab behaviour.
  window.SACIinit = root => { initTables(root); initTabs(root); initDnav(root); initSearch(root); watchBig(root); };

  // One fixed tooltip for every chart: centred above the point, flipped below near the top, kept inside the window.
  let sharedTip;
  const chartTip = () => { if (!sharedTip) { sharedTip = document.createElement('div'); sharedTip.className = 'tip fx'; sharedTip.hidden = true; sharedTip.setAttribute('aria-hidden', 'true'); document.body.append(sharedTip); } return sharedTip; };
  const placeTip = (tip, x, y) => {
    tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight, top = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hdr')) || 64) + 8;
    const below = y - h - 14 < top; tip.classList.toggle('below', below);
    tip.style.left = `${Math.min(Math.max(x, w / 2 + 8), innerWidth - w / 2 - 8)}px`; tip.style.top = `${below ? y + 18 : y}px`;
  };
  addEventListener('scroll', () => { if (sharedTip) sharedTip.hidden = true; }, { passive: true });
  // ---------- charts: keep text and marks at a constant on-screen size however wide the viewBox is drawn ----------
  // --k = viewBox width ÷ rendered width; chart CSS multiplies font sizes (and caps mark scaling) by it.
  if ('ResizeObserver' in window) {
    const fit = el => { const svg = el.querySelector('svg[viewBox]'); if (!svg || !svg.clientWidth) return; el.style.setProperty('--k', (svg.viewBox.baseVal.width / svg.clientWidth).toFixed(3)); };
    const ro = new ResizeObserver(es => es.forEach(e => fit(e.target)));
    $$('.chart, .ss-plot').forEach(el => { ro.observe(el); fit(el); new MutationObserver(() => fit(el)).observe(el, { childList: true }); });
  }
  // ---------- charts: pinned y-axis ----------
  // When a chart scrolls sideways (phones), its y tick labels (end-anchored text) and rotated axis title move into one
  // group that is shifted by the scroll offset, over a backdrop strip, so the scale stays readable next to any year.
  const SVGNS = 'http://www.w3.org/2000/svg';
  const pinYAxis = ch => {
    const svg = ch.querySelector('svg[viewBox]'); if (!svg) return;
    const labels = [...svg.querySelectorAll('text[text-anchor=end]')].filter(t => !t.closest('.pts')), title = [...svg.querySelectorAll('text.ax')].find(t => /rotate/.test(t.getAttribute('transform') ?? ''));
    if (!labels.length) return;
    const vb = svg.viewBox.baseVal, gutter = Math.max(...labels.map(t => +t.getAttribute('x'))) + 4;
    const g = document.createElementNS(SVGNS, 'g'), bg = document.createElementNS(SVGNS, 'rect'); g.setAttribute('class', 'yax');
    const host = ch.closest('.pf-fig, .card, section'), fill = host && getComputedStyle(host).backgroundColor;
    Object.entries({ x: vb.x, y: vb.y, width: gutter - vb.x, height: Math.max(...labels.map(t => +t.getAttribute('y'))) + 6 - vb.y, class: 'yax-bg' }).forEach(([k, v]) => bg.setAttribute(k, v));
    if (fill && fill !== 'rgba(0, 0, 0, 0)' && fill !== 'transparent') bg.style.fill = fill;
    g.append(...labels, ...(title ? [title] : [])); svg.append(g);
    // Labels keep a constant on-screen size, so on a narrow screen they can be wider than the margin drawn for them:
    // shift the whole axis right by the overflow (the backdrop then covers what it overlaps).
    const sync = () => {
      if (!svg.clientWidth) return; // in a hidden panel: synced again on the resize event its switch sends
      const k = vb.width / svg.clientWidth; g.removeAttribute('transform'); bg.remove(); const over = Math.max(0, vb.x + 2 - g.getBBox().x);
      bg.setAttribute('x', vb.x - over); bg.setAttribute('width', gutter + 2 * over - vb.x + 4); g.prepend(bg);
      g.setAttribute('transform', `translate(${(ch.scrollLeft * k + over).toFixed(1)} 0)`); g.classList.toggle('on', ch.scrollLeft > 1 || over > 0);
    };
    ch.addEventListener('scroll', sync, { passive: true }); addEventListener('resize', sync); sync();
  };
  // ---------- "?" help marks: hover, focus or tap shows data-help in the page-level tooltip; Escape hides it ----------
  $$('[data-help]').forEach(b => {
    const show = () => { const tip = chartTip(), r = b.getBoundingClientRect(); tip.textContent = b.dataset.help; placeTip(tip, r.left + r.width / 2, r.top); }, hide = () => { chartTip().hidden = true; };
    b.addEventListener('pointerenter', show); b.addEventListener('focus', show); b.addEventListener('click', show);
    b.addEventListener('pointerleave', hide); b.addEventListener('blur', hide); b.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  });
  // ---------- charts: tooltips from each mark's <title>, era filter on the scatter ----------
  $$('.chart').forEach(ch => {
    // Charts scroll sideways on small screens, which would clip a tooltip drawn inside them: use the one fixed, page-level tooltip.
    const tip = chartTip();
    if ('end' in ch.dataset && ch.scrollWidth > ch.clientWidth) ch.scrollLeft = ch.scrollWidth;
    const show = (el, x, y) => { const t = el.dataset.tip; if (!t) return; tip.textContent = t; placeTip(tip, x, y); };
    const mark = e => e.target.closest?.('.pts a, .yb a');
    ch.addEventListener('pointerover', e => { const m = mark(e); if (m) show(m, e.clientX, e.clientY); });
    ch.addEventListener('pointermove', e => { const m = mark(e); if (m) show(m, e.clientX, e.clientY); else tip.hidden = true; });
    ch.addEventListener('pointerleave', () => { tip.hidden = true; });
    ch.addEventListener('focusin', e => { const m = mark(e); if (!m) return; const b = (m.querySelector('circle,rect') ?? m).getBoundingClientRect(); show(m, b.left + b.width / 2, b.top); });
    ch.addEventListener('focusout', () => { tip.hidden = true; });
    // Move each <title> into data-tip + aria-label so the native tooltip doesn't double up with ours.
    $$('title', ch).forEach(t => { const p = t.parentElement; p.dataset.tip = t.textContent; p.setAttribute('aria-label', t.textContent); t.remove(); });
    pinYAxis(ch);
  });
  // ---------- box-office performance: actor, decade, year and verdict filters ----------
  $$('.cfilters[data-chart]').forEach(cf => {
    const card = cf.closest('.card'), marks = $$('.pts a', card), sel = k => $(`[data-f=${k}]`, cf), st = $('[data-cs]', cf), empty = $('.cempty', card);
    const off = new Set();
    const apply = () => {
      const a = sel('a').value, d = sel('d').value, y = sel('y').value; let shown = 0;
      for (const m of marks) {
        const yr = +m.dataset.y, ok = !off.has(m.dataset.v) && (!a || m.dataset.a.split(' ').includes(a)) && (!d || (yr >= +d && yr < +d + 10)) && (!y || yr === +y);
        m.classList.toggle('off', !ok); if (ok) shown++;
      }
      // With a narrow selection every visible mark becomes reachable by keyboard; with hundreds, the table link is the way in.
      const focusable = shown <= 40 && shown < marks.length;
      for (const m of marks) m.setAttribute('tabindex', focusable && !m.classList.contains('off') ? '0' : '-1');
      card.classList.toggle('filtered', shown < marks.length);
      st.textContent = shown === marks.length ? `Showing all ${marks.length.toLocaleString('en-IN')} films` : `Showing ${shown.toLocaleString('en-IN')} of ${marks.length.toLocaleString('en-IN')} films${focusable && shown ? '. Press Tab to step through them.' : ''}`;
      if (empty) empty.hidden = shown > 0;
    };
    // A year inside a different decade clears the decade, and vice versa, so the two never contradict each other.
    sel('y').addEventListener('change', () => { const y = +sel('y').value, d = +sel('d').value; if (y && d && (y < d || y >= d + 10)) sel('d').value = ''; apply(); });
    sel('d').addEventListener('change', () => { const y = +sel('y').value, d = +sel('d').value; if (y && d && (y < d || y >= d + 10)) sel('y').value = ''; apply(); });
    sel('a').addEventListener('change', apply);
    $$('.vlegend button', cf).forEach(b => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); on ? off.delete(b.dataset.v) : off.add(b.dataset.v); apply(); }));
    $$('[data-cr]', card).forEach(b => b.addEventListener('click', () => { ['a', 'd', 'y'].forEach(k => { sel(k).value = ''; }); off.clear(); $$('.vlegend button', cf).forEach(x => x.setAttribute('aria-pressed', 'true')); apply(); sel('a').focus(); }));
    apply();
  });

  // ---------- releases: jump to a year ----------
  $$('[data-yj]').forEach(s => s.addEventListener('change', () => { if (s.value) location.href = `/year/${s.value}`; }));

  // ---------- pick a star: search, A–Z, career start, sort, show all ----------
  $$('[role=tabpanel]').forEach(p => {
    const grid = $('[data-pick]', p); if (!grid) return;
    const items = [...grid.children], q = $('[data-pq]', p), era = $('[data-pe]', p), sort = $('[data-ps]', p), cnt = $('[data-pc]', p), more = $('[data-pm]', p), none = $('[data-pz]', p), az = $$('.az button', p);
    const LIMIT = 24; let all = false, letter = '';
    const KEY = { r: li => +li.dataset.r, n: li => li.dataset.n, f: li => -li.dataset.f, y: li => +li.dataset.y };
    const apply = () => {
      const t = q.value.trim().toLowerCase(), e = era.value, filtering = !!(t || e || letter), k = KEY[sort.value] ?? KEY.r;
      const order = [...items].sort((x, y) => { const a = k(x), b = k(y); return a < b ? -1 : a > b ? 1 : +x.dataset.r - +y.dataset.r; });
      grid.append(...order);
      let shown = 0, match = 0;
      for (const li of order) { const ok = (!t || li.dataset.n.includes(t)) && (!e || li.dataset.e === e) && (!letter || li.dataset.l === letter); if (ok) match++; const vis = ok && (all || filtering || match <= LIMIT); li.hidden = !vis; if (vis) shown++; }
      cnt.textContent = `Showing ${shown} of ${items.length}`;
      none.hidden = match > 0;
      more.parentElement.hidden = all || filtering || items.length <= LIMIT;
    };
    q.addEventListener('input', apply); era.addEventListener('change', apply); sort.addEventListener('change', apply);
    az.forEach(b => b.addEventListener('click', () => { letter = b.dataset.l; az.forEach(x => x.setAttribute('aria-pressed', String(x === b))); apply(); }));
    $('[data-pr]', p)?.addEventListener('click', () => { q.value = ''; era.value = ''; letter = ''; az.forEach(x => x.setAttribute('aria-pressed', String(!x.dataset.l))); apply(); q.focus(); });
    more.addEventListener('click', () => { all = true; apply(); grid.children[LIMIT]?.querySelector('a')?.focus(); });
    apply();
  });

  // ---------- in-page nav (releases decades, profile sections): marks the section in view and keeps its link visible ----------
  const initDnav = root => 'IntersectionObserver' in window && $$('.dnav ol', root).forEach(dnav => {
    const links = new Map($$('a', dnav).map(a => [a.hash.slice(1), a])), seen = new Set(), first = dnav.hasAttribute('data-first');
    let now = null, held = null, reached = false; // held: the link just clicked keeps the mark while its section is in view
    const mark = id => {
      if (id === now) return; now = id;
      links.forEach((a, k) => k === id ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
      const a = links.get(id);
      dnav.scrollTo({ left: Math.max(0, a.offsetLeft - (dnav.clientWidth - a.offsetWidth) / 2), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    const io = new IntersectionObserver(es => {
      es.forEach(e => e.isIntersecting ? seen.add(e.target.id) : seen.delete(e.target.id));
      if (held) { if (seen.has(held)) { reached = true; return; } if (!reached) return; held = null; }
      // Short rows (data-first, the release decades): the first one showing below the sticky nav.
      if (first) { const k = [...links.keys()].find(k => seen.has(k)); if (k) mark(k); return; }
      // The lower section in the band is the one being read; of sections side by side, the first.
      const at = [...links.keys()].filter(k => seen.has(k)).map(k => [k, document.getElementById(k).getBoundingClientRect().top]), low = Math.max(...at.map(x => x[1]));
      const cur = at.find(x => low - x[1] < 4); if (cur) mark(cur[0]);
    }, { rootMargin: `-${first ? 235 : 140}px 0px -55% 0px` });
    links.forEach((a, id) => { const el = document.getElementById(id); if (el) io.observe(el); a.addEventListener('click', () => { held = id; reached = seen.has(id); mark(id); }); });
    ['wheel', 'touchmove'].forEach(t => addEventListener(t, () => { held = null; }, { passive: true }));
  });
  initDnav(document);
})();

// Global industry selector (#gind toggle-button row in the sticky filter bar under the header; hidden on Home) driving the shared filter (rendered by page() as .indf). One behaviour for
// every section: the choice lives in ?ind= (shareable) and localStorage (carried across pages); All India is the default. The page head
// (indHead in 12_site.mjs) applies the pick before the first paint through one style rule; apply() here updates that rule.
// Pages without data for an industry show an empty state; rows and groups tagged data-ind are narrowed. All India never
// invents a national ranking. On pages with no filter, a new pick opens that industry's page.
(() => {
  const store = { get() { try { return localStorage.getItem('saci-ind'); } catch { return null; } }, set(v) { try { localStorage.setItem('saci-ind', v); } catch {} } };
  // Footer "Industry Overview" follows the selected industry, also on pages without the selector (profiles, film pages).
  const hub = v => `/industries/${v === 'all' ? 'allindia' : v}`; // industry hubs: /industries/allindia, /industries/<slug>
  const syncLinks = v => document.querySelectorAll('[data-indlink]').forEach(a => { a.href = hub(v); });
  const gw = document.getElementById('gind');
  if (!gw) { const v = store.get(); if (v && /^[a-z-]+$/.test(v)) syncLinks(v); return; }
  // #gind is a row of toggle buttons (aria-pressed); this wrapper keeps a select-like .value and 'change' listeners.
  const btns = [...gw.querySelectorAll('button[data-v]')];
  let ready = false; // first paint jumps straight to the pick; later picks glide
  const gind = {
    get value() { return btns.find(b => b.getAttribute('aria-pressed') === 'true')?.dataset.v ?? 'all'; },
    set value(v) {
      btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
      const b = btns.find(x => x.dataset.v === v); // keep the pick visible when the row scrolls sideways (narrow screens)
      if (b && gw.scrollWidth > gw.clientWidth) gw.scrollTo({ left: b.offsetLeft - (gw.clientWidth - b.offsetWidth) / 2, behavior: ready ? 'smooth' : 'auto' });
    },
    addEventListener: (t, fn) => gw.addEventListener(t, fn),
  };
  const edges = () => { const max = gw.scrollWidth - gw.clientWidth; gw.classList.toggle('more-l', gw.scrollLeft > 4); gw.classList.toggle('more-r', gw.scrollLeft < max - 4); }; // fade the side that hides more industries
  gw.addEventListener('scroll', edges, { passive: true }); addEventListener('resize', edges); edges();
  gw.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b || b.dataset.v === gind.value) return; gind.value = b.dataset.v; gw.dispatchEvent(new Event('change')); });
  gw.addEventListener('keydown', e => { // arrow keys move along the row
    const i = btns.indexOf(document.activeElement); if (i < 0) return;
    const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: btns.length - 1 }[e.key]; if (j == null) return;
    e.preventDefault(); btns[(j + btns.length) % btns.length].focus();
  });
  const names = Object.fromEntries(btns.map(b => [b.dataset.v, b.textContent]));
  const bar = document.querySelector('.indf[data-has]');
  gind.addEventListener('change', () => syncLinks(gind.value));
  if (!bar) {
    const seg = location.pathname.match(/^\/industries\/([^/]+)/)?.[1], here = seg === 'allindia' ? 'all' : seg;
    if (here && names[here]) store.set(here);
    const cur = here && names[here] ? here : store.get(); if (cur && names[cur]) gind.value = cur; ready = true; syncLinks(gind.value);
    gind.addEventListener('change', () => { store.set(gind.value); location.href = hub(gind.value); });
    return;
  }
  const IND = window.SACIind, has = bar.dataset.has.split(' '), label = bar.dataset.label, scope = document.querySelector('.ind-scope:not(.ind-top)'), topScope = document.querySelector('.ind-top'), empty = document.querySelector('.ind-empty');
  const apply = (sel, push) => {
    if (!names[sel]) sel = bar.dataset.def;
    gind.value = sel; IND.css(sel); syncLinks(sel);
    const ok = sel === 'all' || has.includes(sel), note = bar.querySelector('.indf-note');
    scope.hidden = !ok; empty.hidden = ok; if (topScope) topScope.hidden = !ok; // .ind-top: a full-screen hero above the bar
    note.classList.toggle('sr', sel !== 'all'); // the selector already shows the pick; the line is for screen readers
    note.textContent = sel === 'all' && has.length === 1 ? `All India: only ${names[has[0]]} cinema has researched ${label} so far, so this shows ${names[has[0]]} cinema. Other industries will join as their verdicts and box office are researched.` : sel !== 'all' && ok ? `Showing ${names[sel]} cinema.` : '';
    if (!ok) {
      empty.querySelector('.ind-empty-h').textContent = `No ${label} for ${names[sel]} cinema yet`;
      empty.querySelector('.ind-empty-p').textContent = `SACI publishes ${label} only where sourced verdicts and box office allow a fair comparison. ${names[sel]} cinema currently has box-office list records and its TMDB catalogue: every film, actor, director and studio, without scores.`;
      empty.querySelector('.ind-empty-go').href = hub(sel);
      // Rankings need research; the TMDB catalogue does not. Offer it when the page names a list and the industry has one.
      const go = empty.querySelector('.ind-empty-cat'), kind = bar.dataset.cat, n = kind ? JSON.parse(bar.dataset.catN || '{}')[sel] : 0;
      go.hidden = !n; if (n) { go.href = `/cinema/browse?ind=${sel}&kind=${kind}`; go.textContent = `Browse ${n.toLocaleString('en-IN')} ${names[sel]} ${({ films: 'films', actors: 'actors', directors: 'directors', companies: 'studios' })[kind]} →`; }
    }
    if (ok) {
      const lazy = scope.querySelector(`.si-ind[data-ind="${sel}"][data-src]`);
      if (lazy && !lazy.dataset.loading) {
        lazy.dataset.loading = '1'; lazy.setAttribute('aria-busy', 'true'); lazy.innerHTML = '<p class="muted si-load" role="status">Loading this industry…</p>';
        IND.load(sel).then(d => {
          lazy.innerHTML = d.html; lazy.removeAttribute('data-src'); lazy.removeAttribute('aria-busy'); window.SACIinit?.(lazy);
        }).catch(() => { delete lazy.dataset.loading; lazy.removeAttribute('aria-busy'); lazy.innerHTML = `<p class="muted si-load" role="status">This industry could not be loaded. <a href="${location.pathname}?ind=${sel}">Reload the page</a> to try again.</p>`; });
      }
      scope.querySelectorAll('[data-ind-group]').forEach(g => { g.hidden = ![...g.querySelectorAll('[data-ind]')].some(el => sel === 'all' || el.dataset.ind.split(' ').includes(sel)); });
    }
    if (push) store.set(sel); // only an explicit pick is remembered, so a page's own default never overwrites it
    if (push) { const u = new URL(location.href); if (sel === 'all') u.searchParams.delete('ind'); else u.searchParams.set('ind', sel); history.replaceState(null, '', u); }
  };
  document.addEventListener('click', e => { const a = e.target.closest('[data-ind-pick]'); if (!a) return; e.preventDefault(); apply(a.dataset.indPick, true); });
  gind.addEventListener('change', () => apply(gind.value, true));
  // Pointing at an industry fetches its block, so the click finds it ready.
  const warm = e => { const v = e.target.closest?.('button[data-v]')?.dataset.v; if (v && scope.querySelector(`.si-ind[data-ind="${v}"][data-src]`)) IND.load(v).catch(() => {}); };
  gw.addEventListener('pointerover', warm); gw.addEventListener('focusin', warm);
  // A page the browser prepared ahead of the click may predate the latest pick.
  if (document.prerendering) document.addEventListener('prerenderingchange', () => { const v = IND.get(); if (v !== gind.value) apply(v, false); }, { once: true });
  const fromUrl = new URLSearchParams(location.search).get('ind'); if (fromUrl && names[fromUrl]) store.set(fromUrl);
  apply(IND.get(), false); ready = true; // ?ind=, then the visitor's last pick, then the page default
})();
// Film-hero trailer (site/assets/movie.js): nothing from YouTube but the thumbnail loads until the visitor clicks play;
// the click swaps in the youtube-nocookie player. A missing video (no thumbnail, or YouTube's 120px stand-in) hides the
// player and leaves the "Trailer on YouTube" link.
(() => {
  const gone = img => img.closest('.yt')?.classList.add('yt-x');
  document.addEventListener('error', e => { if (e.target.matches?.('.yt img')) gone(e.target); }, true);
  document.addEventListener('load', e => { if (!e.target.matches?.('.yt img') || e.target.dataset.hd) return; if (e.target.naturalWidth <= 120) return gone(e.target);
    if (e.target.clientWidth < 600) return; const hd = new Image(), t = e.target; // the player is wide here: use the large thumbnail where the video has one
    hd.onload = () => { if (hd.naturalWidth > 640) { t.dataset.hd = 1; t.src = hd.src; } }; hd.src = t.src.replace('hqdefault', 'maxresdefault'); }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('.yt-btn'); if (!b) return;
    const box = b.closest('.yt'), f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(box.dataset.yt)}?autoplay=1&rel=0&playsinline=1`;
    f.title = box.dataset.ytT || 'Trailer'; f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
    box.replaceChildren(f); f.focus();
  });
})();

// Sections ease in once as they are scrolled to: headings and blocks rise, table and list rows follow one another, bars draw out.
// Text stays readable throughout and nothing is hidden beforehand: what is on screen at load, or meets a browser without this, is simply there. Off with reduced motion.
(() => {
  if (!window.IntersectionObserver || !Element.prototype.animate || document.documentElement.matches('.cine:not(.soft)') || matchMedia('(prefers-reduced-motion: reduce)').matches) return; // profiles and films move in cinema.css
  const EASE = 'cubic-bezier(.22,1,.36,1)', ROWS = 12, waiting = new WeakSet(), known = new WeakSet();
  const rise = (el, delay, y) => el.animate([{ opacity: .3, translate: `0 ${y}px` }, { opacity: 1, translate: '0 0' }], { duration: 520, delay, easing: EASE, fill: 'backwards' });
  const grow = (el, delay) => el.querySelectorAll('.sbar i,.si-bar i,.st-mk i').forEach(i => i.animate([{ scale: '0 1', transformOrigin: '0 50%' }, { scale: '1 1', transformOrigin: '0 50%' }], { duration: 700, delay: delay + 80, easing: EASE, fill: 'backwards' }));
  const enter = (el, delay) => {
    if (/^(TBODY|OL|UL)$/.test(el.tagName)) return [...el.children].filter(r => r.offsetHeight).slice(0, ROWS).forEach((r, i) => { rise(r, delay + i * 28, 12); grow(r, delay + i * 28); });
    if (el.offsetHeight < innerHeight * 1.2) { rise(el, delay, 24); grow(el, delay); }
  };
  const io = new IntersectionObserver(list => { let n = 0;
    for (const e of list) { if (!e.isIntersecting) { waiting.add(e.target); continue; } io.unobserve(e.target); if (waiting.has(e.target)) enter(e.target, Math.min(n++, 5) * 70); } });
  const watch = root => { const all = [...root.querySelectorAll('main section:not(.hero2,.fopen)>:not(section,script,details,[hidden]),main section:not(.hero2,.fopen) table>tbody')];
    for (const el of all) if (!known.has(el) && !(el.tagName !== 'TBODY' && el.querySelector('table,section')) && !el.closest('.hero2,.fopen')) { known.add(el); io.observe(el); } };
  const app = window.SACIinit; window.SACIinit = root => { app?.(root); watch(document); }; watch(document);
})();
