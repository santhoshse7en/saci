// Box-office score page: renders the interactive ranking from /data/starscore.json (built by pipeline/lib/starscore.mjs).
// Window, search, limited-data toggle and colour drive every section; any name opens the score breakdown.
// URL keeps ?w= and ?star= so views can be shared. No dependencies.
(() => {
  const root = document.querySelector('.ss'); if (!root) return;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const KEYS = ['hit_rate', 'hits', 'bo_typical', 'bo_peak', 'recent', 'reach'];
  const fM = v => `${v >= 10 ? v.toFixed(1) : v.toFixed(2)}M`;
  const WIN = { all: 'All time', '5y': 'Last 5 years', '10f': 'Last 10 films' };
  const ERAS = ['Debut before 1990', '1990s', '2000s', '2010 or later'];
  const eraOf = y => !y ? -1 : y < 1990 ? 0 : y < 2000 ? 1 : y < 2010 ? 2 : 3;
  const band = c => c >= 0.5 ? ['h', 'Strong'] : c >= 0.3 ? ['m', 'Moderate'] : ['l', 'Thin'];
  const pct = v => `${Math.round(v * 100)}%`, x2 = v => `${v >= 10 ? v.toFixed(1) : v.toFixed(2)}×`;
  const cr = v => `₹${Math.round(v).toLocaleString('en-IN')} cr`;
  const ord = n => { n = Math.round(n); const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  const DASH = '<span class="muted" title="Not enough data (not zero)">—</span>';

  let D, P, EV = null;
  const st = { win: 'all', lim: false, q: '', col: 'era', metric: 'score', top: 10, sort: ['rank', 1], all: false, sx: 'hits', sy: 'hit_rate', find: '', era: '', ev: '', lv: 'list' };
  const name = id => P[id]?.[0] ?? id, href = id => P[id]?.[1], imgOf = id => P[id]?.[2], debut = id => P[id]?.[3], slug = id => P[id]?.[4];
  const av = (id, cls = 'av') => imgOf(id) ? `<img class="${cls}" src="${esc(imgOf(id))}" alt="" width="48" height="48" loading="lazy" decoding="async">` : `<span class="${cls} av-i" aria-hidden="true">${esc(name(id).split(/\s+/).map(w => w[0]).slice(0, 2).join(''))}</span>`;
  const colour = r => st.col === 'conf' ? `c${band(r.confidence)[0]}` : (e => e < 0 ? 'cn' : `c${e}`)(eraOf(debut(r.id)));
  const nm = r => `<button type="button" class="ss-nm" data-open="${esc(r.id)}">${esc(name(r.id))}</button>${r.rank ? '' : '<span class="lim" title="Too few films with a verdict to rank">Limited</span>'}`;
  const mv = r => {
    if (st.win !== 'all' || !r.rank) return '';
    if (r.prev_rank == null) return '<span class="mv nw" title="Not ranked a year ago">New</span>';
    const d = r.prev_rank - r.rank;
    return d > 0 ? `<span class="mv up" title="Up ${d} since ${D.prev_as_of}">▲${d}</span>` : d < 0 ? `<span class="mv dn" title="Down ${-d} since ${D.prev_as_of}">▼${-d}</span>` : '<span class="mv eq" title="Same rank as a year ago">–</span>';
  };
  const track = (w, cls = '', range) => `<span class="ss-tr ${cls}" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, w)).toFixed(1)}%"></i>${range ? `<u style="left:${range[0]}%;width:${Math.max(0.6, range[1] - range[0]).toFixed(1)}%"></u>` : ''}</span>`;

  // Measures. v: raw value shown; s: sort key (reliability-adjusted percentile for scored KPIs); bar: 0–100.
  const M = {
    score: { l: 'Box-office score', v: r => r.score, f: v => v.toFixed(1), bar: r => r.score, sub: r => `range ${r.low}–${r.high}` },
    hit_rate: { l: 'Success rate', v: r => r.raw.hit_rate, s: r => r.norm.hit_rate, f: pct, bar: r => r.norm.hit_rate, sub: r => `${r.counts.hits} of ${r.counts.rated}` },
    hits: { l: 'Hit films', v: r => r.counts.hits, f: v => v, sub: r => `of ${r.counts.rated} rated` },
    bo_typical: { l: 'Typical box office', v: r => r.raw.bo_typical, s: r => r.norm.bo_typical, f: x2, bar: r => r.norm.bo_typical, sub: r => `${r.counts.grossed} grosses` },
    bo_peak: { l: 'Biggest film', v: r => r.raw.bo_peak, s: r => r.norm.bo_peak, f: x2, bar: r => r.norm.bo_peak, sub: r => r.best ? `${r.best.title}` : '' },
    recent: { l: 'Recent form', v: r => r.raw.recent, s: r => r.norm.recent, f: pct, bar: r => r.norm.recent, sub: r => r.counts.recent_rated ? `${r.counts.recent_hits}/${r.counts.recent_rated} in 5 yrs` : 'no recent verdicts' },
    reach: { l: 'Audience reach', v: r => r.raw.reach, s: r => r.norm.reach, f: fM, bar: r => r.norm.reach, sub: r => r.social?.handle ? `${r.social.handle} · Instagram` : 'Instagram followers' },
    cinema: { l: 'Cinema score', v: r => r.cinema, f: v => v.toFixed(1), bar: r => r.cinema, sub: () => 'Film KPIs only (90% pillar)' },
    films: { l: 'Films as lead', v: r => r.counts.films, f: v => v, sub: r => `${r.counts.rated} with a verdict` },
    blockbusters: { l: 'Blockbusters', v: r => r.counts.blockbusters, f: v => v, sub: () => 'Super Hit or better' },
    total_gross: { l: 'Total reported gross', v: r => r.counts.grossed ? r.counts.total_gross : null, f: cr, sub: r => `${r.counts.grossed} films, not era-adjusted` },
    event_films: { l: 'Event films', v: r => r.counts.grossed ? r.counts.event_films : null, f: v => v, sub: r => `of ${r.counts.grossed} with a reported gross` },
    crore100: { l: '₹100 cr films', v: r => r.counts.grossed ? r.counts.crore100 : null, f: v => v, sub: () => 'reported worldwide gross' },
    busiest: { l: 'Busiest year', v: r => r.counts.busiest_n || null, f: v => v, sub: r => `releases in ${r.counts.busiest_year}` },
    gap: { l: 'Typical gap', v: r => r.counts.gap_months, s: r => r.counts.gap_months == null ? null : -r.counts.gap_months, f: v => `${v} mo`, sub: r => `between ${r.counts.films} releases` },
    span: { l: 'Career span', v: r => r.counts.span_years || null, f: v => `${v} yrs`, sub: r => `${r.counts.films} lead films` },
    confidence: { l: 'Evidence strength', v: r => r.confidence, f: pct, bar: r => r.confidence * 100, sub: r => band(r.confidence)[1] },
  };
  const sortVal = (m, r) => (M[m].s ?? M[m].v)(r);

  const rowsAll = () => D.windows[st.win].rows;
  const ranked = () => rowsAll().filter(r => r.rank);
  const evOk = r => !st.ev || (st.ev === 'h' ? r.confidence >= 0.5 : r.confidence >= 0.3);
  const view = () => { const q = st.q.trim().toLowerCase(); return rowsAll().filter(r => (st.lim || r.rank) && (!q || name(r.id).toLowerCase().includes(q)) && (st.era === '' || eraOf(debut(r.id)) === +st.era) && evOk(r)); };

  // ---------- summary cards ----------
  function cards(rows) {
    const rk = rows.filter(r => r.rank), lim = rowsAll().length - ranked().length, top = rk[0];
    const mostHits = [...rows].sort((a, b) => b.counts.hits - a.counts.hits || (b.score ?? 0) - (a.score ?? 0))[0];
    const big = rows.filter(r => r.raw.bo_peak != null).sort((a, b) => b.raw.bo_peak - a.raw.bo_peak)[0];
    const card = (id, l, val, s1, s2) => `<${id ? `button type="button" data-open="${esc(id)}"` : 'div'} class="ss-card">${id ? av(id) : '<span class="ss-ci" aria-hidden="true">★</span>'}<span><span class="l">${l}</span><b>${val}</b><span class="s">${s1}</span><span class="s2">${s2}</span></span></${id ? 'button' : 'div'}>`;
    $('#ss-cards').innerHTML = card(null, 'Eligible stars', rk.length, `ranked · ${WIN[st.win]}`, `${lim} more with too few rated films`)
      + (top ? card(top.id, 'Highest Box-office score', `${top.score}<small> / 100</small>`, esc(name(top.id)), `likely ${top.low}–${top.high}`) : '')
      + (mostHits ? card(mostHits.id, 'Most hit films', mostHits.counts.hits, esc(name(mostHits.id)), `${pct(mostHits.raw.hit_rate)} of ${mostHits.counts.rated} rated films`) : '')
      + (big ? card(big.id, 'Biggest hit for its era', `${x2(big.raw.bo_peak)}<small> era median</small>`, esc(name(big.id)), `${esc(big.best.title)} (${big.best.year})`) : '');
  }

  // ---------- leaderboard: list or cards, expandable rows ----------
  const RANKBY = ['score', 'cinema', 'reach', 'hit_rate', 'hits', 'bo_typical', 'bo_peak', 'recent', 'confidence', 'films', 'blockbusters', 'event_films', 'crore100', 'total_gross', 'busiest', 'gap', 'span'];
  const evChip = r => { const [c, l] = band(r.confidence); return `<span class="cf c${c}" title="${pct(r.confidence)} of this score rests on the star's own films; the rest leans on the industry average"><i></i>${l}</span>`; };
  const rateTxt = r => r.raw.hit_rate == null ? '—' : pct(r.raw.hit_rate);
  const detail = r => `<div class="lbx-k">${KEYS.map(k => `<div class="lbx-m"><span class="lbx-l"><span class="ssk k-${k}" aria-hidden="true"></span>${M[k].l}</span>${r.norm[k] == null ? '<em>Not enough data</em>' : `${track(r.norm[k], `kk-${k}`)}<b>${ord(r.norm[k])}</b>`}<small>${esc(r.norm[k] == null ? (MISS[k]?.(r) ?? 'Left out, not counted as zero.') : `${M[k].f(M[k].v(r))} · ${RAWD[k](r)}`)}</small></div>`).join('')}</div>
<p class="lbx-f">Percentile among ranked stars · ${r.counts.films} films as lead, ${r.counts.rated} with a verdict, ${r.counts.grossed} with a reported gross · ${r.measures} of ${KEYS.length} measures available</p>
<div class="lbx-a"><button type="button" class="btn btn-soft" data-open="${esc(r.id)}">Full breakdown</button>${href(r.id) ? `<a class="btn btn-soft" href="${esc(href(r.id))}">Profile →</a>` : ''}</div>`;
  function board(rows) {
    const k = st.metric, m = M[k], list = rows.filter(r => m.v(r) != null).sort((a, b) => (sortVal(k, b) - sortVal(k, a)) || ((b.score ?? 0) - (a.score ?? 0)));
    const shown = st.top ? list.slice(0, st.top) : list, extra = !['score', 'hit_rate', 'confidence'].includes(k);
    const pos = (r, i) => k === 'score' ? (r.rank ?? '–') : i + 1;
    $('#ss-lb-sub').textContent = k === 'score' ? `Out of 100, with the likely range. Expand a star to see how they compare on each measure. ${WIN[st.win]}.`
      : KEYS.includes(k) ? `Ranked by ${m.l.toLowerCase()}, adjusted for how many films it rests on. ${WIN[st.win]}.` : `Ranked by ${m.l.toLowerCase()}. Shown for context, not part of the score. ${WIN[st.win]}.`;
    if (st.lv === 'cards') {
      $('#ss-lb').innerHTML = shown.length ? `<ol class="lbc">${shown.map((r, i) => `<li><button type="button" class="lbc-b" data-open="${esc(r.id)}" aria-label="${esc(name(r.id))}, ${r.rank ? `rank ${r.rank}` : 'limited data'}, Box-office score ${r.score}. Open breakdown">
<span class="lbc-top"><span class="lbc-r">#${pos(r, i)}</span>${evChip(r)}</span>${av(r.id, 'av lbc-av')}<span class="lbc-n">${esc(name(r.id))}${r.rank ? '' : '<span class="lim">Limited</span>'}</span>
<span class="lbc-s"><b>${r.score}</b>/100</span>${track(r.score, colour(r), [r.low, r.high])}
<span class="lbc-m"><span><b>${rateTxt(r)}</b>success</span><span><b>${r.counts.hits}</b>hits</span>${extra ? `<span><b>${m.f(m.v(r))}</b>${esc(m.l.toLowerCase())}</span>` : `<span><b>${r.counts.films}</b>films</span>`}</span></button></li>`).join('')}</ol>` : '<p class="muted">No stars match these filters.</p>';
    } else {
      $('#ss-lb').innerHTML = shown.length ? `<div class="lbh${extra ? ' lb-x' : ''}" aria-hidden="true"><span>Rank</span><span>Star</span><span>Box-office score</span><span>Success</span><span>Evidence</span>${extra ? `<span>${esc(m.l)}</span>` : ''}<span></span></div>
<ol class="lbl${extra ? ' lb-x' : ''}">${shown.map((r, i) => { const on = openRows.has(r.id), id = `lbx-${i}`; return `<li class="lbr${on ? ' on' : ''}"><div class="lbr-m">
<span class="ss-rk">#${pos(r, i)}${k === 'score' ? mv(r) : ''}</span>
<span class="lbr-who">${av(r.id)}<span class="lbr-nm">${nm(r)}<small>${debut(r.id) ? `Debut ${debut(r.id)} · ` : ''}${r.counts.films} films</small><small class="lbr-mob">${rateTxt(r)} success · ${band(r.confidence)[1]} evidence</small></span></span>
<span class="lbr-sc"><b>${r.score}</b>${track(r.score, colour(r), [r.low, r.high])}<small>${r.low}–${r.high}</small></span>
<span class="lbr-c">${rateTxt(r)}<small>${r.counts.hits}/${r.counts.rated}</small></span><span class="lbr-c">${evChip(r)}</span>${extra ? `<span class="lbr-c lbr-v">${m.f(m.v(r))}</span>` : ''}
<button type="button" class="lbr-t" data-x="${esc(r.id)}" aria-expanded="${on}" aria-controls="${id}" aria-label="${on ? 'Hide' : 'Show'} details for ${esc(name(r.id))}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></div>
<div class="lbx" id="${id}"${on ? '' : ' hidden'}>${detail(r)}</div></li>`; }).join('')}</ol>` : '<p class="muted">No stars match these filters.</p>';
    }
    $('#ss-legend').innerHTML = st.col === 'conf'
      ? [['h', 'Strong evidence'], ['m', 'Moderate'], ['l', 'Thin']].map(([c, l]) => `<span class="c${c}"><i></i>${l}</span>`).join('')
      : ERAS.map((l, i) => `<span class="c${i}"><i></i>${l}</span>`).join('');
  }
  const openRows = new Set();

  // ---------- duo ----------
  function duo(rows) {
    const mh = [...rows].sort((a, b) => b.counts.hits - a.counts.hits || b.raw.hit_rate - a.raw.hit_rate).slice(0, 5), maxH = mh[0]?.counts.hits || 1;
    $('#mh-n').textContent = `${WIN[st.win]}`;
    $('#ss-mh').innerHTML = mh.map((r, i) => `<li><span class="ss-rk">#${i + 1}</span>${av(r.id)}<span class="t2">${nm(r)}<small>${pct(r.raw.hit_rate)} of ${r.counts.rated} rated films</small></span>${track(100 * r.counts.hits / maxH, colour(r))}<span class="n">${r.counts.hits}</span></li>`).join('');
    const bf = rows.filter(r => r.best).sort((a, b) => b.best.index - a.best.index).slice(0, 5), maxB = bf[0]?.best.index || 1;
    $('#ss-bf').innerHTML = bf.map((r, i) => `<li><span class="ss-rk">#${i + 1}</span>${av(r.id)}<span class="t2">${nm(r)}<small>${esc(r.best.title)} (${r.best.year}) · ${cr(r.best.gross)}</small></span>${track(100 * Math.log2(1 + r.best.index) / Math.log2(1 + maxB), colour(r))}<span class="n">${x2(r.best.index)}</span></li>`).join('') || '<li class="muted">Needs 3+ reported grosses.</li>';
  }

  // ---------- career dimensions: context stats, never part of the score ----------
  const DIMS = {
    scale: ['Era-adjusted and raw scale side by side: an event film grossed at least 3× the typical film of its year; the ₹100 cr club favours recent years.', 'event_films', 'crore100'],
    pace: ['How often a star releases. Busiest year counts lead releases in one calendar year; typical gap is the median time between releases (shorter ranks higher).', 'busiest', 'gap'],
    form: ['Who is hot now, and who lands the very biggest verdicts. Recent form weights each film by how new it is.', 'recent', 'blockbusters'],
    reach: ['Volume and longevity, shown for context only: neither counts toward the Box-office score. Social-media following counts separately as Audience reach (10%); rank by it in the leaderboard.', 'films', 'span'],
  };
  let dim = 'scale';
  function dims(rows) {
    const [sub, ...ks] = DIMS[dim];
    $('#dm-sub').textContent = `${sub} ${WIN[st.win]}.`;
    $('#ss-dims').innerHTML = ks.map(k => {
      const m = M[k], list = rows.filter(r => sortVal(k, r) != null).sort((a, b) => sortVal(k, b) - sortVal(k, a) || (b.score ?? 0) - (a.score ?? 0)).slice(0, 8);
      const top = list.length ? Math.max(...list.map(m.v)) : 1, lo = k === 'gap';
      return `<div class="dm-col"><h3>${m.l}</h3><ol class="ss-mini">${list.map((r, i) => `<li><span class="ss-rk">#${i + 1}</span>${av(r.id)}<span class="t2">${nm(r)}<small>${esc(m.sub(r))}</small></span>${track(lo ? 100 * Math.min(...list.map(m.v)) / m.v(r) : m.bar ? m.bar(r) : 100 * m.v(r) / (top || 1), colour(r))}<span class="n">${m.f(m.v(r))}</span></li>`).join('') || '<li class="muted">Not enough data in this view.</li>'}</ol></div>`;
    }).join('');
  }

  // ---------- scatter ----------
  const AX = { reach: 'Audience reach (Instagram, M)', cinema: 'Cinema score', films: 'Films as lead', hits: 'Hit films', hit_rate: 'Success rate', bo_typical: 'Typical box office (× era)', bo_peak: 'Biggest film (× era)', recent: 'Recent form', score: 'Box-office score', confidence: 'Evidence strength', total_gross: 'Total reported gross (₹ cr)' };
  const LOG = new Set(['bo_typical', 'bo_peak', 'total_gross', 'reach']);
  const axVal = (k, r) => k === 'score' ? r.score : k === 'confidence' ? r.confidence : M[k].v(r);
  const axFmt = (k, v) => ['hit_rate', 'recent', 'confidence'].includes(k) ? pct(v) : LOG.has(k) ? (k === 'total_gross' ? cr(v) : k === 'reach' ? fM(v) : x2(v)) : k === 'score' || k === 'cinema' ? v.toFixed(1) : v;
  function scatter(rows) {
    const pts = rows.map(r => [r, axVal(st.sx, r), axVal(st.sy, r)]).filter(([, x, y]) => x != null && y != null);
    $('#sc-n').textContent = `${pts.length} stars`;
    const W = 960, H = 520, m = { l: 62, r: 24, t: 20, b: 54 };
    const tf = k => LOG.has(k) ? v => Math.log2(Math.max(v, 0.05)) : v => v;
    const dom = (k, vals) => { const t = vals.map(tf(k)); let lo = Math.min(...t), hi = Math.max(...t); if (['hit_rate', 'recent', 'confidence'].includes(k)) { lo = Math.min(lo, 0); hi = Math.max(hi, 1); } if (k === 'score' || k === 'cinema') { lo = 0; hi = 100; } if (lo === hi) { lo -= 1; hi += 1; } const pad = (hi - lo) * 0.05; return [LOG.has(k) || k === 'score' || k === 'cinema' || ['hit_rate', 'recent', 'confidence'].includes(k) ? lo : Math.max(0, lo - pad), hi + pad]; };
    const [x0, x1] = dom(st.sx, pts.map(p => p[1])), [y0, y1] = dom(st.sy, pts.map(p => p[2]));
    const X = v => m.l + (tf(st.sx)(v) - x0) / (x1 - x0) * (W - m.l - m.r), Y = v => H - m.b - (tf(st.sy)(v) - y0) / (y1 - y0) * (H - m.t - m.b);
    const ticks = (k, a, b) => { const out = []; if (LOG.has(k)) { for (let e = Math.ceil(a); e <= Math.floor(b); e++) out.push(2 ** e); } else { const span = b - a, step = [1, 2, 5, 10, 20, 25, 50, 100].map(s => ['hit_rate', 'recent', 'confidence'].includes(k) ? s / 100 : s).find(s => span / s <= 6) ?? span / 5; for (let v = Math.ceil(a / step) * step; v <= b + 1e-9; v += step) out.push(+v.toFixed(4)); } return out; };
    const med = (k, vals) => { const s = [...vals].sort((a, b) => a - b); const c = s.length; return c ? (c % 2 ? s[(c - 1) / 2] : (s[c / 2 - 1] + s[c / 2]) / 2) : null; };
    const mx = med(st.sx, pts.map(p => p[1])), my = med(st.sy, pts.map(p => p[2]));
    const q = st.find.trim().toLowerCase(), hit = r => q && name(r.id).toLowerCase().includes(q);
    const grid = ticks(st.sx, x0, x1).map(v => `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}"/><text x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${axFmt(st.sx, v)}</text>`).join('')
      + ticks(st.sy, y0, y1).map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${axFmt(st.sy, v)}</text>`).join('');
    const dots = pts.sort((a, b) => (a[0].score ?? 0) - (b[0].score ?? 0)).map(([r, x, y]) => {
      const cx = X(x), cy = Y(y), R = r.rank ? 13 : 9, im = imgOf(r.id);
      const face = im ? `<image href="${esc(im)}" x="${(cx - R).toFixed(1)}" y="${(cy - R).toFixed(1)}" width="${2 * R}" height="${2 * R}" clip-path="url(#ss-clip)" preserveAspectRatio="xMidYMid slice"/>`
        : `<text class="ini" x="${cx.toFixed(1)}" y="${(cy + 3).toFixed(1)}" text-anchor="middle">${esc(name(r.id).split(/\s+/).map(w => w[0]).slice(0, 2).join(''))}</text>`;
      return `<g class="dot ${colour(r)}${hit(r) ? ' hl' : ''}" tabindex="0" role="button" data-open="${esc(r.id)}" data-tip="${esc(`${name(r.id)}${r.rank ? ` · #${r.rank}` : ' · limited data'} · Box-office score ${r.score}<br>${AX[st.sx]}: ${axFmt(st.sx, x)}<br>${AX[st.sy]}: ${axFmt(st.sy, y)}`)}" aria-label="${esc(`${name(r.id)}: ${AX[st.sx]} ${axFmt(st.sx, x)}, ${AX[st.sy]} ${axFmt(st.sy, y)}. Open breakdown`)}">
<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${R + 2.5}"/>${face}</g>`; }).join('');
    $('#ss-plot').classList.toggle('dim', !!q && pts.some(([r]) => hit(r)));
    $('#ss-plot').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Scatter plot of ${AX[st.sy]} against ${AX[st.sx]} for ${pts.length} stars">
<defs><clipPath id="ss-clip" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath></defs><g class="grid">${grid}</g><g class="med">${mx != null ? `<line x1="${X(mx)}" x2="${X(mx)}" y1="${m.t}" y2="${H - m.b}"/>` : ''}${my != null ? `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(my)}" y2="${Y(my)}"/><text x="${W - m.r}" y="${Y(my) - 6}" text-anchor="end">median</text>` : ''}</g>
<text class="better" x="${W - m.r}" y="${m.t + 4}" text-anchor="end">Better ↗</text>
<text class="ax" x="${(m.l + W - m.r) / 2}" y="${H - 10}" text-anchor="middle">${AX[st.sx]}${LOG.has(st.sx) ? ' (log scale)' : ''} →</text><text class="ax" transform="translate(16 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${AX[st.sy]}${LOG.has(st.sy) ? ' (log scale)' : ''} →</text>
${dots}</svg>`;
  }

  // ---------- table ----------
  const COLS = [
    ['rank', '#', r => r.rank ?? Infinity, r => `<span class="rkc">${r.rank ?? '–'}${mv(r)}</span>`, 1],
    ['name', 'Star', r => name(r.id), r => `<span class="who">${av(r.id)}${nm(r)}</span>`, 0, 'nm'],
    ['score', 'Box-office score', r => r.score, r => `<span class="sco"><span><b>${r.score}</b><br><span class="muted small">${r.low}–${r.high}</span></span>${track(r.score, colour(r), [r.low, r.high])}</span>`, -1],
    ['films', 'Films', r => r.counts.films, null, -1, '', 'Lead and co-lead films in the window'],
    ['rated', 'Rated', r => r.counts.rated, null, -1, '', 'Films with a verdict'],
    ['hits', 'Hits', r => r.counts.hits, null, -1],
    ['hit_rate', 'Success', r => r.raw.hit_rate, r => r.raw.hit_rate == null ? DASH : pct(r.raw.hit_rate), -1, '', 'Hits ÷ rated films (raw)'],
    ['blockbusters', 'Blockbusters', r => r.counts.blockbusters, null, -1, '', 'Super Hit or Blockbuster verdicts'],
    ['bo_typical', 'Typical BO', r => r.raw.bo_typical, r => r.raw.bo_typical == null ? DASH : x2(r.raw.bo_typical), -1, '', 'Median film gross ÷ median gross of its era (needs 3 grosses)'],
    ['bo_peak', 'Biggest film', r => r.raw.bo_peak, r => r.raw.bo_peak == null ? DASH : `<span title="${esc(r.best.title)} (${r.best.year}), ${cr(r.best.gross)}">${x2(r.raw.bo_peak)}</span>`, -1, '', 'Best film gross ÷ era median'],
    ['event_films', 'Event films', r => r.counts.grossed ? r.counts.event_films : null, r => r.counts.grossed ? r.counts.event_films : DASH, -1, '', 'Films that grossed 3× the era median'],
    ['busiest', 'Most in a year', r => r.counts.busiest_n, r => `<span title="${r.counts.busiest_year}">${r.counts.busiest_n}</span>`, -1, '', 'Most lead releases in one calendar year'],
    ['recent', 'Recent form', r => r.raw.recent, r => r.raw.recent == null ? DASH : pct(r.raw.recent), -1, '', 'Time-weighted hit share'],
    ['cinema', 'Cinema', r => r.cinema, r => r.cinema == null ? DASH : r.cinema.toFixed(1), -1, '', 'Score from the five film KPIs alone (the 90% cinema pillar)'],
    ['reach', 'Reach', r => r.raw.reach, r => r.raw.reach == null ? DASH : `<span title="${esc(r.social?.handle ?? '')}${r.social?.flag ? ' · unverified or flagged account' : ''}">${fM(r.raw.reach)}${r.social?.flag ? '*' : ''}</span>`, -1, '', 'Instagram followers (millions). 10% of the score as a percentile; blank = no verified figure, left out'],
    ['total_gross', 'Reported gross', r => r.counts.grossed ? r.counts.total_gross : null, r => r.counts.grossed ? cr(r.counts.total_gross) : DASH, -1, '', 'Sum of reported worldwide grosses, not era-adjusted'],
    ['confidence', 'Evidence', r => r.confidence, r => { const [c, l] = band(r.confidence); return `<span class="cf c${c}" title="${pct(r.confidence)} of the score rests on this star's own data"><i></i>${l}</span>`; }, -1],
  ];
  function table(rows) {
    const [key, dir] = st.sort, col = COLS.find(c => c[0] === key);
    const sorted = [...rows].sort((a, b) => { const va = col[2](a), vb = col[2](b); if (va == null && vb == null) return 0; if (va == null) return 1; if (vb == null) return -1; return (typeof va === 'string' ? va.localeCompare(vb) : va - vb) * dir || (a.rank ?? 1e9) - (b.rank ?? 1e9); });
    const shown = st.all ? sorted : sorted.slice(0, 25);
    $('#ss-table').innerHTML = `<div class="tw"><table class="t ss-t"><caption class="sr">${WIN[st.win]} Box-office score table, sorted by ${col[1]}</caption><thead><tr>${COLS.map(([k, l, , , , cls, t]) => `<th class="${k === 'name' ? '' : 'num'}${k === key ? ' on' : ''}" ${k === key ? `aria-sort="${dir > 0 ? 'ascending' : 'descending'}"` : ''}${t ? ` title="${esc(t)}"` : ''}><button type="button" data-sort="${k}">${l}</button></th>`).join('')}</tr></thead>
<tbody>${shown.map(r => `<tr${r.rank ? '' : ' class="lim-row"'}>${COLS.map(([k, , v, h, , cls]) => `<td class="${k === 'name' ? cls : 'num'}">${h ? h(r) : (v(r) ?? DASH)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    $$('#ss-table thead th').forEach(th => { if (!th.hasAttribute('aria-sort')) th.removeAttribute('aria-sort'); });
    const more = $('#ss-more'); more.hidden = sorted.length <= 25; more.textContent = st.all ? 'Show top 25' : `Show all ${sorted.length}`;
  }
  function csv() {
    const rows = view(), head = ['rank', 'prev_rank', 'name', 'star_score', 'low', 'high', 'films', 'rated', 'hits', 'blockbusters', 'success_rate', 'typical_bo_x_era', 'biggest_film_x_era', 'biggest_film', 'recent_form', 'total_reported_gross_cr', 'event_films', 'crore100_films', 'busiest_year', 'busiest_year_films', 'typical_gap_months', 'span_years', 'instagram_followers_m', 'cinema_score', ...KEYS.map(k => `pct_${k}`), ...KEYS.map(k => `points_${k}`), 'measures_available', 'data_completeness', 'evidence_strength'];
    const q = v => v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
    const lines = rows.map(r => [r.rank, r.prev_rank, name(r.id), r.score, r.low, r.high, r.counts.films, r.counts.rated, r.counts.hits, r.counts.blockbusters, r.raw.hit_rate, r.raw.bo_typical, r.raw.bo_peak, r.best?.title, r.raw.recent, r.counts.grossed ? r.counts.total_gross : null, r.counts.grossed ? r.counts.event_films : null, r.counts.grossed ? r.counts.crore100 : null, r.counts.busiest_year, r.counts.busiest_n, r.counts.gap_months, r.counts.span_years, r.raw.reach, r.cinema, ...KEYS.map(k => r.norm[k]), ...KEYS.map(k => r.contrib?.[k]), r.measures, r.completeness, r.confidence].map(q).join(','));
    const blob = new Blob([`# Box-office score ${D.version}, ${WIN[st.win]}, as of ${D.as_of}. Empty = not enough data (not zero).\n${head.join(',')}\n${lines.join('\n')}\n`], { type: 'text/csv' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `star-score-${st.win}-${D.as_of}.csv` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- breakdown dialog ----------
  const dlg = $('#ss-dlg');
  const RAWD = {
    hit_rate: r => `${r.counts.hits} hits of ${r.counts.rated} rated films`,
    hits: r => `${r.counts.rated} films with a verdict, ${r.counts.blockbusters} blockbuster${r.counts.blockbusters === 1 ? '' : 's'}`,
    bo_typical: r => `Median of ${r.counts.grossed} reported grosses vs their era`,
    bo_peak: r => r.best ? `${r.best.title} (${r.best.year}), ${cr(r.best.gross)}` : '',
    reach: r => `${r.social?.handle ?? 'Instagram'}${r.social?.flag ? ' (unverified or flagged: counts at reduced confidence)' : ' (verified)'}, snapshot ${r.social?.snapshot ?? '—'}`,
    recent: r => r.counts.recent_rated ? `${r.counts.recent_hits} hits in ${r.counts.recent_rated} rated films in the last 5 years` : 'No rated film in the last 5 years: scored at the industry average',
  };
  const MISS = { reach: () => 'No verified Instagram figure in the social snapshot: scored on cinema alone.', bo_typical: r => `Needs ${D.params.min_gross} films with a reported gross (has ${r.counts.grossed}).`, bo_peak: r => `Needs ${D.params.min_gross} films with a reported gross (has ${r.counts.grossed}).` };
  // Final weighted calculation: every KPI's source, percentile, weight before and after rebalancing, and points.
  function calc(r) {
    const W = D.weights, have = KEYS.filter(k => r.norm[k] != null), wsum = have.reduce((a, k) => a + W[k], 0);
    const pts = k => r.contrib?.[k] ?? W[k] * r.norm[k] / wsum, total = have.reduce((a, k) => a + pts(k), 0);
    const pill = p => D.pillars[p].filter(k => r.norm[k] != null);
    const rows = KEYS.map(k => { const h = r.norm[k] != null; return `<tr class="${h ? '' : 'miss'}"><th scope="row"><span class="ssk k-${k}" aria-hidden="true"></span>${esc(M[k].l)}<small>${esc(D.kpis[k].pillar)}</small></th>
<td>${h ? `${esc(M[k].f(M[k].v(r)))}<small>${esc(RAWD[k](r))}</small>` : `<em>Excluded</em><small>${esc(MISS[k]?.(r) ?? 'No data.')}</small>`}</td>
<td class="num">${h ? r.norm[k].toFixed(1) : DASH}</td><td class="num">${pct(W[k])}</td><td class="num">${h ? `${(100 * W[k] / wsum).toFixed(1)}%` : '<s>0%</s>'}</td><td class="num">${h ? `<b>${pts(k).toFixed(1)}</b>` : DASH}</td></tr>`; }).join('');
    return `<section class="dl-sec dl-calc"><h3>How the score is calculated</h3>
<p class="small muted">Each KPI becomes a percentile (0–100) among ranked stars, after small samples are pulled toward the industry average. Points = percentile × weight ÷ ${pct(wsum)} (the weight of the KPIs with data), so missing KPIs are left out and the rest rebalanced, never counted as zero.</p>
<div class="tw"><table class="t ss-calc"><thead><tr><th scope="col">KPI</th><th scope="col">Source data</th><th scope="col" class="num">Percentile</th><th scope="col" class="num">Weight</th><th scope="col" class="num">Rebalanced</th><th scope="col" class="num">Points</th></tr></thead>
<tbody>${rows}</tbody><tfoot><tr><th scope="row" colspan="5">Box-office score = sum of points${Math.abs(total - r.score) >= 0.05 ? ' (points are rounded)' : ''}</th><td class="num"><b>${r.score}</b></td></tr></tfoot></table></div>
<div class="dl-pil"><div><b>${r.cinema ?? '—'}</b><span>Cinema score · ${pill('cinema').length} of ${D.pillars.cinema.length} film KPIs</span></div><div><b>${r.audience ?? '—'}</b><span>Audience score · ${r.audience == null ? 'no verified figure' : 'reach percentile'}</span></div><div><b>${pct(r.completeness ?? wsum)}</b><span>of the weight has data</span></div><div><b>${pct(r.confidence)}</b><span>confidence (${band(r.confidence)[1].toLowerCase()})</span></div></div>
<p class="small muted">Confidence = Σ weight × reliability: how much of the score rests on this star's own films and a verified account rather than on the industry average. Range ${r.low}–${r.high} is the 5th–95th percentile of 200 fixed resamples of the star's films.${r.score_fans != null ? ` With fans' votes (${pct(D.params.fan_weight)}, optional): ${r.score_fans}; the official rank never uses them.` : ''}</p></section>`;
  }
  function explain(r) {
    const rk = ranked(), medScore = rk.length ? [...rk].sort((a, b) => a.score - b.score)[rk.length >> 1].score : null;
    const have = KEYS.filter(k => r.norm[k] != null), miss = KEYS.filter(k => r.norm[k] == null);
    const strong = [...have].sort((a, b) => r.norm[b] - r.norm[a])[0], weak = [...have].sort((a, b) => r.norm[a] - r.norm[b])[0];
    const [bc, bl] = band(r.confidence);
    const kc = KEYS.map(k => {
      const has = r.norm[k] != null;
      return `<article class="kc${has ? '' : ' miss'}" style="--kc:var(--k-${k})"><div class="kc-h"><b>${esc(M[k].l)}</b><span>${esc(D.kpis[k].pillar)}</span></div>
<div class="kc-raw">${has ? M[k].f(M[k].v(r)) : '—'} ${has && (k === 'bo_typical' || k === 'bo_peak') ? '<small>era median</small>' : ''}</div><p class="kc-d">${esc(has ? RAWD[k](r) : (MISS[k]?.(r) ?? 'No data.'))}</p>
${has ? `${track(r.norm[k])}<div class="kc-n"><span>Better than ${Math.round(r.norm[k])}% of ranked stars</span></div>
<p class="kc-o">Rests ${pct(r.reliability[k])} on this star's own films</p>`
        : '<div class="kc-n"><span>Left out, not counted as zero. The score uses the other measures.</span></div>'}</article>`;
    }).join('');
    const vsMed = medScore != null && r.rank ? ` ${Math.abs(r.score - medScore).toFixed(1)} points ${r.score >= medScore ? 'above' : 'below'} the median ranked star (${medScore}).` : '';
    const missTxt = miss.length ? ` ${miss.map(k => M[k].l).join(' and ')} ${miss.length > 1 ? 'are' : 'is'} left out for lack of data, not counted as zero.` : '';
    return `<header class="dl-h">${av(r.id)}<div><p class="eyebrow">${WIN[st.win]} · Box-office score</p><h2 id="dl-h">${esc(name(r.id))}</h2>
<div class="dl-meta">${r.rank ? `<span class="chip">#${r.rank} of ${rk.length} ${mv(r)}</span>` : `<span class="chip">Not ranked: needs ${st.win === 'all' ? D.params.min_rated : D.params.window_min_rated[st.win]} rated films (has ${r.counts.rated})</span>`}<span class="chip cf c${bc}"><i></i>${bl} evidence · ${pct(r.confidence)} own data</span><span class="chip">${r.counts.films} films as lead · ${r.counts.rated} rated</span></div></div>
<div class="dl-sc"><b>${r.score}</b><span>out of 100 · likely ${r.low}–${r.high}</span></div></header>
<div class="dl-ev"><div><b>${r.measures} of ${KEYS.length}</b><span>measures with data</span></div><div><b>${r.counts.rated} of ${r.counts.films}</b><span>films with a verdict</span></div><div><b>${r.counts.grossed}</b><span>films with a reported gross</span></div><div><b>${pct(r.confidence)}</b><span>rests on own films (${bl.toLowerCase()})</span></div></div>
<p class="small muted">Each measure is a percentile among ranked stars. Stars with few films are pulled toward the industry average, so the confidence figure shows how much of the score is the star's own record. Missing measures are left out, never counted as zero.</p>
<p class="dl-ins">${strong ? `Strongest: <b>${esc(M[strong].l)}</b> (${ord(r.norm[strong])} percentile). ` : ''}${weak && weak !== strong ? `Weakest: <b>${esc(M[weak].l)}</b> (${ord(r.norm[weak])}).` : ''}${vsMed}${missTxt}</p>
<div class="dl-k">${kc}</div>
${calc(r)}
<section class="dl-sec"><h3>Films behind the score</h3><div class="dl-films" id="dl-films"><p class="muted">Loading films…</p></div></section>
<div class="dl-foot">${href(r.id) ? `<a class="btn btn-gold" href="${esc(href(r.id))}">Open full profile →</a>` : ''}</div>`;
  }
  async function films(r) {
    const box = $('#dl-films');
    try {
      EV ??= await fetch('/data/starscore-films.json').then(x => { if (!x.ok) throw new Error(x.status); return x.json(); });
      let list = EV[r.id] ?? [];
      if (st.win === '10f') list = list.slice(0, 10);
      if (st.win === '5y') { const cut = `${Number(D.as_of.slice(0, 4)) - 5}`; list = list.filter(f => String(f[2]) >= cut); }
      const sc = n => list.filter(f => f[7] === n).length;
      box.innerHTML = list.length ? `<p class="dl-src"><span class="badge b-ok">${sc('verified')} verified</span><span class="badge b-src">${sc('sourced')} sourced</span><span class="badge b-warn">${sc('disputed')} disputed</span><span class="badge b-none">${list.filter(f => !f[3]).length} no verdict yet</span></p>` +  `<div class="tw"><table class="t"><thead><tr><th class="num">Year</th><th>Film</th><th>Verdict</th><th class="num">Gross</th><th class="num" title="Gross ÷ median gross of its era">vs era</th></tr></thead><tbody>${list.map(([s, t, y, v, g, ix, prov, vs]) =>
        `<tr><td class="num">${y}</td><td><a href="/movie/${esc(s)}">${esc(t)}</a>${prov ? ' <span class="lim" title="Released in the last 6 months; not scored yet">Running</span>' : ''}</td><td>${v ? `<span class="v v-${esc(v.toLowerCase().replace(/\s+/g, '-'))}">${esc(v)}</span> <span class="badge b-${vs === 'verified' ? 'ok' : vs === 'disputed' ? 'warn' : 'src'}" title="${vs === 'verified' ? 'Checked by an editor against a trade or press report' : vs === 'disputed' ? 'Sources disagree; counts for less' : 'From cited Wikipedia/Wikidata text, not yet editor-verified'}">${vs === 'verified' ? 'Verified' : vs === 'disputed' ? 'Disputed' : 'Sourced'}</span>` : DASH}</td><td class="num">${g ? cr(g) : DASH}</td><td class="num">${ix ? x2(ix) : DASH}</td></tr>`).join('')}</tbody></table></div><p class="small muted">"—" means no sourced figure yet. Those films are left out of the KPIs, never counted as flops or zero.</p>` : '<p class="muted">No films.</p>';
    } catch { box.innerHTML = '<p class="muted">Could not load the film list.</p>'; }
  }
  let opener = null;
  function open(id) {
    const r = rowsAll().find(x => x.id === id) ?? D.windows.all.rows.find(x => x.id === id); if (!r) return;
    opener = document.activeElement;
    $('#ss-dl').innerHTML = explain(r); films(r);
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    const u = new URL(location.href); u.searchParams.set('star', slug(id)); history.replaceState(null, '', u);
  }
  dlg.addEventListener('close', () => { const u = new URL(location.href); u.searchParams.delete('star'); history.replaceState(null, '', u); opener?.focus?.(); });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  $('#ss-close').addEventListener('click', () => dlg.close());

  // ---------- tooltips ----------
  const tip = $('#ss-tip');
  // Fixed like the site-wide chart tooltip (style.css .tip-fixed): above the dot, flipped below it under the sticky header, kept inside the window.
  tip.classList.add('tip-fixed');
  const showTip = el => { const b = el.getBoundingClientRect(); tip.innerHTML = el.dataset.tip; tip.hidden = false; const w = tip.offsetWidth, h = tip.offsetHeight, below = b.top - h - 14 < 72;
    tip.classList.toggle('below', below); tip.style.left = `${Math.min(Math.max(b.left + b.width / 2, w / 2 + 8), innerWidth - w / 2 - 8)}px`; tip.style.top = `${below ? b.bottom + 8 : b.top}px`; };
  addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
  document.body.append(tip);
  $('#ss-plot').addEventListener('pointerover', e => { const g = e.target.closest('.dot'); if (g) showTip(g); });
  $('#ss-plot').addEventListener('pointerout', e => { if (e.target.closest('.dot')) tip.hidden = true; });
  $('#ss-plot').addEventListener('focusin', e => { const g = e.target.closest('.dot'); if (g) showTip(g); });
  $('#ss-plot').addEventListener('focusout', () => { tip.hidden = true; });
  $('#ss-plot').addEventListener('keydown', e => { const g = e.target.closest('.dot'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tip.hidden = true; open(g.dataset.open); } });

  // ---------- render + events ----------
  function render() {
    const rows = view();
    $('#ss-count').textContent = `${rows.length} star${rows.length === 1 ? '' : 's'} shown · ${ranked().length} ranked`;
    cards(rows); board(rows); duo(rows); dims(rows); scatter(rows); table(rows);
    $('#ss-names').innerHTML = rows.map(r => `<option value="${esc(name(r.id))}">`).join('');
  }
  function filtersChanged() { const n = (st.era !== '') + (st.ev !== '') + st.lim, b = $('#ss-fn'); b.hidden = !n; b.textContent = n; render(); }
  const press = (sel, attr, val) => $$(sel).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[attr] === String(val))));
  function setWin(w) { st.win = w; press('[data-win]', 'win', w); const u = new URL(location.href); if (w === 'all') u.searchParams.delete('w'); else u.searchParams.set('w', w); history.replaceState(null, '', u); render(); }

  root.addEventListener('click', e => {
    const t = e.target.closest('button, [data-open]'); if (!t) return;
    if (t.dataset.open) { open(t.dataset.open); return; }
    if (t.dataset.win) setWin(t.dataset.win);
    else if (t.dataset.dim) { dim = t.dataset.dim; press('[data-dim]', 'dim', dim); dims(view()); }
    else if (t.dataset.col) { st.col = t.dataset.col; press('[data-col]', 'col', st.col); render(); }
    else if (t.dataset.top) { st.top = +t.dataset.top; press('[data-top]', 'top', st.top); board(view()); }
    else if (t.dataset.view) { st.lv = t.dataset.view; press('[data-view]', 'view', st.lv); board(view()); }
    else if (t.dataset.x) { const id = t.dataset.x, on = !openRows.has(id); on ? openRows.add(id) : openRows.delete(id); t.setAttribute('aria-expanded', on); t.setAttribute('aria-label', `${on ? 'Hide' : 'Show'} details for ${name(id)}`); t.closest('.lbr').classList.toggle('on', on); $(`#${t.getAttribute('aria-controls')}`).hidden = !on; }
    else if (t.id === 'ss-fbtn') { const on = t.getAttribute('aria-expanded') !== 'true'; t.setAttribute('aria-expanded', on); $('#ss-adv').hidden = !on; }
    else if (t.id === 'ss-reset') { Object.assign(st, { era: '', ev: '', lim: false, col: 'era', lv: 'list' }); $('#ss-era').value = '';  $('#ss-lim').checked = false; press('[data-col]', 'col', 'era'); press('[data-view]', 'view', 'list'); filtersChanged(); }
    else if (t.dataset.sort) { const k = t.dataset.sort, c = COLS.find(x => x[0] === k); st.sort = st.sort[0] === k ? [k, -st.sort[1]] : [k, c[4] || 1]; table(view()); $(`#ss-table [data-sort="${k}"]`)?.focus(); }
    else if (t.id === 'ss-more') { st.all = !st.all; table(view()); }
    else if (t.id === 'ss-csv') csv();
    else if (t.id === 'ss-swap') { [st.sx, st.sy] = [st.sy, st.sx]; $('#ss-x').value = st.sx; $('#ss-y').value = st.sy; scatter(view()); }
  });
  $('#ss-dlg').addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (o) open(o.dataset.open);
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'ss-lim') { st.lim = t.checked; filtersChanged(); }
    else if (t.id === 'ss-era') { st.era = t.value; filtersChanged(); }
    else if (t.id === 'ss-ev') { st.ev = t.value; filtersChanged(); }
    else if (t.id === 'ss-rankby') { st.metric = t.value; board(view()); }
    else if (t.id === 'ss-x') { st.sx = t.value; scatter(view()); }
    else if (t.id === 'ss-y') { st.sy = t.value; scatter(view()); }
  });
  let qt; $('#ss-q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value; render(); }, 120); });
  $('#ss-find').addEventListener('input', e => { st.find = e.target.value; scatter(view()); });

  // ---------- boot ----------
  fetch('/data/starscore.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(data => {
    D = data; P = data.people;
    const u = new URL(location.href), bySlug = s => Object.keys(P).find(id => P[id][4] === s);
    if (WIN[u.searchParams.get('w')]) st.win = u.searchParams.get('w');
    press('[data-win]', 'win', st.win);
    const axOpts = Object.entries(AX).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
    $('#ss-x').innerHTML = axOpts; $('#ss-y').innerHTML = axOpts; $('#ss-x').value = st.sx; $('#ss-y').value = st.sy;
    $('#ss-rankby').innerHTML = RANKBY.map(k => `<option value="${k}">${M[k].l}</option>`).join('');
    render();
    const s = bySlug(u.searchParams.get('star')); if (s) open(s);
  }).catch(() => { $('#ss-cards').innerHTML = '<p class="note">The interactive ranking could not load. The full table below still works.</p>'; });
})();
