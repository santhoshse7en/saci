// Releases page: the walk through the decades, year finder, year tooltips, the long-view chart readout and the industry pair chart. Counts come from the
// block's own data-rl / data-pair attributes; the films of a picked year come from the data gate
// (pipeline/lib/catapi.mjs, kind=archive), one page on request.
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const n = v => v.toLocaleString('en-IN'), films = v => `${n(v)} ${v === 1 ? 'film' : 'films'}`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const BASE = new URL(document.currentScript?.src ?? '/assets/', location.href).pathname.replace(/\/assets\/.*$/, '');
  const slug = s => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, ''); // as lib/routes.mjs slugify
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // One tooltip for the page. It repeats what links and labels already say, so it is hidden from screen readers.
  const tip = document.createElement('div'); tip.className = 'rl-tip'; tip.hidden = true; tip.setAttribute('aria-hidden', 'true'); document.body.append(tip);
  const show = (html, r) => { tip.innerHTML = html; tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight, x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), document.documentElement.clientWidth - w - 8);
    tip.style.left = `${x}px`; tip.style.top = `${r.top - h - 10 > 125 ? r.top - h - 10 : r.bottom + 10}px`; };
  const hide = () => { tip.hidden = true; };
  addEventListener('scroll', hide, { passive: true });

  const setup = box => {
    if (box.dataset.ready) return; box.dataset.ready = '1';
    const D = JSON.parse(box.dataset.rl), end = D.y0 + D.c.length - 1, cnt = y => D.c[y - D.y0] ?? 0, href = y => D.href.replace(/0$/, y);
    const cellOf = y => $(`.rl-y[data-y="${y}"]`, box);
    const versus = y => { const a = cnt(y - 1), b = cnt(y); if (y === D.now) return 'Still in progress'; if (!a || !b) return y === D.y0 ? 'Start of the record' : a || !b ? '' : `Nothing on record for ${y - 1}`;
      return a === b ? `Same as ${y - 1}` : `${b > a ? '▲' : '▼'} ${n(Math.abs(b - a))} ${b > a ? 'more' : 'fewer'} than ${y - 1}`; };
    const film = y => cellOf(y)?.dataset.f, about = y => { const v = cnt(y), d = Math.floor(y / 10) * 10; let t = 0, most = true; for (let i = d; i < d + 10; i++) { t += cnt(i); if (i !== y && cnt(i) >= v) most = false; }
      return `<b>${y}</b><span class="v">${v ? `${films(v)} on record${y === D.now ? ' so far' : ''}` : 'No films on record'}</span>${[v ? versus(y) : 'Not proof that none were released', v && y === D.peak ? 'Busiest year in the archive' : v && most && t > v ? `Busiest year of the ${d}s` : v && t > v ? `${Math.max(1, Math.round(100 * v / t))}% of the ${d}s` : '', film(y) && `Poster: ${esc(film(y))}`, film(y) && 'g' in cellOf(y).dataset && 'Highest confirmed worldwide gross of the year'].filter(Boolean).map(s => `<span>${s}</span>`).join('')}`; };
    
    // ---------- year cells ----------
    const ex = $('.rl-ex', box), on = e => { const c = e.target.closest?.('.rl-ys li')?.querySelector('.rl-y'); if (c) show(about(Number(c.dataset.y)), c.getBoundingClientRect()); };
    ex.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') on(e); }); ex.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) on(e); });
    ex.addEventListener('pointerout', hide); ex.addEventListener('focusout', hide);

    // ---------- posters or numbers ----------
    const paint = v => { $$('.rl-ex').forEach(x => { x.classList.toggle('num', v === 'numbers' && !!$('[data-view]', x)); $$('[data-view]', x).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v))); }); };
    let kept = null; try { kept = localStorage.getItem('saci-releases-view'); } catch {} if (kept === 'numbers') paint(kept);
    $$('[data-view]', ex).forEach(b => b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') === 'true') return;
      // Hold the decade being read in place: the two views differ in height.
      const bar = b.closest('.rl-bar').getBoundingClientRect().bottom, row = $$('.rl-dec', ex).find(r => r.getBoundingClientRect().bottom > bar + 40), from = row?.getBoundingClientRect().top;
      paint(b.dataset.view); try { localStorage.setItem('saci-releases-view', b.dataset.view); } catch {}
      if (row && from < bar) row.scrollIntoView({ block: 'start', behavior: 'instant' }); }));
    ex.addEventListener('click', e => { const b = e.target.closest('.rl-op'); if (!b) return; const open = b.closest('.rl-dec').classList.toggle('open'); b.setAttribute('aria-expanded', String(open)); b.firstChild.data = open ? 'Hide posters' : 'Show posters'; });

    // ---------- the films of one year, opened under its decade ----------
    let picked = null, ctl = null; const ind = box.closest('[data-ind]').dataset.ind;
    const shut = focus => { if (!picked) return; const c = picked.c; ctl?.abort(); picked.el.remove(); c.classList.remove('on'); c.setAttribute('aria-expanded', 'false'); picked = null; if (focus) c.focus(); };
    const pick = async c => { if (picked?.c === c) return shut(true); shut(); const y = Number(c.dataset.y), v = cnt(y), el = document.createElement('li'), id = `${ind}-y${y}`;
      el.className = 'rl-pick'; el.innerHTML = `<div role="group" aria-labelledby="${id}"><div class="rl-ph"><h3 id="${id}">${y}</h3><p>${films(v)} on record${y === D.now ? ' so far' : ''}</p><a class="rl-all" href="${esc(c.href)}">${v === 1 ? 'See this film' : `See all ${n(v)}`}</a><button type="button" class="rl-x">Close</button></div><p class="rl-st" role="status">Loading films…</p></div>`;
      c.closest('.rl-dec').after(el); picked = { c, el }; c.classList.add('on'); c.setAttribute('aria-expanded', 'true'); $('.rl-x', el).addEventListener('click', () => shut(true));
      const r0 = el.getBoundingClientRect(); if (r0.top + 260 > innerHeight) scrollBy({ top: Math.min(r0.top + 420 - innerHeight, c.getBoundingClientRect().top - 220), behavior: calm() ? 'auto' : 'smooth' });
      const my = ctl = new AbortController(), st = $('.rl-st', el);
      try { const r = await fetch(`${BASE}/data/cat/list?${new URLSearchParams({ kind: 'archive', ind, from: y, to: y })}`, { signal: my.signal }); if (!r.ok) throw new Error(r.status); const d = await r.json(); if (my !== ctl) return;
        const l = d.rows.filter(x => x[2]).slice(0, 14); // rows as catapi.mjs archivePage: id, title, poster, year, date, path
        if (!l.length) { st.textContent = v === 1 ? 'No poster on record for this film.' : 'No posters on record for this year. The full list has every title.'; return; }
        st.textContent = l.length < v ? `${l.length} of them with a poster, latest release first.` : 'Latest release first.';
        st.insertAdjacentHTML('afterend', `<ul class="rl-g">${l.map(x => `<li><a href="${esc(BASE + (x[5] ?? `/${'movie'}/${[slug(x[1]), x[0]].filter(Boolean).join('-')}`))}"><img src="https://image.tmdb.org/t/p/w185${esc(x[2])}" srcset="https://image.tmdb.org/t/p/w185${esc(x[2])} 185w, https://image.tmdb.org/t/p/w342${esc(x[2])} 342w" sizes="(max-width:700px) 32vw, 170px" alt="" width="185" height="278" loading="lazy" decoding="async"><span>${esc(x[1])}</span></a></li>`).join('')}</ul>`);
      } catch (e) { if (e.name !== 'AbortError' && my === ctl) st.textContent = 'The posters could not be loaded. The full list still opens.'; } };
    $$('a.rl-y', ex).forEach(c => { c.setAttribute('role', 'button'); c.setAttribute('aria-expanded', 'false'); c.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); c.click(); } });
      c.addEventListener('click', e => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); hide(); pick(c); }); }); // with a modifier the link opens the year's page
    ex.addEventListener('keydown', e => { if (e.key === 'Escape' && picked) shut(true); });

    // ---------- year finder ----------
    const f = $('.rl-find', box) ?? document.querySelector(`.rl-top[data-ind="${box.closest('[data-ind]').dataset.ind}"] .rl-find`), q = $('input', f), msg = $('.rl-fm', f);
    const read = raw => { const t = raw.trim().toLowerCase(); let m;
      if (!t) return {}; if (/^(busiest|record|peak)/.test(t)) return { y: D.peak }; if (/^(latest|last|newest)/.test(t)) return { y: end }; if (/^(earliest|first|oldest)/.test(t)) return { y: D.y0 };
      if ((m = t.match(/^(\d{3}0|\d0)['’]?s$/))) { const d = Number(m[1]); return { d: d > 99 ? d : [1900 + d, 2000 + d].find(v => v + 9 >= D.y0 && v <= end) ?? 1900 + d }; }
      if (/^\d{4}$/.test(t)) return { y: Number(t) }; return /^\d{1,3}$/.test(t) ? { part: true } : { text: raw.trim() }; };
    const near = y => { const a = [], b = []; for (let i = y - 1; i >= D.y0 && !a.length; i--) if (cnt(i)) a.push(i); for (let i = Math.max(y + 1, D.y0); i <= end && !b.length; i++) if (cnt(i)) b.push(i); return [...a, ...b]; };
    const say = (go = false) => { const r = read(q.value); let h = '';
      if (r.y != null) h = cnt(r.y) ? `${r.y}: ${films(cnt(r.y))} on record${r.y === D.now ? ' so far' : ''}.` : r.y < D.y0 || r.y > end ? `The record runs from ${D.y0} to ${end}.` : `No ${esc(D.L)} films on record for ${r.y}. That does not mean none were released. Nearest: ${near(r.y).map(y => `<a href="${esc(href(y))}">${y}</a>`).join(', ')}.`;
      else if (r.d != null) { let t = 0; for (let y = r.d; y < r.d + 10; y++) t += cnt(y); h = t ? `${r.d}s: ${films(t)} on record.` : `No ${esc(D.L)} films on record for the ${r.d}s.`; r.none = !t; }
      else if (r.text) h = `That is not a year. Try 1975 or 1970s, or <a href="/cinema/browse?ind=${box.closest('[data-ind]').dataset.ind}&amp;kind=films&amp;q=${encodeURIComponent(r.text)}">search films for “${esc(r.text)}”</a>.`;
      else if (go) h = 'Type a year such as 1975, or a decade such as 1970s.';
      if (msg.innerHTML !== h) msg.innerHTML = h; return r; };
    q.addEventListener('input', () => say());
    f.addEventListener('submit', e => { e.preventDefault(); const r = say(true); if (r.y != null && cnt(r.y)) location.href = href(r.y);
      else if (r.d != null && !r.none) { const el = $(`.rl-dec[id$="d${r.d}"]`, box); $(`.rl-nav a[href="#${el.id}"]`, box).click(); $('a.rl-y', el).focus({ preventScroll: true }); } });

    // ---------- the long view: point, touch or arrow along the years ----------
    const p = $('[data-plot]', box), cur = $('.rl-cur', p); let y = D.peak;
    const label = p.getAttribute('aria-label'); p.tabIndex = 0; p.setAttribute('role', 'slider'); p.setAttribute('aria-label', `${label} Use the arrow keys to read each year, Enter to find it in the explorer.`);
    p.setAttribute('aria-valuemin', D.y0); p.setAttribute('aria-valuemax', end);
    const val = () => { p.setAttribute('aria-valuenow', y); p.setAttribute('aria-valuetext', cnt(y) ? `${y}: ${films(cnt(y))}. ${versus(y)}` : `${y}: no films on record`); };
    const point = v => { y = Math.min(end, Math.max(D.y0, v)); val(); const r = p.getBoundingClientRect(), w = r.width / D.c.length, left = (y - D.y0) * w; cur.hidden = false; cur.style.left = `${left}px`; cur.style.width = `${w}px`;
      show(about(y), { left: r.left + left, width: w, top: r.top + 40, bottom: r.bottom }); };
    const off = () => { cur.hidden = true; hide(); }, at = e => { const r = p.getBoundingClientRect(); point(D.y0 + Math.floor((e.clientX - r.left) / r.width * D.c.length)); };
    val(); p.addEventListener('pointermove', at); p.addEventListener('pointerdown', at); p.addEventListener('pointerleave', off); p.addEventListener('blur', off);
    p.addEventListener('focus', () => { if (p.matches(':focus-visible')) point(y); });
    const find = () => { const c = cellOf(y); if (c) { off(); c.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); if (c.matches('a')) c.focus({ preventScroll: true }); c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); } };
    p.addEventListener('click', e => { if (e.pointerType === 'mouse') find(); });
    p.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); return find(); }
      const to = { ArrowRight: y + 1, ArrowUp: y + 1, ArrowLeft: y - 1, ArrowDown: y - 1, PageUp: y + 10, PageDown: y - 10, Home: D.y0, End: end }[e.key]; if (to != null) { e.preventDefault(); point(to); } });

    // ---------- industry pair (All India) ----------
    const pr = $('.rl-pair', box); if (!pr) return;
    const P = JSON.parse(pr.dataset.pair), A = $('[data-a]', pr), B = $('[data-b]', pr), bars = $('.rl-pb', pr), note = $('.rl-pt', pr); let m = 'p', was = [A.value, B.value];
    const pc = v => v > 0 && v < 1 ? '<1%' : `${Math.round(v)}%`, fm = v => v == null ? '—' : m === 'p' ? pc(v) : n(v), lastD = P.d.at(-1), dn = d => `${d}s${d === lastD ? ' so far' : ''}`;
    const draw = () => { const a = P.s[A.value], b = P.s[B.value], max = Math.max(...a[m], ...b[m], 1), i = P.d.length - 1;
      bars.innerHTML = P.d.map((d, k) => `<div class="g" data-k="${k}"><div class="c">${[[a, 'ka'], [b, 'kb']].map(([s, c]) => `<i class="${c}" style="--v:${((s[m][k] ?? 0) / max).toFixed(4)}"><em>${fm(s[m][k])}</em></i>`).join('')}</div><span>${d}s</span></div>`).join('');
      const what = m === 'p' ? 'Share of all Indian films on record' : 'Films on record', lead = P.d.map((_, k) => Math.sign(a[m][k] - b[m][k])), flip = lead.findLastIndex((s, k) => k && s && lead[k - 1] && s !== lead[k - 1]);
      bars.setAttribute('aria-label', `${what} by decade. ${P.d.map((d, k) => `${d}s: ${a.n} ${fm(a[m][k])}, ${b.n} ${fm(b[m][k])}`).join('; ')}`);
      note.innerHTML = `<b>${what}.</b> ${dn(P.d[i])}: ${esc(a.n)} ${fm(a[m][i])}, ${esc(b.n)} ${fm(b[m][i])}. ${flip > 0 ? `${esc((lead[flip] > 0 ? a : b).n)} moved ahead in the ${P.d[flip]}s.` : lead.every(s => s >= 0) ? `${esc(a.n)} is ahead or level in every decade shown.` : lead.every(s => s <= 0) ? `${esc(b.n)} is ahead or level in every decade shown.` : ''}`;
      $$('[data-p]', pr).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.p === `${A.value} ${B.value}`))); $$('[data-m]', pr).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.m === m))); };
    // Picking the industry already on the other side swaps the two.
    [A, B].forEach((s, k) => s.addEventListener('change', () => { if (A.value === B.value) [B, A][k].value = was[k]; was = [A.value, B.value]; draw(); }));
    pr.addEventListener('click', e => { const x = e.target.closest('[data-p]'), z = e.target.closest('[data-m]'); if (x) { [A.value, B.value] = x.dataset.p.split(' '); was = [A.value, B.value]; draw(); } if (z) { m = z.dataset.m; draw(); } });
    const over = e => { const g = e.target.closest('.g'); if (!g) return hide(); const k = Number(g.dataset.k); show(`<b>${dn(P.d[k])}</b>${[[A, 'ka'], [B, 'kb']].map(([s, c]) => { const r = P.s[s.value]; return `<span><i class="${c}"></i>${esc(r.n)}: ${films(r.v[k])}, ${pc(r.p[k])} of all</span>`; }).join('')}`, g.getBoundingClientRect()); };
    bars.addEventListener('pointerover', over); bars.addEventListener('pointerdown', over); bars.addEventListener('pointerleave', hide); draw();
  };

  // ---------- the walk: one number p (which decade is in front) places every poster ----------
  // Depth stops: passed, front, then ever further back. Between stops everything is interpolated, so a drag is continuous.
  const WIDE = { x: [1.2, .81, .645, .55, .488, .445, .415], y: [1.02, .79, .625, .575, .545, .52, .505], h: [1.1, .64, .46, .335, .25, .19, .15], b: [0, 0, 1.2, 3, 6, 9, 13], o: [0, 1, .94, .8, .6, .35, 0] };
  const NARROW = { x: [-.35, .35, .64, .8, .89, .945, .98], y: [1.1, .97, .85, .78, .735, .705, .69], h: [1.2, .84, .62, .46, .35, .27, .21], b: [0, 0, 1, 2.4, 5, 8, 11], o: [0, 1, .94, .8, .6, .35, 0] };
  // The words sit under the smaller posters and left of the front one: those posters rise (and shrink if they must) to clear them.
  const fit = (w, now, W, H) => {
    now.style.maxWidth = ''; if (innerWidth <= 900) return NARROW;
    const box = w.getBoundingClientRect(), front = box.left + WIDE.x[1] * W - WIDE.h[1] * H / 3;
    now.style.maxWidth = `${Math.max(180, front - now.getBoundingClientRect().left - 16)}px`;
    const y = Math.min(WIDE.y[2], (now.getBoundingClientRect().top - box.top - 12) / H), k = Math.min(1, Math.max(.4, (y - .165) / WIDE.h[2])), far = (a, f) => a.map((v, i) => i < 2 ? v : f(v));
    return { ...WIDE, y: far(WIDE.y, v => v + y - WIDE.y[2]), h: far(WIDE.h, v => v * k) };
  };
  const walk = top => {
    const w = $('[data-walk]', top); if (!w || w.dataset.ready) return; w.dataset.ready = '1';
    const figs = $$('.rl-fig', w), last = figs.length - 1, now = $('.rl-now', top), glow = $('.rl-glow', top), ticks = $$('.rl-scrub a', top), big = $('b', now), ct = $('.ct', now), cap = $('.cap', now), go = $('.go', now), pre = ticks[0].getAttribute('href').replace(/\d+$/, '');
    let p = 0, to = 0, W = 0, Hh = 0, T = WIDE, shown = -1, raf = 0, t0 = 0, started = false;
    const clamp = v => Math.min(last, Math.max(0, v)), mix = (a, k) => { const i = Math.min(a.length - 2, Math.max(0, Math.floor(k))), f = Math.min(1, Math.max(0, k - i)); return a[i] + (a[i + 1] - a[i]) * f; };
    const paint = () => { const base = T.h[1] * Hh; figs.forEach((f, i) => { const k = i - p + 1, off = k <= 0 || k >= 6; f.style.visibility = off ? 'hidden' : ''; if (off) return;
      const s = mix(T.h, k) / T.h[1], bl = mix(T.b, k); f.style.transform = `translate3d(${(mix(T.x, k) * W - base / 3).toFixed(1)}px,${(mix(T.y, k) * Hh - base).toFixed(1)}px,0) scale(${s.toFixed(4)})`;
      f.style.filter = bl > .05 ? `blur(${(bl / s).toFixed(2)}px)` : ''; f.style.opacity = mix(T.o, k).toFixed(3); f.style.zIndex = String(50 - Math.round(k * 4)); }); };
    // The words and the glow change once a decade is nearer the front than any other.
    const tell = () => { const i = Math.round(clamp(to)); if (i === shown) return; const f = figs[i], a = $('a', f), c = Number(f.dataset.c), first = shown < 0; shown = i;
      big.textContent = `${f.dataset.d}s`; ct.textContent = c ? `${films(c)} on record${'now' in f.dataset ? ' so far' : ''}` : 'No films on record'; cap.textContent = a.dataset.t ? `Poster: ${a.dataset.t} (${a.dataset.y})${a.dataset.i ? `, ${a.dataset.i}` : ''}${'g' in a.dataset ? '. Highest confirmed gross of its year' : ''}` : ''; go.href = `${pre}${f.dataset.d}`;
      const im = $('img', f); if (im) glow.style.backgroundImage = `url(${im.getAttribute('src').replace('/w342/', '/w92/')})`;
      figs.forEach((x, j) => { x.classList.toggle('front', j === i); }); ticks.forEach(x => x.dataset.d === f.dataset.d ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'));
      const tick = ticks.find(x => x.dataset.d === f.dataset.d), sc = tick.closest('ol'); if (sc.scrollWidth > sc.clientWidth) sc.scrollTo({ left: tick.offsetLeft - sc.clientWidth / 2 + tick.offsetWidth / 2, behavior: calm() || first ? 'auto' : 'smooth' });
      if (!first) { now.classList.remove('cut'); void now.offsetWidth; now.classList.add('cut'); } };
    const step = t => { const dt = Math.min(50, t - t0); t0 = t; p += (to - p) * (1 - Math.exp(-dt * .0062)); if (Math.abs(to - p) < .0008) p = to; paint(); raf = p === to ? 0 : requestAnimationFrame(step); };
    const run = () => { tell(); if (calm()) { p = to; return paint(); } if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(step); } };
    const goTo = i => { to = clamp(i); run(); };
    new ResizeObserver(() => { const r = w.getBoundingClientRect(); if (!r.width) return; W = r.width; Hh = r.height; T = fit(w, now, W, Hh); w.style.setProperty('--w', `${T.h[1] * Hh * 2 / 3}px`); w.classList.add('on');
      if (!started) { started = true; p = calm() ? 0 : -2.4; run(); } paint(); }).observe(w);

    let d = null, moved = false;
    w.addEventListener('pointerdown', e => { if (e.button) return; d = { x: e.clientX, to: p }; moved = false; });
    w.addEventListener('pointermove', e => { if (!d) return; const dx = e.clientX - d.x; if (!moved && Math.abs(dx) < 7) return; if (!moved) { moved = true; w.setPointerCapture(e.pointerId); w.classList.add('drag'); }
      p = to = clamp(d.to + dx * (T !== NARROW ? 1 : -1) / (W * (T !== NARROW ? .17 : .4))); paint(); tell(); });
    const up = () => { if (!d) return; d = null; w.classList.remove('drag'); if (moved) goTo(Math.round(to)); }; w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up);
    w.addEventListener('dragstart', e => e.preventDefault());
    // Every poster is a link to its film; only the end of a swipe or drag is not a press.
    w.addEventListener('click', e => { if (moved) { moved = false; e.preventDefault(); } });
    w.addEventListener('focusin', e => { const i = figs.indexOf(e.target.closest('.rl-fig')); if (i >= 0 && e.target.matches(':focus-visible')) goTo(i); });
    const roam = i => { const f = figs[i]; f.style.visibility = ''; goTo(i); return f; };
    w.addEventListener('keydown', e => { const i = Math.round(to), n = { ArrowLeft: i + 1, ArrowRight: i - 1, Home: last, End: 0 }[e.key]; if (n == null) return; e.preventDefault(); $('a', roam(clamp(n))).focus({ preventScroll: true }); });
    // Only the front poster is a tab stop, so the keyboard does not cross thirteen of them to reach the search.
    const tabs = () => figs.forEach((f, j) => { $('a', f).tabIndex = j === Math.round(to) ? 0 : -1; }); tabs(); new MutationObserver(tabs).observe(go, { attributes: true, attributeFilter: ['href'] });
    ticks.forEach(x => { x.setAttribute('role', 'button'); x.addEventListener('click', e => { e.preventDefault(); goTo(figs.findIndex(f => f.dataset.d === x.dataset.d)); }); x.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); x.click(); } }); });
  };

  // A link to #d1950 can arrive before its industry's block has loaded.
  const toHash = root => { const id = location.hash.slice(1), el = /^([a-z]+-)?d\d{4}$/.test(id) && document.getElementById(id); if (el && root.contains(el) && el.offsetParent) el.scrollIntoView({ block: 'start' }); };
  const init = root => { $$('.rl', root).forEach(setup); $$('.rl-hero', root).forEach(walk); toHash(root); };
  const app = window.SACIinit; window.SACIinit = root => { app?.(root); init(root); };
  // An industry picked from the table at the foot of the page opens at its top.
  document.addEventListener('click', e => { if (e.target.closest('.rl [data-ind-pick]')) { scrollTo({ top: 0, behavior: 'auto' }); document.querySelector('#gind [aria-pressed=true]')?.focus({ preventScroll: true }); } });
  init(document);
})();
