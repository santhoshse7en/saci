// Site search (loads /data/search.json on first focus), mobile menu, sortable/filterable tables, tabs,
// chart tooltips and filters, the home head-to-head (shareable URL) and Pick a star. No dependencies.
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  // Footer link groups: open on wider screens, collapsed into tap-to-open groups on phones.
  { const mq = matchMedia('(max-width:640px)'), sync = () => $$('.fgrp').forEach(d => { d.open = !mq.matches; }); sync(); mq.addEventListener('change', sync); }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---------- mobile menu ----------
  const top = $('.top'), menuBtns = $$('.top .navt'), srt = $('.srt'), hs = $('#hsrch');
  const setSearch = open => { if (!hs) return; hs.hidden = !open; srt.setAttribute('aria-expanded', String(open)); if (open) { setMenu(false); requestAnimationFrame(() => $('input', hs).focus()); } };
  const setMenu = open => { top?.classList.toggle('open', open); menuBtns.forEach(b => b.setAttribute('aria-expanded', String(open))); };
  $('.navt')?.addEventListener('click', () => { setSearch(false); setMenu(!top.classList.contains('open')); });
  srt?.addEventListener('click', () => {
    // A page whose hero search is the full site search has one search bar: the header button goes to it.
    // Scoped hero searches (industry hubs: data-kinds / data-plain) keep the header panel.
    const hero = $('.hs:not([data-kinds]):not([data-plain]) input');
    if (hero) { setMenu(false); hero.scrollIntoView({ block: 'center', behavior: 'smooth' }); hero.focus({ preventScroll: true }); return; }
    setSearch(hs.hidden);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && top?.classList.contains('open')) { setMenu(false); $('.navt')?.focus(); }
    if (e.key === 'Escape' && hs && !hs.hidden && hs.contains(document.activeElement) && !$('input', hs).value) { setSearch(false); srt.focus(); }
    // "/" focuses the page's own search box (home), unless typing in a field.
    if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')) {
      const hero = $('.hs input'); e.preventDefault(); if (hero) hero.focus(); else setSearch(true);
    }
  });
  $$('#menu a').forEach(a => a.addEventListener('click', () => setMenu(false)));

  // ---------- header over a page opening (html.full) ----------
  // It scrolls away with the picture; past it, only the industry bar stays and the header slides back in on the way up.
  // It never hides while it is in use (menu or search open, or keyboard focus inside). Styles: full.css.
  const root = document.documentElement;
  if (top && root.classList.contains('full')) {
    let last = scrollY, turn = scrollY, hold = false, holdT = 0;
    const back = on => root.classList.toggle('hback', on), fixed = () => root.classList.contains('hfix');
    const busy = () => top.classList.contains('open') || (hs && !hs.hidden) || !!top.querySelector(':focus-visible');
    const track = () => { const y = Math.max(0, Math.min(scrollY, root.scrollHeight - innerHeight)); // ignore the bounce past either end
      if (y === 0) { root.classList.remove('hfix', 'hlive', 'hback'); last = turn = 0; return; }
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
  // 2 = every word as typed, 1 = every word once folded (a word folded below 3 letters must match as typed), 0 = no match.
  const matchLevel = (text, folded, words) => words.every(w => text.includes(w)) ? 2 : words.every(w => { const v = fold(w); return v.length < 3 ? text.includes(w) : folded.includes(v); }) ? 1 : 0;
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
  window.SACIinit = root => { initTables(root); initTabs(root); initDnav(root); initSearch(root); };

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

  // ---------- head to head ----------
  // Row (pooled All India SACI RANK board, every industry): {n name, r rank, s SACI RANK, cf confidence, h href, i image, id slug, ind home industry,
  //   ls industries, d since, f films, rt rated, hi hits, hr hit rate, c1 ₹100 Cr films, gr grossed, md median gross, bg biggest gross, bgt its title,
  //   directors also cy career years, ce latest film year, dn films directed, dr of them in the last 10 years, dt typical gap in months;
  //   studios the same (dn films produced) with sa share and sn count of ranked films made alone, im films per industry;
  //   k Tamil career measures or null: {s, lo, hi, c [six parts], bf best-scored film}}. Missing stays null and names no leader.
  // One block per SACI RANK category (section[data-cmp]: stars, directors, production); each has its own pickers and data.
  // ?cat= picks the category shown, ?vs= the pair within it. Categories never mix.
  const cmps = $$('[data-cmp]'), qs = new URLSearchParams(location.search), cat0 = cmps.some(x => x.dataset.cmp === qs.get('cat')) ? qs.get('cat') : cmps[0]?.dataset.cmp;
  const showCat = c => { cmps.forEach(x => { x.hidden = x.dataset.cmp !== c; }); $$('[data-cmp-tab]').forEach(t => t.dataset.cmpTab === c ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current')); };
  if (cmps.length > 1) {
    showCat(cat0);
    document.addEventListener('click', e => { const t = e.target.closest('[data-cmp-tab]'); if (!t) return; e.preventDefault(); showCat(t.dataset.cmpTab); const u = new URL(location.href); u.searchParams.set('cat', t.dataset.cmpTab); u.searchParams.delete('vs'); u.hash = ''; history.replaceState(null, '', u); });
  }
  cmps.forEach(sec => {
    const cd = $('[data-cmp-data]', sec), out = $('.cmp-out', sec), cat = sec.dataset.cmp, one = sec.dataset.one;
    if (!cd || !out) return;
    let D = null; try { D = JSON.parse(cd.textContent); } catch { out.innerHTML = `<p class="cerr">The comparison data could not be loaded. <a href="${sec.dataset.all}">See the full ranking instead</a>.</p>`; }
    const A = $('[data-ca]', sec), B = $('[data-cb]', sec);
    if (D?.length > 1) {
      const PARTS = [['Film performance', 'How good the films are on average'], ['Box office', 'Box-office power from tracked grosses'], ['Hit rate', 'How often the films hit'], ['Consistency & form', 'How steady, and how the latest films did'], ['Productivity', 'How busy, when the films are good'], ['Longevity', 'Career span']]; // Tamil career measures, in the order of k.c[]
      const FILMS = { star: 'Lead films', director: 'Films in SACI RANK', studio: 'Productions' }[one] ?? 'Films';
      const bySlug = new Map(D.map((r, i) => [r.id, i]));
      const cr = v => `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
      const head = (r, side) => {
        const img = r.i ? `<img src="${esc(r.i)}" alt="" width="96" height="120">` : `<span class="ci-i" aria-hidden="true">${esc(r.n.split(/\s+/).map(w => w[0]).slice(0, 2).join(''))}</span>`;
        const name = r.h ? `<a href="${esc(r.h)}">${esc(r.n)}</a>` : esc(r.n);
        return `<div class="cw ${side}">${img}<div><b class="cn">${name}</b><span class="cx">SACI RANK #${r.r}${r.ind ? ` · ${esc(r.ind)}` : ''}${r.d ? ` · ${one === 'star' ? 'first credit' : one === 'studio' ? 'films from' : 'since'} ${r.d}` : ''}</span></div></div>`;
      };
      // One metric row. better: 'high' marks the larger value as the leader; null shows the values as context only.
      const row = (label, hint, av, bv, { show = v => v, bar = null, better = 'high', sub = ['', ''] } = {}) => {
        const has = av != null && bv != null, aw = has && better && av > bv, bw = has && better && bv > av;
        const cell = (v, w, s, side) => `<span class="cv ${side}${w ? ' win' : ''}">${v == null ? '<span class="muted" title="Not enough data">—</span>' : esc(show(v))}${w ? '<span class="wt"><span aria-hidden="true">▲</span> leads</span>' : ''}${s ? `<small>${esc(s)}</small>` : ''}</span>`;
        const bars = bar ? `<div class="cbar"><span class="${aw ? 'win' : ''}" style="width:${Math.min(100, (av ?? 0) / bar * 100)}%"></span></div><div class="cbar r"><span class="${bw ? 'win' : ''}" style="width:${Math.min(100, (bv ?? 0) / bar * 100)}%"></span></div>` : '';
        return { label, t: !better ? null : !has ? 'na' : aw || bw ? 'w' : 'tie', html: `<div class="crow${better ? '' : ' ctx'}"><div class="ct">${cell(av, aw, sub[0], 'l')}<span class="cl">${label}<small>${hint}</small></span>${cell(bv, bw, sub[1], 'r')}</div>${bars}</div>`, w: aw ? 'a' : bw ? 'b' : null };
      };
      const group = (title, note, rows, a, b, tally = true) => {
        const tr = rows.filter(r => !r.headline && r.t && r.t !== 'na'), wa = tr.filter(r => r.w === 'a').length, wb = tr.filter(r => r.w === 'b').length; // headline and rows missing a value are not counted
        const sum = !tally ? '<span class="cg-t muted">Context, no winner</span>' : !tr.length ? '<span class="cg-t muted">Not enough data</span>' : wa === wb ? `<span class="cg-t">${wa ? `Level, ${wa}–${wb}` : 'Level'}${tr.length - wa - wb ? `, ${tr.length - wa - wb} tied` : ''}</span>` : `<span class="cg-t"><b>${esc((wa > wb ? a : b).n)}</b> leads ${Math.max(wa, wb)} of ${tr.length} measures</span>`;
        return `<section class="cg"><div class="cg-h"><h3>${title}</h3>${sum}</div>${note ? `<p class="cg-n">${note}</p>` : ''}${rows.map(r => r.html).join('')}</section>`;
      };
      const syncUrl = (a, b) => { const u = new URL(location.href); u.searchParams.set('cat', cat); u.searchParams.set('vs', `${a.id},${b.id}`); u.hash = sec.id; history.replaceState(null, '', u); };
      const draw = (push = true) => {
        const a = D[A.value], b = D[B.value];
        if (!a || !b) return;
        if (a === b) { out.innerHTML = `<p class="cerr">Pick two different ${one}s to compare.</p>`; return; }
        // SACI RANK: one pooled All India run, so any two industries share the scale.
        const pct = v => `${Math.round(v * 100)}%`, f1 = v => Number(v).toFixed(1);
        const career = [
          { ...row('SACI RANK', 'Career score, out of 100', a.s, b.s, { show: f1, bar: 100, sub: [a.cf ? `${a.cf} confidence` : '', b.cf ? `${b.cf} confidence` : ''] }), headline: true },
          row('Success rate', 'Hits ÷ finished films with a verdict', a.hr, b.hr, { show: pct, bar: 1, sub: [a.rt ? `${a.hi} of ${a.rt}` : '', b.rt ? `${b.hi} of ${b.rt}` : ''] }),
          row('Hit films', 'Hit, Super Hit or Blockbuster', a.rt ? a.hi : null, b.rt ? b.hi : null),
        ];
        const box = [
          row('₹100 Cr films', one === 'star' ? 'Confirmed worldwide gross of ₹100 Cr or more' : 'Worldwide gross of ₹100 Cr or more', a.gr ? a.c1 : null, b.gr ? b.c1 : null),
          row('Typical box office', 'Median worldwide gross per film', a.md, b.md, { show: cr }),
          row('Biggest grosser', 'Highest sourced worldwide gross', a.bg, b.bg, { show: cr, sub: [a.bgt, b.bgt] }),
        ];
        const k = a.k ?? {}, m = b.k ?? {}, both = !!(a.k && b.k);
        const tamil = [
          { ...row('Tamil career score', 'Tamil films since 2000, out of 100', k.s ?? null, m.s ?? null, { show: f1, bar: 100, sub: [a.k ? `likely ${k.lo}–${k.hi}` : '', b.k ? `likely ${m.lo}–${m.hi}` : ''] }), headline: true },
          ...PARTS.map(([l, h], i) => row(l, h, k.c?.[i] ?? null, m.c?.[i] ?? null, { bar: 100 })),
        ];
        const film = [
          row(FILMS, 'Theatrical, since 2000; recent releases included', a.f, b.f, { better: null }),
          row('With a sourced verdict', 'Finished films with a verdict on record', a.rt, b.rt, { better: null }),
          row('With a sourced gross', 'Films with a worldwide figure on record', a.gr, b.gr, { better: null }),
          row('Industries', 'Languages of these films, most first', a.ls || null, b.ls || null, { better: null }),
          row('Best-scored film', 'Highest Tamil film score', k.bf || null, m.bf || null, { better: null }),
        ];
        const months = v => v < 24 ? `${v} month${v === 1 ? '' : 's'}` : `${(v / 12).toFixed(1)} years`;
        const making = one === 'studio' ? [
          row('Portfolio', 'Every released Indian film, in any industry', a.dn || null, b.dn || null, { better: null }),
          row('Years on record', 'First to latest released film', a.cy ?? null, b.cy ?? null, { show: v => `${v} year${v === 1 ? '' : 's'}`, better: null, sub: [a.cy ? `${a.d}–${a.ce}` : '', b.cy ? `${b.d}–${b.ce}` : ''] }),
          row('Last 10 years', 'Films released in that time', a.dn ? a.dr : null, b.dn ? b.dr : null, { better: null }),
          row('Made alone', 'Ranked films with no other studio credited', a.sa ?? null, b.sa ?? null, { show: pct, better: null, sub: [a.f ? `${a.sn} of ${a.f}` : '', b.f ? `${b.sn} of ${b.f}` : ''] }),
          row('Industry spread', 'Portfolio films by language', a.im || null, b.im || null, { better: null }),
        ] : one !== 'director' ? [] : [
          row('Career length', 'First to latest released film', a.cy ?? null, b.cy ?? null, { show: v => `${v} year${v === 1 ? '' : 's'}`, better: null, sub: [a.cy ? `${a.d}–${a.ce}` : '', b.cy ? `${b.d}–${b.ce}` : ''] }),
          row('Films directed', 'Every released Indian film, in any industry', a.dn || null, b.dn || null, { better: null }),
          row('Last 10 years', 'Films directed in that time', a.dn ? a.dr : null, b.dn ? b.dr : null, { better: null }),
          row('Typical gap', 'Median time between films', a.dt ?? null, b.dt ?? null, { show: months, better: null }),
        ];
        // Summary: built only from the rows above. Counted measures are the non-headline career and box-office rows
        // (plus the Tamil measures when both have them); a missing value is neither a win nor a loss.
        const counted = [...career, ...box, ...(both ? tamil : [])].filter(r => !r.headline && r.t);
        const lc = l => l.startsWith('₹') ? l : l.toLowerCase();
        const wonBy = w => counted.filter(r => r.w === w).map(r => lc(r.label)), ties = counted.filter(r => r.t === 'tie'), na = counted.filter(r => r.t === 'na');
        const list = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
        const lead = a.s > b.s ? a : b.s > a.s ? b : null, gap = lead ? Math.abs(a.s - b.s).toFixed(1) : null;
        const low = [a, b].filter(r => r.cf === 'Low').map(r => esc(r.n));
        const wa = wonBy('a'), wb = wonBy('b');
        const lines = [
          !lead ? `Level on SACI RANK at ${f1(a.s)}.` : `${esc(lead.n)} leads SACI RANK by ${gap} point${gap === '1.0' ? '' : 's'}, ${f1(lead.s)} to ${f1((lead === a ? b : a).s)}.`,
          [wa.length ? `${esc(a.n)} is ahead on ${list(wa)}` : '', wb.length ? `${esc(b.n)} on ${list(wb)}` : ''].filter(Boolean).join('; ') + (wa.length || wb.length ? '.' : ''),
          ties.length ? `Level on ${list(ties.map(r => lc(r.label)))}.` : '',
          low.length ? `${low.join(' and ')} ${low.length > 1 ? 'have' : 'has'} few sourced films behind the score, so treat the gap as provisional.` : '',
        ].filter(Boolean);
        const tally = `<span class="ctal small muted">${esc(a.n)} leads ${wa.length} · ${esc(b.n)} leads ${wb.length} · level ${ties.length}${na.length ? ` · no data ${na.length}` : ''}, of ${counted.length} measures</span>`;
        const scoreNote = `${lines.join(' ')}<br>${tally}`;
        out.innerHTML = `<div class="chead">${head(a, 'l')}<span class="cvs" aria-hidden="true">vs</span>${head(b, 'r')}</div><p class="cverd">${scoreNote}</p>
<div class="cgrid">${group('Career performance', 'SACI RANK scores every industry in one pool, out of 100; confidence reflects how many sourced films stand behind it. Verdicts count only after six months; a newer release is never a hit.', career, a, b)}
${group('Box-office performance', 'Worldwide gross (all territories), nominal ₹ crore as sourced, not adjusted for inflation or market size. A dash means no sourced figure; it never counts as a loss.', box, a, b)}
${!a.k && !b.k ? '' : group('Tamil career profile', both ? 'Six measures of Tamil films since 2000.' : 'Six measures of Tamil films since 2000. Careers outside Tamil cinema are not measured this way, so they show a dash and are not counted.', tamil, a, b, both)}
${making.length ? group(one === 'studio' ? 'Production portfolio' : 'Filmmaking career', `From catalogue credits, films before 2000 and streaming releases included. ${one === 'studio' ? 'Size and age describe a studio' : 'Length and pace describe a career'}; they are not a contest.`, making, a, b, false) : ''}
${group('Filmography', 'Counts give context, not a ranking, so these rows have no leader.', film, a, b, false)}</div>`;
        if (push) syncUrl(a, b);
      };
      const vs = cat === cat0 ? qs.get('vs') : null;
      if (vs) { const [p, q] = vs.split(',').map(s => bySlug.get(s)); if (p != null) { A.value = String(p); B.value = String(q ?? (p === 0 ? 1 : 0)); } }
      A.addEventListener('change', () => draw()); B.addEventListener('change', () => draw());
      $('[data-cw]', sec)?.addEventListener('click', () => { [A.value, B.value] = [B.value, A.value]; draw(); });
      $('[data-cr]', sec)?.addEventListener('click', () => {
        const pool = Math.min(D.length, 30), i = Math.floor(Math.random() * pool); let j = Math.floor(Math.random() * (pool - 1)); if (j >= i) j++;
        A.value = String(i); B.value = String(j); draw();
      });
      $('[data-cl]', sec)?.addEventListener('click', async () => {
        const s = $('[data-cls]', sec), link = location.href;
        try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: document.title, url: link }); else { await navigator.clipboard.writeText(link); s.textContent = 'Link copied.'; } }
        catch { s.textContent = link; }
      });
      draw(!!vs);
    }
  });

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
  document.addEventListener('load', e => { if (e.target.matches?.('.yt img') && e.target.naturalWidth <= 120) gone(e.target); }, true);
  document.addEventListener('click', e => {
    const b = e.target.closest('.yt-btn'); if (!b) return;
    const box = b.closest('.yt'), f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(box.dataset.yt)}?autoplay=1&rel=0&playsinline=1`;
    f.title = box.dataset.ytT || 'Trailer'; f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
    box.replaceChildren(f); f.focus();
  });
})();
