// Releases page: year finder, year tooltips, the long-view chart readout and the industry pair chart. Counts come from the
// block's own data-rl / data-pair attributes; nothing is fetched here.
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const n = v => v.toLocaleString('en-IN'), films = v => `${n(v)} ${v === 1 ? 'film' : 'films'}`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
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
    const about = y => { const v = cnt(y), d = Math.floor(y / 10) * 10; let t = 0, most = true; for (let i = d; i < d + 10; i++) { t += cnt(i); if (i !== y && cnt(i) >= v) most = false; }
      return `<b>${y}</b><span class="v">${v ? `${films(v)} on record${y === D.now ? ' so far' : ''}` : 'No films on record'}</span>${[v ? versus(y) : 'Not proof that none were released', v && y === D.peak ? 'Busiest year in the archive' : v && most && t > v ? `Busiest year of the ${d}s` : v && t > v ? `${Math.max(1, Math.round(100 * v / t))}% of the ${d}s` : ''].filter(Boolean).map(s => `<span>${s}</span>`).join('')}`; };
    
    // ---------- year cells ----------
    const ex = $('.rl-ex', box), on = e => { const c = e.target.closest?.('.rl-y'); if (c) show(about(Number(c.dataset.y)), c.getBoundingClientRect()); };
    ex.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') on(e); }); ex.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) on(e); });
    ex.addEventListener('pointerout', hide); ex.addEventListener('focusout', hide);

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

  // A link to #d1950 can arrive before its industry's block has loaded.
  const toHash = root => { const id = location.hash.slice(1), el = /^([a-z]+-)?d\d{4}$/.test(id) && document.getElementById(id); if (el && root.contains(el) && el.offsetParent) el.scrollIntoView({ block: 'start' }); };
  const init = root => { $$('.rl', root).forEach(setup); toHash(root); };
  const app = window.SACIinit; window.SACIinit = root => { app?.(root); init(root); };
  // An industry picked from the table at the foot of the page opens at its top.
  document.addEventListener('click', e => { if (e.target.closest('.rl [data-ind-pick]')) { scrollTo({ top: 0, behavior: 'auto' }); document.querySelector('#gind [aria-pressed=true]')?.focus({ preventScroll: true }); } });
  init(document);
})();
