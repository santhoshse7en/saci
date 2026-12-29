// Compare (/compare): two ranked names face to face, one block per SACI RANK category, with a shareable URL. No dependencies.
// Row (pooled All India SACI RANK board, every industry): {n name, r rank, s SACI RANK, cf confidence, h href, i image, id slug, ind home industry,
//   ls industries, d since, f films, rt rated, hi hits, hr hit rate, c1 ₹100 Cr films, gr grossed, md median gross, bg biggest gross, bgt its title, bp its poster, bh its page,
//   directors also cy career years, ce latest film year, dn films directed, dr of them in the last 10 years, dt typical gap in months;
//   studios the same (dn films produced) with sa share and sn count of ranked films made alone, im films per industry;
//   k Tamil career measures or null: {s, lo, hi, c [six parts], bf best-scored film}}. Missing stays null and names no leader.
(() => {
  const list = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`, lc = l => /^(₹|Tamil)/.test(l) ? l : l.toLowerCase();
  // The verdict in words, plain text. Scores within a point are "almost level" and neither side is marked ahead; the wording
  // changes nothing in the ranking. rows: the counted measures as {label, w: 'a' | 'b' | null}.
  const near = (a, b) => Math.abs(a.s - b.s) < 0.95; // one-decimal scores, so a full point reads as a lead
  const verdict = (a, b, rows) => {
    const f = v => Number(v).toFixed(1), [x, y] = b.s > a.s ? [b, a] : [a, b], gap = f(x.s - y.s), n = rows.length;
    const first = a.s === b.s ? `Level on SACI RANK at ${f(a.s)}.` : near(a, b) ? `Almost level: ${f(a.s)} to ${f(b.s)}.` : `${x.n} leads SACI RANK by ${gap} point${gap === '1.0' ? '' : 's'}.`;
    const won = w => rows.filter(r => r.w === w).map(r => lc(r.label)), [p, q, P, Q] = won('b').length > won('a').length ? [b, a, won('b'), won('a')] : [a, b, won('a'), won('b')];
    const has = (r, l) => l.length === 1 && l[0] === 'biggest grosser' ? `${r.n} has the biggest grosser` : `${r.n} leads on ${list(l)}`;
    const rest = !P.length ? '' : P.length === Q.length ? `Each leads ${P.length} of ${n} measures. ${has(p, P)}; ${has(q, Q)}.` : `${p.n} leads ${P.length} of ${n} measures: ${list(P)}.${Q.length ? ` ${has(q, Q)}.` : ''}`;
    return { first, rest };
  };
  globalThis.SACICompare = { verdict };
  if (typeof document === 'undefined') return;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // ?cat= picks the category shown, ?vs= the pair within it. Categories never mix.
  const secs = $$('[data-cmp]'), qs = new URLSearchParams(location.search), cat0 = secs.some(x => x.dataset.cmp === qs.get('cat')) ? qs.get('cat') : secs[0]?.dataset.cmp;
  const showCat = c => { secs.forEach(x => { x.hidden = x.dataset.cmp !== c; x.classList.toggle('on', !x.hidden); }); $$('[data-cmp-tab]').forEach(t => t.dataset.cmpTab === c ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current')); };
  showCat(cat0);
  document.addEventListener('click', e => { const t = e.target.closest('[data-cmp-tab]'); if (!t || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); showCat(t.dataset.cmpTab); const u = new URL(location.href); u.searchParams.set('cat', t.dataset.cmpTab); u.searchParams.delete('vs'); u.hash = ''; history.replaceState(null, '', u); });

  const initials = n => esc(n.split(/\s+/).map(w => w[0]).slice(0, 2).join(''));
  const cr = v => `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`, f1 = v => Number(v).toFixed(1), pct = v => `${Math.round(v * 100)}%`;
  const months = v => v < 24 ? `${v} month${v === 1 ? '' : 's'}` : `${(v / 12).toFixed(1)} years`, years = v => `${v} year${v === 1 ? '' : 's'}`;
  const PARTS = [['Film performance', 'How good the films are on average'], ['Box office', 'Box-office power from tracked grosses'], ['Tamil hit score', 'Score out of 100 for hits, not a percentage'], ['Consistency & form', 'How steady, and how the latest films did'], ['Productivity', 'How busy, when the films are good'], ['Longevity', 'Career span']]; // Tamil career measures, in the order of k.c[]

  const glow = (x, y) => `<div class="cp-glow" aria-hidden="true">${[x, y].map(u => `<span${u ? ` style="background-image:url('${esc(u)}')"` : ''}></span>`).join('')}</div>`; // the pictures, blurred behind, as on the home page

  // One metric row, mirrored around the label. The larger value leads.
  // A missing value says what is missing (nil), never zero. by() words the lead.
  // Bars run outward from the centre: against `bar` where the measure has a full scale, else against the larger of the two.
  const row = (label, hint, av, bv, { show = v => v, bar = null, by = show, nil = 'Not on record', sub = ['', ''] } = {}) => {
    const has = av != null && bv != null, aw = has && av > bv, bw = has && bv > av, full = bar ?? Math.max(av ?? 0, bv ?? 0);
    const cell = (v, w, s, side) => `<div class="cp-v ${side}${w ? ' win' : ''}">${v == null ? `<b class="nil" aria-hidden="true">—</b><small>${nil}</small>` : `<b>${esc(show(v))}</b><small>${w ? `<i>leads by ${esc(by(Math.round(Math.abs(av - bv) * 100) / 100))}</i>` : ''}${s ? `<span>${esc(s)}</span>` : w ? '' : '&nbsp;'}</small>`}${full ? `<span class="cp-bar"><span style="width:${v == null ? 0 : Math.min(100, v / full * 100)}%"></span></span>` : ''}</div>`;
    return { label, none: av == null && bv == null, t: !has ? 'na' : aw || bw ? 'w' : 'tie', w: aw ? 'a' : bw ? 'b' : null,
      html: `<div class="cp-row">${cell(av, aw, sub[0], 'l')}<p class="cp-l">${label}<small>${hint}</small></p>${cell(bv, bw, sub[1], 'r')}</div>` };
  };
  const group = (title, note, all, a, b, { aside = null } = {}) => {
    const rows = all.filter(r => !r.none); // nothing to compare where neither side has a value
    const tr = rows.filter(r => !r.headline && r.t !== 'na'), wa = tr.filter(r => r.w === 'a').length, wb = tr.filter(r => r.w === 'b').length, head = rows.some(r => r.headline); // the headline score and rows missing a value are not counted
    const sum = !tr.length ? 'Not enough data to compare' : wa === wb ? `${wa ? `Level, ${wa}–${wb}` : 'Level'}${tr.length - wa - wb ? `, ${tr.length - wa - wb} tied` : ''}` : `<b>${esc((wa > wb ? a : b).n)}</b> leads ${Math.max(wa, wb)} of ${tr.length} measures${head ? ', not counting the career score' : ''}`;
    const body = `<div class="cp-rows">${rows.map(r => r.html).join('')}</div>`;
    return `<section class="cp-g${aside ? ' cine' : ''}">${aside ? glow(a.bp, b.bp) : ''}<header><div><h3>${title}</h3><p class="cp-sum">${sum}</p></div>${note ? `<p class="cp-note">${note}</p>` : ''}</header>${aside ? `<div class="cp-flank">${aside[0]}${body}${aside[1]}</div>` : body}</section>`;
  };
  // Context only: a plain table, no leader. Row: [label, hint, a's value, b's value, a's detail, b's detail].
  const table = (title, note, rows, a, b, foot = '') => {
    const td = (v, s) => v == null || v === '' ? '<td class="nil">Not on record</td>' : `<td><b>${esc(v)}</b>${s ? `<small>${esc(s)}</small>` : ''}</td>`;
    return `<section class="cp-ctx"><header><h3>${title}</h3><span class="cp-tag">Context, no winner</span><p class="cp-note">${note}</p></header><table><thead><tr><td></td><th scope="col">${esc(a.n)}</th><th scope="col">${esc(b.n)}</th></tr></thead><tbody>${rows.filter(r => r[2] || r[3] || r[2] === 0 || r[3] === 0).map(([l, h, x, y, xs, ys]) => `<tr><th scope="row">${l}<small>${h}</small></th>${td(x, xs)}${td(y, ys)}</tr>`).join('')}${foot}</tbody></table></section>`;
  };

  // The stage: portrait (logo for a studio), name and score of each side.
  const face = (r, side, studio) => `<div class="cp-pic ${side}${studio ? ' logo' : ''}">${r.i ? `<img src="${esc(r.i)}" alt="" data-ini="${initials(r.n)}">` : `<span class="cp-ini" aria-hidden="true">${initials(r.n)}</span>`}</div>`;
  const who = (r, side, one) => `<div class="cp-who ${side}"><p class="cp-name${r.n.length > 22 ? ' long' : ''}${r.n.length > 32 ? ' xl' : ''}">${r.h ? `<a href="${esc(r.h)}">${esc(r.n)}</a>` : esc(r.n)}</p><p class="cp-meta">SACI RANK #${r.r}${r.ind ? ` · ${esc(r.ind)}` : ''}${r.d ? ` · ${one === 'star' ? 'first credit' : one === 'studio' ? 'films from' : 'since'} ${r.d}` : ''}</p></div>`;
  const poster = r => `<div class="cp-post">${r.bp ? `${r.bh ? `<a href="${esc(r.bh)}">` : ''}<img src="${esc(r.bp)}" alt="${esc(r.bgt)} poster" width="342" height="513" loading="lazy">${r.bh ? '</a>' : ''}` : ''}</div>`;
  // A picture that fails to load gives way to the initials.
  document.addEventListener('error', e => { const i = e.target; if (i.matches?.('.cp-pic img')) i.outerHTML = `<span class="cp-ini" aria-hidden="true">${esc(i.dataset.ini)}</span>`; else if (i.matches?.('.cp-post img')) i.remove(); }, true);

  // Type to find a name. The select stays the one source of the choice (and all there is without this script): the box
  // reads its options and, on a pick, sets its value and fires its change event. Returns the call that shows the choice.
  const picker = (sel, id) => {
    const label = sel.closest('label'), wrap = document.createElement('div'), inp = document.createElement('input'), ul = document.createElement('ul'), opts = [...sel.options].map(o => ({ v: o.value, t: o.textContent, n: o.textContent.replace(/^#\d+ /, '') }));
    let hits = [], at = -1;
    wrap.className = 'cp-f'; label.replaceWith(wrap); wrap.append(label, ul); label.insertBefore(inp, sel); sel.hidden = true;
    Object.assign(inp, { type: 'text', autocomplete: 'off', spellcheck: false }); ul.id = id; ul.hidden = true;
    for (const [k, v] of Object.entries({ role: 'combobox', 'aria-expanded': 'false', 'aria-controls': id, 'aria-autocomplete': 'list' })) inp.setAttribute(k, v);
    ul.setAttribute('role', 'listbox'); ul.setAttribute('aria-label', label.textContent.trim().split('\n')[0].slice(0, 40).replace(/#.*$/, ''));
    const now = () => opts.find(o => o.v === sel.value)?.t ?? '';
    const shut = () => { ul.hidden = true; at = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); inp.value = now(); };
    const mark = i => { ul.children[at]?.classList.remove('on'); at = i; const li = ul.children[i]; if (!li) return inp.removeAttribute('aria-activedescendant'); li.classList.add('on'); inp.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); };
    // Best match first; the ranking order holds within a level. Initials count only when no name matches.
    const open = q => {
      const m = opts.map(o => [o, window.SACImatch?.(o.n, q) ?? (o.n.toLowerCase().includes(q.trim().toLowerCase()) ? 2 : 0)]), top = Math.max(...m.map(x => x[1]));
      hits = m.filter(x => x[1] && (x[1] >= 1 || top < 1)).sort((a, b) => b[1] - a[1]).map(x => x[0]);
      ul.innerHTML = hits.length ? hits.map((o, i) => `<li role="option" id="${id}-${i}" aria-selected="${o.v === sel.value}">${esc(o.t)}</li>`).join('') : '<li class="none" role="option" aria-disabled="true" aria-selected="false">No match: only active, ranked names can be compared</li>';
      ul.hidden = false; at = -1; inp.setAttribute('aria-expanded', 'true'); mark(!hits.length ? -1 : q ? 0 : Math.max(0, hits.findIndex(o => o.v === sel.value)));
    };
    const pick = i => { const o = hits[i]; if (!o) return; const changed = o.v !== sel.value; sel.value = o.v; shut(); if (changed) sel.dispatchEvent(new Event('change')); };
    inp.addEventListener('focus', () => inp.select());
    inp.addEventListener('click', () => { if (ul.hidden) open(''); });
    inp.addEventListener('input', () => open(inp.value));
    inp.addEventListener('blur', shut);
    inp.addEventListener('keydown', e => {
      if (e.isComposing || e.keyCode === 229) return; // the key belongs to the input method (Tamil, Hindi…): it confirms or edits a half-typed word
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (ul.hidden) open(''); else if (hits.length) mark((at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length); }
      else if (e.key === 'Enter' && !ul.hidden) { e.preventDefault(); pick(at); }
      else if (e.key === 'Escape' && !ul.hidden) { e.preventDefault(); shut(); inp.select(); }
    });
    ul.addEventListener('pointerdown', e => e.preventDefault()); // keeps the focus, so the list is still open for the click
    ul.addEventListener('mousedown', e => e.preventDefault());
    ul.addEventListener('click', e => { const li = e.target.closest('li'); if (li) pick([...ul.children].indexOf(li)); });
    return shut;
  };

  secs.forEach(sec => {
    const cd = $('[data-cmp-data]', sec), out = $('.cmp-out', sec), stage = $('[data-stage]', sec), say = $('[data-say]', sec), cat = sec.dataset.cmp, one = sec.dataset.one;
    if (!cd || !out) return;
    let D = null; try { D = JSON.parse(cd.textContent); } catch { out.innerHTML = `<p class="cp-err">The comparison data could not be loaded. <a href="${sec.dataset.all}">See the full ranking instead</a>.</p>`; }
    if (!(D?.length > 1)) return;
    const A = $('[data-ca]', sec), B = $('[data-cb]', sec), bySlug = new Map(D.map((r, i) => [r.id, i])), shows = [A, B].map((s, i) => picker(s, `cp-${cat}-${i}`));
    const FILMS = { star: 'Lead films', director: 'Films in SACI RANK', studio: 'Productions' }[one] ?? 'Films';
    const syncUrl = (a, b) => { const u = new URL(location.href); u.searchParams.set('cat', cat); u.searchParams.set('vs', `${a.id},${b.id}`); u.hash = sec.id; history.replaceState(null, '', u); };
    const draw = (push = true) => {
      shows.forEach(f => f());
      const a = D[A.value], b = D[B.value];
      if (!a || !b) return;
      was = [A.value, B.value];
      if (a === b) { out.innerHTML = `<p class="cp-err" role="alert">Pick two different ${one}s to compare.</p>`; return; }
      // SACI RANK: one pooled All India run, so any two industries share the scale.
      const career = [
        row('Success rate', 'Hits ÷ finished films with a verdict', a.hr, b.hr, { show: pct, by: v => `${Math.round(a.hr * 100) === Math.round(b.hr * 100) ? 'under 1' : Math.abs(Math.round(a.hr * 100) - Math.round(b.hr * 100))} pts`, nil: 'No verdict on record', bar: 1, sub: [a.rt ? `${a.hi} of ${a.rt}` : '', b.rt ? `${b.hi} of ${b.rt}` : ''] }),
        row('Hit films', 'Hit, Super Hit or Blockbuster', a.rt ? a.hi : null, b.rt ? b.hi : null, { nil: 'No verdict on record' }),
      ];
      const box = [
        row('₹100 Cr films', one === 'star' ? 'Confirmed worldwide gross of ₹100 Cr or more' : 'Worldwide gross of ₹100 Cr or more', a.gr ? a.c1 : null, b.gr ? b.c1 : null, { nil: 'No sourced gross' }),
        row('Typical box office', 'Median worldwide gross per film', a.md, b.md, { show: cr, nil: 'No sourced gross' }),
        row('Biggest grosser', 'Highest sourced worldwide gross', a.bg, b.bg, { show: cr, nil: 'No sourced gross', sub: [a.bgt, b.bgt] }),
      ];
      const k = a.k, m = b.k; // Tamil career measures: shown only when both have them
      const tamil = !k || !m ? [] : [
        { ...row('Tamil career score', 'Tamil films since 2000, out of 100', k.s, m.s, { show: f1, bar: 100, sub: [`likely ${k.lo}–${k.hi}`, `likely ${m.lo}–${m.hi}`] }), headline: true },
        ...PARTS.map(([l, h], i) => row(l, h, k.c?.[i] ?? null, m.c?.[i] ?? null, { bar: 100, nil: 'Not measured' })),
      ];
      const films = r => `<td>${r.h ? `<a href="${esc(r.h)}#filmography" aria-label="See films: ${esc(r.n)}">See films</a>` : ''}</td>`;
      const film = table('Filmography', 'How much evidence stands behind the measures above.', [
        [FILMS, 'Theatrical, since 2000; recent releases included', a.f, b.f],
        ['With a sourced verdict', 'Finished films with a verdict on record', a.rt, b.rt],
        ['With a sourced gross', 'Films with a worldwide figure on record', a.gr, b.gr],
        ['Industries', 'Languages of these films, most first', a.ls, b.ls],
        ...(k && m ? [['Best-scored film', 'Highest Tamil film score', k.bf, m.bf]] : []),
      ], a, b, `<tr><th scope="row">Full filmography<small>Every film on the profile, not only those counted here</small></th>${films(a)}${films(b)}</tr>`);
      const span = r => r.cy ? `${r.d}–${r.ce}` : '', yrs = v => v == null ? null : years(v);
      const making = one === 'studio' ? [
        ['Portfolio', 'Every released Indian film, in any industry', a.dn || null, b.dn || null],
        ['Years on record', 'First to latest released film', yrs(a.cy), yrs(b.cy), span(a), span(b)],
        ['Last 10 years', 'Films released in that time', a.dn ? a.dr : null, b.dn ? b.dr : null],
        ['Made alone', 'Ranked films with no other studio credited', a.sa == null ? null : pct(a.sa), b.sa == null ? null : pct(b.sa), a.f ? `${a.sn} of ${a.f}` : '', b.f ? `${b.sn} of ${b.f}` : ''],
        ['Industry spread', 'Portfolio films by language', a.im, b.im],
      ] : one !== 'director' ? [] : [
        ['Career length', 'First to latest released film', yrs(a.cy), yrs(b.cy), span(a), span(b)],
        ['Films directed', 'Every released Indian film, in any industry', a.dn || null, b.dn || null],
        ['Last 10 years', 'Films directed in that time', a.dn ? a.dr : null, b.dn ? b.dr : null],
        ['Typical gap', 'Median time between films', a.dt == null ? null : months(a.dt), b.dt == null ? null : months(b.dt)],
      ];
      // Summary: the five measures every pair shares, so one pair reads like any other. The Tamil profile overlaps them (hits, box office)
      // and keeps its own count. A missing value is neither a win nor a loss.
      const counted = [...career, ...box].filter(r => !r.none);
      const wonBy = w => counted.filter(r => r.w === w).length, ties = counted.filter(r => r.t === 'tie').length, na = counted.filter(r => r.t === 'na').length;
      const low = [a, b].filter(r => r.cf === 'Low').map(r => r.n), wa = wonBy('a'), wb = wonBy('b'), V = verdict(a, b, counted), ahead = (r, o) => r.s > o.s && !near(r, o) ? 'win' : '';
      const rest = esc([V.rest, low.length ? `${low.join(' and ')} ${low.length > 1 ? 'have' : 'has'} few sourced films behind the score, so treat the gap as provisional.` : ''].filter(Boolean).join(' '));
      const seg = (n, c) => `<i class="${c}"></i>`.repeat(n);
      const tally = `<div class="cp-tal"><p>${esc(a.n)} <b>${wa}</b></p><span class="cp-seg" aria-hidden="true">${seg(wa, wa > wb ? 'win' : '')}${seg(ties + na, 'nil')}${seg(wb, wb > wa ? 'win' : '')}</span><p><b>${wb}</b> ${esc(b.n)}</p>${ties || na ? `<p class="cp-of">${[ties ? `Level on ${ties}` : '', na ? `${ties ? 'n' : 'N'}o data on one side for ${na}` : ''].filter(Boolean).join(', ')}</p>` : ''}</div>`;
      const num = (r, o) => `<b class="${ahead(r, o)}">${f1(r.s)}<small>${r.cf ? `${esc(r.cf)} confidence` : ''}</small></b>`;
      stage.innerHTML = `${one === 'studio' ? glow(a.bp, b.bp) : glow(a.i, b.i)}${face(a, 'l', one === 'studio')}${face(b, 'r', one === 'studio')}${who(a, 'l', one)}<div class="cp-score"><p>SACI RANK</p><div>${num(a, b)}${num(b, a)}</div></div>${who(b, 'r', one)}`;
      const bar = (r, o, s) => `<span class="${s}"><span>${esc(r.n)}</span><b class="${ahead(r, o)}">${f1(r.s)}</b></span>`;
      out.innerHTML = `<div class="cp-verd"><p class="cp-big"><span>${esc(V.first)}</span></p>${rest ? `<p class="cp-rest">${rest}</p>` : ''}${tally}</div>
<div class="cp-meas"><div class="cp-stick" aria-hidden="true"><div>${bar(a, b, 'l')}${bar(b, a, 'r')}</div></div>
${group('Career performance', 'Verdicts count only after six months, so a new release is never a hit yet.', career, a, b)}
${group('Box-office performance', 'Worldwide gross only, in ₹ crore as sourced. Not adjusted for inflation or market size.', box, a, b, { aside: a.bp || b.bp ? [poster(a), poster(b)] : null })}
${tamil.length ? group('Tamil career profile', 'Six measures of Tamil films since 2000, each out of 100. Counted apart from the summary at the top.', tamil, a, b) : ''}
<div class="cp-two">${making.length ? table(one === 'studio' ? 'Production portfolio' : 'Filmmaking career', 'From catalogue credits, films before 2000 and streaming releases included.', making, a, b) : ''}${film}</div></div>
<details class="cp-how"><summary>How to read these numbers</summary><dl>
<div><dt>SACI RANK</dt><dd>One career score out of 100 on a single scale for every industry. Scores less than a point apart are called almost level.</dd></div>
<div><dt>Confidence</dt><dd>How many sourced films stand behind the score. Low confidence means the score can still move a lot.</dd></div>
<div><dt>Missing figures</dt><dd>A dash means SACI has no sourced figure. It is not zero, and it counts for neither side.</dd></div>
<div><dt>Bars</dt><dd>Both sides of a row share one scale: the full scale for percentages and scores out of 100, the larger of the two values for everything else.</dd></div>
${k || m ? '<div><dt>Tamil career profile</dt><dd>Shown only when both names have enough Tamil films to be measured.</dd></div>' : ''}
<div><dt>Sources</dt><dd>Grosses and verdicts come from published reports. <a href="/sources">See the sources</a> or <a href="/how-it-works#method">how SACI RANK works</a>.</dd></div>
</dl></details>`;
      if (push) { syncUrl(a, b); say.textContent = `${a.n} and ${b.n}. ${V.first}`; }
    };
    const vs = cat === cat0 ? qs.get('vs') : null;
    if (vs) { const [p, q] = vs.split(',').map(s => bySlug.get(s)); if (p != null) { A.value = String(p); B.value = String(q != null && q !== p ? q : p === 0 ? 1 : 0); } }
    // Picking the name already on the other side swaps the pair, so the two are never the same.
    let was = [A.value, B.value];
    [A, B].forEach((s, i) => s.addEventListener('change', () => { if (A.value === B.value) [B, A][i].value = was[i]; draw(); }));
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
  });
})();
