// One movie page for every film: SACI Tamil pages and list-record pages (pipeline/12_site.mjs, loaded with node:vm)
// and catalogue pages (site/assets/catalog.js, in the browser). Same sections in the same order everywhere. A section
// with no data is left out and named in one line at the end (noneYet), except the ranking and the lists: a film outside those lacks nothing.
// A field with no value has no row; the box office names its missing figures in one line. No other placeholder text.
// Callers pass a model of plain values; strings ending in `Html` (and box/details values) are trusted markup.
(g => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // Priority order: SACI's own reading first, then the figures, verdict and ranking, then credits, release facts, and source material last.
  const SECTIONS = [['summary', 'SACI analysis', 'SACI summary'], ['boxoffice', 'Business', 'Box office performance'], ['verdict', 'Business', 'Commercial verdict'],
    ['ranking', 'SACI analysis', 'SACI film ranking'], ['cast', 'People', 'Cast'], ['crew', 'People', 'Crew'], ['production', 'Companies', 'Production'], ['details', 'Release', 'Details'],
    ['accolades', 'Recognition', 'Accolades'], ['source', 'Source material', 'Synopsis and background'], ['lists', 'Research', 'In box-office lists']];
  // Shown only on films with editor-sourced facts, right after the section named here; never named as missing.
  const FUN = ['funfacts', 'Behind the scenes', 'Fun facts'], FUN_AFTER = 'accolades';
  // What the team brought in (lib/decisionpage.mjs): only on researched films with earlier verdicts to read, after the ranking.
  const GOING = ['going-in', 'Decision intelligence', 'What the team brought in'], GOING_AFTER = 'ranking';
  // Field rows: every film shows its labels in the same order, and only those with a value.
  const BOX = ['Worldwide gross', 'Budget', 'India gross', 'Overseas gross', 'Opening day (worldwide)'];
  const BOX_SUB = { 'India gross': ['Tamil Nadu gross'] }; // shown only with data, under the figure it is part of
  const boxLabels = (box = {}) => BOX.flatMap(k => [k, ...(BOX_SUB[k] ?? []).filter(x => box[x] != null && box[x] !== '')]);
  const DETAILS = ['Release date', 'Runtime', 'Genres', 'Certification', 'Original language', 'Spoken languages', 'Production countries', 'Release type', 'Status', 'Industry'];
  const CREW = ['Director', 'Writer', 'Producer', 'Music', 'Cinematography', 'Editing'];
  const initials = n => esc(String(n ?? '?').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?');
  const sec = (id, eyebrow, h, body, sub) => `<section class="pf-sec mv-sec" id="${id}" aria-labelledby="${id}-h"><div class="pf-hd"><div><p class="eyebrow">${eyebrow}</p><h2 id="${id}-h">${h}</h2></div>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${body}</section>`;
  const noneYet = l => l.length ? `<p class="mv-none">Not on record yet: ${l.map(h => /^SACI/.test(h) ? h : h[0].toLowerCase() + h.slice(1)).join(', ')}.</p>` : '';
  // Label rows; extra labels the caller has data for follow the fixed ones. Values are markup; a missing value has no row.
  const has = v => v != null && v !== '';
  const kv = (labels, vals = {}, text) => { const l = [...labels, ...Object.keys(vals).filter(k => !labels.includes(k))].filter(k => has(vals[k]));
    return l.length ? `<table class="kv mv-kv"><tbody>${l.map(k => `<tr><th scope="row">${k}</th><td>${text ? esc(vals[k]) : vals[k]}</td></tr>`).join('')}</tbody></table>` : ''; };
  // ISO codes to English names (TMDB gives 'hi', 'IN'); an unknown code is shown as given.
  const names = type => { let d = null; try { d = new Intl.DisplayNames(['en'], { type }); } catch {} return c => { try { return (c && d?.of(c)) || c || ''; } catch { return c; } }; };
  const lang = names('language'), country = names('region');
  const av = (src, n, sq) => src ? `<img${sq ? ' class="sq"' : ''} src="${esc(src)}" alt="" width="64" height="64" loading="lazy" decoding="async">` : `<span class="tm-av${sq ? ' sq' : ''}" aria-hidden="true">${initials(n)}</span>`;
  // People and companies: { img, n, href, sub }.
  const people = (l, sq) => `<ul class="tm-cast">${l.map(c => `<li>${av(c.img, c.n, sq)}<span><b>${c.href ? `<a href="${esc(c.href)}">${esc(c.n)}</a>` : esc(c.n)}</b>${c.vf ? ' <span class="badge b-ok" title="Credit confirmed by TMDB and Wikipedia">Confirmed</span>' : ''}${c.sub ? `<small>${esc(c.sub)}</small>` : ''}</span></li>`).join('')}</ul>`;
  const castBody = l => !l.length ? '' : people(l.slice(0, 30)) + (l.length > 30 ? `<details class="more-rows"><summary>${l.length - 30} more credited</summary>${people(l.slice(30))}</details>` : '');
  const wkSrc = () => ''; // source credits live on /sources
  // Source material: TMDB synopsis as a labelled excerpt; the Wikipedia overview, critical response and plot collapsed, attributed and licensed.
  const LIC = 'Text from the English Wikipedia article, licensed <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license nofollow noopener">CC BY-SA 4.0</a>. Article credits are listed on the <a href="/sources">Sources page</a>.';
  const about = w => !w || !(w.s?.length || w.r || w.p) ? '' : `<details class="more-rows mv-wk"><summary>Excerpt from Wikipedia</summary><div class="tm-ov wk-ov">${(w.s || []).map(p => `<p>${esc(p)}</p>`).join('')}${w.r ? `<p><b>Critical response.</b> ${esc(w.r)}</p>` : ''}${w.p ? `<h3 class="mv-h3">Plot</h3>${w.p.split(/\n\n/).map(p => `<p>${esc(p)}</p>`).join('')}` : ''}<p class="small muted">${LIC}</p></div></details>`;
  const ord = n => { const v = n % 100; return n + (v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'); };
  const list = l => l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
  // SACI summary: sentences built from structured fields only, never paraphrased source prose. Every clause is optional.
  // s: { t, y, ind, genres[], dirs[], leads[], studios[], gross (markup), grossDisputed, grossYear{rank,n}, verdict{label,status,n}, mult, budget (markup), run{days,running} }
  const summary = s => {
    if (!s) return '';
    const out = [], kind = [s.y, s.ind, ...(s.genres ?? []).slice(0, 2).map(x => x.toLowerCase())].filter(Boolean).join(' ');
    let s1 = `${esc(s.t)} is ${kind ? `${/^[aeiou8]|^1[18]\b/i.test(kind) ? 'an' : 'a'} ${esc(kind)} film` : 'a film'}`;
    if (s.dirs?.length) s1 += ` directed by ${esc(list(s.dirs))}`;
    if (s.leads?.length) s1 += `, with ${esc(list(s.leads))} in the lead`;
    if (s.studios?.length) s1 += `, produced by ${esc(list(s.studios))}`;
    out.push(`${s1}.`);
    if (s.gross) out.push(`It has a reported worldwide gross of ${s.gross}${s.grossYear?.n > 1 ? `, the ${s.grossYear.rank === 1 ? 'highest' : `${ord(s.grossYear.rank)} highest`} of ${s.grossYear.n} ${esc(s.ind ?? '')} films from ${s.y} with a reported gross` : ''}.`);
    const v = s.verdict;
    if (v?.status === 'confirmed' || v?.status === 'reported') out.push(`Its documented verdict is ${esc(v.label)}${v.n > 1 ? `, based on ${v.n} sources` : ''}.`);
    else if (v?.status === 'disputed') out.push(`Sources disagree on its verdict; SACI shows the conservative reading, ${esc(v.label)}.`);
    if (s.mult != null && s.budget) out.push(`Its ${s.grossDisputed ? 'lower ' : ''}reported gross is ${s.mult}× its reported budget of ${s.budget}${s.budgetRange ? ` (the low end of a reported ${s.budgetRange} range, so the ratio may read high)` : ''}. Gross is ticket revenue before costs and shares, so this ratio is not profit.`);
    if (s.run?.running) out.push(`It was released ${s.run.days} days ago; until six months have passed, its figures and verdict are provisional.`);
    return `<div class="tm-ov mv-sum">${out.map(p => `<p>${p}</p>`).join('')}</div>`;
  };
  // Box office: one evidence line instead of a badge on every value, and definitions on demand.
  const DEFS = [['Worldwide gross', 'Total ticket sales from every market, in nominal ₹ crore, before taxes and shares.'],
    ['Distributor share', 'The part of the gross returned to distributors after the cinemas’ cut and taxes. SACI shows it only where a source reports it.'],
    ['Budget', 'The reported production cost. It usually excludes marketing.'],
    ['Gross ÷ budget', 'Reported gross divided by reported budget. It compares two published figures and does not measure profit.']];
  const evidence = e => !e?.n ? '' : `<p class="small muted mv-ev">${e.verified ? `${e.verified} of ${e.n} figures are editor-checked; the rest are from cited published sources.` : 'Figures are from cited published sources and are not yet editor-checked.'}${e.disputed?.length ? ` Sources disagree on ${esc(list(e.disputed.map(x => x.toLowerCase())))}; the conservative figure is shown.` : ''}${e.ranges ? ' Where sources give a range, the low end is shown with the range beside it.' : ''}</p>`;
  // The missing figures in one line. A film with none at all may bring its own note (boxNote) instead.
  // `held`: figures found but kept off the page because they may be partial or in dispute, so never called unsourced.
  const noFigure = m => { const l = BOX.filter(k => !has(m.box?.[k])), low = ks => ks.map(k => k === 'India gross' ? k : k.toLowerCase()).join(', '), held = l.filter(k => m.held?.includes(k)), no = l.filter(k => !held.includes(k));
    return !l.length || (m.boxNote && l.length === BOX.length) ? '' : (no.length ? `<p class="small muted mv-no">No sourced figure yet: ${low(no)}.</p>` : '') + (held.length ? `<p class="small muted mv-held">Reported but not confirmed as a full-run total, so not shown: ${low(held)}.</p>` : ''); };
  const boxBody = m => kv(boxLabels(m.box), m.box) + noFigure(m) + evidence(m.ev) + (Object.values(m.box ?? {}).some(Boolean) ? `<details class="more-rows mv-defs"><summary>What these figures mean</summary><dl class="states">${DEFS.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl></details>` : '') + (m.boxNote ?? '');
  // Commercial verdict: the label plus what kind of verdict it is. A running film's label is provisional.
  const VSTAT = { confirmed: ['Confirmed', 'ok', 'An editor has checked this against a trade or press report.'], reported: ['Reported', 'src', 'Taken from cited published sources; an editor has not yet checked it.'],
    disputed: ['Disputed', 'warn', 'Sources disagree; SACI shows the conservative reading.'], provisional: ['Provisional', 'none', ''], unavailable: ['Not available', 'none', ''] };
  const verdict = v => {
    if (!v) return '';
    const [w, cls, txt] = VSTAT[v.status] ?? VSTAT.unavailable;
    const why = v.status === 'provisional' ? `Released ${v.days} days ago. “${esc(v.label)}” is the label from published sources; SACI leaves it out of rankings and career records until ${esc(v.until)}, six months after release.`
      : v.status === 'unavailable' ? `SACI has no documented verdict for this film. ${esc(v.reason ?? '')}` : `${txt}${v.n > 1 ? ` Based on ${v.n} source reports.` : ''}`;
    return `<p class="mv-v">${v.label && v.status !== 'unavailable' ? `<span class="v v-${esc(v.label.toLowerCase().replace(/\s+/g, '-'))}">${esc(v.label)}</span> ` : ''}<span class="badge b-${cls}">${w}</span></p><p class="small muted">${why}</p>`;
  };
  // SACI film ranking: the score in plain words, its confidence band and the film's standing; or why a film in its scope is not ranked yet.
  const band = c => c < 0.4 ? 'low' : c < 0.7 ? 'moderate' : 'high';
  const stat = (v, l, sub) => `<div><dt>${l}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ''}</dd></div>`;
  const ranking = r => {
    if (!r) return '';
    if (r.score == null) return `<p class="small muted">${esc(r.reason ?? '')}</p>`;
    const pc = Math.round(r.conf * 100), all = r.all ? `of ${r.all.n} ranked Tamil films since ${r.from}` : '';
    const stats = [stat(r.score, 'Film score', 'out of 100'), stat(`${pc}%`, 'Confidence', band(r.conf)),
      r.all ? stat(`#${r.all.rank}`, 'SACI film rank', r.all.href ? `<a href="${esc(r.all.href)}">${all}</a>` : all) : '',
      r.year ? stat(`#${r.year.rank}`, `Rank in ${r.y}`, `of ${r.year.n} scored films of ${r.y}`) : ''].filter(Boolean);
    return `<dl class="pf-stats mv-stats">${stats.join('')}</dl><div class="tm-ov"><p>The SACI film score (0–100) sums up a film’s documented commercial record: its verdict, its gross against its budget, and its standing among its year’s grosses.</p>
<p>Confidence ${pc}% (${band(r.conf)}) shows how much of that record is documented, and how strong the sources are.${r.conf < 0.4 ? ' Treat this score as indicative.' : ''}${r.provisional ? ` Provisional: the film was released in the last six months, so the score may change. ${esc(r.reason ?? '')}` : ''}</p>
<p class="small muted">Wikipedia verdicts tend to run high, so absolute scores read high; compare films by rank and confidence.${r.provisional ? '' : r.reason ? ` ${esc(r.reason)}` : ''}</p></div>`;
  };
  const accolades = (w, awards = []) => w?.aw?.length ? `<div class="tw"><table class="t"><thead><tr><th scope="col">Year</th><th scope="col">Award</th><th scope="col">Category</th><th scope="col">Result</th></tr></thead><tbody>${w.aw.map(a => `<tr><td>${a.year ?? ''}</td><td>${esc(a.award ?? '')}</td><td>${esc(a.category ?? '')}</td><td>${a.result === 'won' ? 'Won' : 'Nominated'}</td></tr>`).join('')}</tbody></table></div>${wkSrc(w)}`
    : awards.length ? `<ul>${awards.map(a => `<li>${esc(a.award)}${a.year ? ` (${esc(a.year)})` : ''}${a.kind === 'nomination' ? ' <span class="muted">nomination</span>' : ''}</li>`).join('')}</ul>` : '';
  // Watch providers: official logos (TMDB logo_path, .png; list /watch/providers/movie for India, 2026-12-24) by service key.
  // A service without a logo here, or whose image does not load, shows its first letter.
  const OTT_LOGO = {
    aha: 'i8cMQ9Hw8oDcOO4rV6GYlO7VBDH', apinternationalsouthcinema: 'qe5IxHppN6JWNGf8xqSo2dgAbR4', appletv: 'qdEGArH3lKfFnAtYXMkSYk5wxuG',
    artiflix: 'hO4tZhtSJ7VrVnJusimkY3MltSx', bloodstream: 'grSWrznc2QaymD5bM0MxMmcdrQl', bookmyshow: 'tZgGxpCzXbYZDFOSp4DxmLUOq0N', brew: 'mwGw3KrIZxnACdeojp2a5cO41hi',
    chaupal: '1r7E9yOISXYPFN6ZkqtRUeJV1vs', cultpix: 'hBR1NB5z52BHMqowq0TgZqMcDBv', dekkoo: 'pqiY6w53xNELS5Y16pYQYvCxgE', docalliancefilms: 'dAna3PsNLAzPDJkEKWYzMlj94jF',
    docsville: 'enoyK3NBsSCTpaJJJIR5x28mWHN', docubay: 'mfqGHipFOVMtsdaFPDPRcV0we46', epicon: 'a4kpMRbwRLxGg24XSuF8oUxywxr', erosnowselect: 'cPCFd2O8QYgEkYYZuhfkyFyv6Gn',
    goldminesplay: '8uXd8H7oaWlLBszABEvF9jIQCYx', hoichoi: '8dgAD4EzQWMsyudVwWCFg19998L', hungamaplay: 'yUUqCizzC0JWznvH1eqUmzIhJBK',
    iwonder: 'czaltXSv49Uqg1adRVCjj4qjXme', jallosh: 'pfddKnxDnoHCazPZlNYD7OO1nJo', jiohotstar: 'ledoS6EgdjTNq8F1e6wubUQer18', jojo: 'wXAOvAyCw6juEtXO3ntt2pQrPbV',
    kableone: 'tXSfA8awn62PUBbGIGhejrTPwiG', lionsgateplay: 'vvUYyCXlJMfKEo24vw4cEMavzvu', magellantv: 'hyo2pwkoGKt5Erpz9TfgNQbN8uq',
    manoramamax: 'cBaQWaCbICFJTF42ItSGRhCo1aO', movieme: 'pxmDUtLdaSCek4LUwme4h7wfsC9', moviesaints: 'kFk4puSITzflhhcH0dUJNId022S',
    moviesphere: '7rGmSfN7s8OPid6t6wIqurRIAzk', mubi: 'k7iSlvgWzZuO4zU5PcBjhABMuia', nammaflix: 'f009caFC20eTzlU0iaTdWKpsr3G', netflix: 'rK1KljqmbvO9HQa1PBFLILWah72',
    netflixkids: 'rjPaInWHH1nPgtRFF17BbHN2gu', nfdc: '5PIWDgSH7aGrt5aJELatvrl94Vw', primevideo: 'gMZdpavHmxFNnLpMHwVxfqeux2g', shemaroome: 'aDE6py7Y8wTxEgJkER81tVMoQc0',
    shortstv: 'gNQdc6Hdh5mr9AJkuyQEFEmphWW', sonyliv: 'coM4QWbmIOa0xJ5cGR9BRmoV25B', sonypictures: 'eBWPJM5uHLjiuYmPQKz8LPLza7o', sunnxt: '1T9VcLknesOZZen9ZgLfcDdm5Ys',
    tataplay: 'plYToJSPNPQPJi2hJrkyVA9RISS', tencentvideo: 'oxcvMEkpFb1x4I2xQuRH1yxuJoA', tigertv: 'ozZwKo7X0YII0nhXO7SPjwhbxG4',
    truestory: '4lNWw9zxVHvoxbas6SAO8X6J03f', ultraplaybox: 'dxmkK4ObaJzcVD4xhML0FiXGxYN', vimoviestv: '9SVVjJ89csOM0xoeVVK8BryUf9a',
    wowpresentsplus: '8pME6TzkiDzMnKZioeoqqvfaNya', youtube: '5Maob4o5w8oZnNeYpCDyVFD3M7X', zee5: 'uQvhdtB8skccsGHmvKi3y5bqBsX',
  };
  const OTT_NAME = { amazonprimevideo: 'Prime Video', amazonvideo: 'Prime Video', appletvstore: 'Apple TV', zee5: 'ZEE5', sonyliv: 'SonyLIV', vimoviesandtv: 'Vi Movies & TV', tigertv: 'Tiger TV', manoramamax: 'ManoramaMAX', bookmyshow: 'BookMyShow', hoichoi: 'hoichoi' };
  const ottKey = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  // JustWatch names → one entry per service. "X Amazon Channel" is X sold as an add-on inside Prime Video, so it says so;
  // a service offered both ways is one entry. Services you can open directly come first.
  const otts = list => {
    const by = new Map();
    for (const raw of list ?? []) {
      const n0 = String(raw).trim(), ch = n0.match(/^(.*?)\s+(Amazon|Apple TV) Channel$/i), ads = !ch && / with Ads$/i.test(n0);
      const base = (ch ? ch[1] : n0).replace(/ with Ads$/i, ''), n = OTT_NAME[ottKey(base)] ?? base, k = ottKey(n);
      const x = by.get(k) ?? by.set(k, { k, n, direct: false, plain: false, via: new Set() }).get(k);
      if (ch) x.via.add(/^amazon$/i.test(ch[2]) ? 'Prime Video' : 'Apple TV'); else { x.direct = true; if (!ads) x.plain = true; }
    }
    return [...by.values()].map(x => ({ ...x, note: x.via.size ? `${x.direct ? 'or ' : ''}add-on in ${[...x.via].join(' or ')}` : x.plain ? '' : 'with ads' })).sort((a, b) => b.direct - a.direct);
  };
  const ottRow = (title, note, list) => `<div class="mv-wg"><p class="mv-wh">${title}${note ? ` <span>${note}</span>` : ''}</p><ul aria-label="${title}">${list.map(o => `<li><span class="mv-wl" aria-hidden="true">${esc((o.n.match(/[\p{L}\p{N}]/u)?.[0] ?? '?').toUpperCase())}${OTT_LOGO[o.k] ? `<img src="https://image.tmdb.org/t/p/w92/${OTT_LOGO[o.k]}.png" alt="" width="40" height="40" loading="lazy" decoding="async">` : ''}</span><span class="mv-wn">${esc(o.n)}${o.note ? `<small>${esc(o.note)}</small>` : ''}</span></li>`).join('')}</ul></div>`;
  // Trailer (YouTube via TMDB) and India watch options (JustWatch via TMDB; JustWatch must be credited where shown).
  // Shown right after the opening, as the page's centrepiece: a click-to-load player (thumbnail first, youtube-nocookie iframe only after a click; app.js),
  // with the YouTube link kept as the fallback for restricted embeds, then where to watch: one logo and name per service.
  const watch = m => {
    if (!m || !(m.tr || m.wl || m.s?.length || m.r?.length || m.b?.length)) return '';
    const k = m.tr && /^[\w-]{6,20}$/.test(m.tr) ? m.tr : null;
    const s = otts(m.s), r = otts(m.r), b = otts(m.b), same = r.length && r.length === b.length && r.every(x => b.some(y => y.k === x.k));
    const rows = [['Stream', 'with a subscription', s], ...(same ? [['Rent or buy', 'pay per film', r]] : [['Rent', 'pay per film', r], ['Buy', 'pay once, keep', b]])].filter(([, , l]) => l.length);
    const player = k ? `<div class="yt" data-yt="${k}" data-yt-t="${esc(m.tn || 'Trailer')}"><button type="button" class="yt-btn" aria-label="Play trailer${m.tn ? `: ${esc(m.tn)}` : ''}"><img src="https://i.ytimg.com/vi/${k}/hqdefault.jpg" alt="" width="480" height="360" loading="lazy" decoding="async"><span class="yt-play" aria-hidden="true"></span></button></div><p class="yt-cap small muted">${m.tn ? `${esc(m.tn)} · ` : ''}<a href="https://www.youtube.com/watch?v=${k}" rel="nofollow noopener">Trailer on YouTube ↗</a></p>` : '';
    const wo = `<div class="mv-wo"><p class="eyebrow">Where to watch in India</p>${rows.length ? rows.map(x => ottRow(...x)).join('') : '<p class="mv-wr muted">Not listed for streaming, rent or purchase in India.</p>'}${m.wl ? `<a class="btn btn-line mv-wb" href="${esc(m.wl)}" rel="nofollow noopener">Open watch links on TMDB ↗</a>` : ''}<p class="small muted">Availability can change. Data from <a href="https://www.justwatch.com/in" rel="nofollow noopener">JustWatch</a>.</p></div>`;
    return `<aside class="mv-tw${k ? '' : ' mv-nt'}" id="trailer" aria-label="Trailer and where to watch">${player ? `<div class="mv-pl">${player}</div>` : ''}${wo}</aside>`;
  };
  // Film universe line under the key credits: the member films in order, the current one unlinked.
  const universe = u => !u?.films?.length ? '' : `<p class="mv-cr mv-uni">Part of the ${esc(u.n)}${u.short ? ` (${esc(u.short)})` : ''}: ${u.films.map(f => { const t = esc(f.n), y = f.y ? ` (${f.y})` : ''; return (f.href ? `<a href="${esc(f.href)}">${t}</a>` : `<b aria-current="page">${t}</b>`) + y; }).join(' · ')}${u.label ? `<br><span class="muted small">${esc(u.label)}</span>` : ''}</p>`;
  // Editor-sourced facts, each with the publication that reported it: [{ t, by }].
  const funFacts = l => l?.length ? sec(...FUN, `<ul class="mv-fun">${l.map(f => `<li>${esc(f.t)} <span class="muted small">Source: ${esc(f.by)}</span></li>`).join('')}</ul>`) : '';
  const TMDB = '<a href="https://www.themoviedb.org/" rel="nofollow noopener">TMDB</a>';
  // details{} values are plain text (escaped here); box{} values are markup.
  // m: { backdrop, crumbsHtml, poster, t, y, ot, otLang, aka[], facts[], chipsHtml, refsHtml, tg, ov, wk, box{}, cast[], castSub,
  //      crew[] (sub = role), crewSub, co[], details{}, md, awards[], fun[{ t, by }], listsHtml, listsSub,
  //      credits[[label, [{ n, href }]]], uni{ n, short, label, films[{ n, y, href }] }, sum{}, ev{ n, verified, disputed[], ranges }, verdict{ label, status, n, days, until, reason },
  //      rank{ score, conf, provisional, all{ rank, n, href }, year{ rank, n }, y, from, reason } }
  const render = m => {
    const crew = CREW.flatMap(r => (m.crew ?? []).filter(c => c.sub === r)).concat((m.crew ?? []).filter(c => !CREW.includes(c.sub)));
    const story = m.ov ? `<div class="tm-ov">${m.tg ? `<p class="tm-tag">${esc(m.tg)}</p>` : ''}<p>${esc(m.ov)}</p><p class="small muted">Synopsis from ${TMDB}.</p></div>` : m.tg ? `<div class="tm-ov"><p class="tm-tag">${esc(m.tg)}</p></div>` : '';
    const parts = {
      summary: summary(m.sum), boxoffice: boxBody(m), verdict: verdict(m.verdict), ranking: ranking(m.rank), source: story + about(m.wk),
      cast: [castBody(m.cast ?? []), m.castSub], crew: [crew.length ? people(crew) : '', m.crewSub], production: (m.co ?? []).length ? people(m.co, true) : '',
      details: kv(DETAILS, m.details, true), accolades: accolades(m.wk, m.awards),
      lists: [m.listsHtml ?? '', m.listsSub],
    };
    const tw = watch(m.md);
    // Opening shot (cinema.css): the still, then the title in its own script over the SACI title, with the key figures at the side.
    const grade = m.backdrop ?? m.poster, tiny = grade ? esc(grade.replace('/w1280/', '/w300/')) : '';
    const longest = t => Math.max(4, ...String(t).split(/[\s-]+/).map(w => [...w].length));
    const own = m.ot && m.ot !== m.t ? m.ot : '', script = /[^\u0000-\u024f\u1e00-\u1eff\u2000-\u206f]/.test(own);
    const pic = m.backdrop ? `<div class="tm-bd" aria-hidden="true"><img src="${esc(m.backdrop)}" alt="" width="1280" height="720"${/\/w1280\//.test(m.backdrop) ? ` srcset="${esc(m.backdrop.replace('/w1280/', '/w780/'))} 780w, ${esc(m.backdrop)} 1280w" sizes="100vw"` : ''} decoding="async"></div>` : '';
    const vd = m.verdict, vLabel = vd?.label && vd.status !== 'unavailable' ? vd.label : '', gross = m.box?.['Worldwide gross'];
    const key = gross || vLabel ? `<dl class="mv-key">${gross ? `<div class="mv-kg"><dt>Worldwide gross</dt><dd>${gross}${gross.includes('class="badge') ? '' : ' <small>Reported</small>'}</dd></div>` : ''}${vLabel ? `<div><dt>Verdict</dt><dd>${esc(vLabel)} <small>${(VSTAT[vd.status] ?? VSTAT.unavailable)[0]}</small></dd></div>` : ''}</dl>` : '';
    const go = `<p class="mv-go">${tw.includes('data-yt') ? '<a class="btn btn-gold" href="#trailer">Watch the trailer</a>' : ''}<a class="btn btn-line" href="#boxoffice">Box office</a></p>`;
    const head = `${tiny ? `<div class="cs-grade" aria-hidden="true"><i style="background-image:url('${tiny}')"></i></div>` : ''}<div class="fopen cs mv-op${m.backdrop ? '' : ' mv-nb'}">${pic}<div class="head"><div class="mv-id" style="--w:${longest(m.t)};--c:${[...String(m.t)].length};--o:${own ? [...own].length : 0}">${m.crumbsHtml ?? ''}
${own ? `<p class="orig${script ? ' mv-sc' : ''}"${m.otLang ? ` lang="${esc(m.otLang)}"` : ''}>${esc(own)}</p>` : ''}<h1>${esc(m.t)}${m.y ? ` <span class="muted">(${m.y})</span>` : ''}</h1>
${(m.credits ?? []).some(([, l]) => l?.length) ? `<p class="mv-cr">${m.credits.filter(([, l]) => l?.length).map(([k, l]) => `${k} ${l.map(c => c.href ? `<a href="${esc(c.href)}">${esc(c.n)}</a>` : esc(c.n)).join(', ')}`).join(' · ')}</p>` : ''}${m.facts?.length ? `<p class="muted mv-ft">${esc(m.facts.join(' · '))}</p>` : ''}${m.aka?.length ? `<p class="muted small">Also known as ${m.aka.map(esc).join(', ')}</p>` : ''}${universe(m.uni)}${go}${m.chipsHtml ?? ''}${m.refsHtml ?? ''}</div>
<div class="mv-side">${m.poster ? `<img class="poster" src="${esc(m.poster)}" alt="Poster of ${esc(m.t)}" width="160" height="240" decoding="async" fetchpriority="high">` : `<span class="poster ph" aria-hidden="true">${esc(String(m.t).match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? '?')}</span>`}${key}</div></div></div>`;
    const part = id => Array.isArray(parts[id]) ? parts[id] : [parts[id]], none = SECTIONS.filter(([id]) => id !== 'ranking' && id !== 'lists' && !part(id)[0]).map(s => s[2]);
    return `<div class="mv">${head}${tw}${SECTIONS.map(([id, e, h]) => { const [b, sub] = part(id); return (id === 'lists' ? noneYet(none) : '') + (b ? sec(id, e, h, b, sub) : '') + (id === FUN_AFTER ? funFacts(m.fun) : id === GOING_AFTER && m.goingHtml ? sec(...GOING, m.goingHtml) : ''); }).join('')}
<p class="small muted mv-src">Photos, posters, synopses and credits from ${TMDB}. They describe the film and never change verdicts, box office or scores.</p></div>`;
  };
  g.SACIMovie = { SECTIONS, GOING, BOX, DETAILS, CREW, render, esc, lang, country };
})(typeof globalThis !== 'undefined' ? globalThis : window);
