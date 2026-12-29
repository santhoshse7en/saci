// SACI catalogue pages (/cinema/film, /cinema/person, /cinema/company, /cinema/browse). Renders one TMDB record from
// the catalogue data gate (pipeline/lib/catapi.mjs): /data/cat/r/<kind>/<id>.json, and browse pages /data/cat/list?…
// (60 rows per request, filtered and sorted on the server). Raw shards and whole lists are not served.
// Descriptive, plus a research film's resolved gross, budget and verdict (`cm`, export step 11). No ratings or scores. One page per record: a film, person or company with a
// SACI page links there, and its /cinema/ page redirects there (SACI profiles carry the whole Indian career).
(() => {
  // '' at a domain root; '/saci' where the site is published under a folder (GitHub Pages), read from this script's own address.
  const BASE = new URL(document.currentScript?.src ?? '/assets/', location.href).pathname.replace(/\/assets\/.*$/, '');
  const V = (document.currentScript?.src.match(/[?&]v=([^&#]+)/) ?? [])[1], ICONS = `/assets/icons.svg${V ? `?v=${V}` : ''}`; // the page's asset version
  const root = document.querySelector('.cat[data-cat]'); if (!root) return;
  const KIND = root.dataset.cat, INDS = JSON.parse(root.dataset.inds), SH = JSON.parse(root.dataset.shards), SEC = JSON.parse(root.dataset.sections || '{}');
  const P = new URLSearchParams(location.search);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const img = (p, w) => (p ? `https://image.tmdb.org/t/p/${w}${p}` : null);
  // Same line as castSub in pipeline/lib/billing.mjs: the role, then a Cameo or Voice label.
  const castSub = (c, b) => [c ? `as ${c}` : '', b === 'voice' && /voice/i.test(c ?? '') ? '' : { cameo: 'Cameo', voice: 'Voice' }[b] ?? ''].filter(Boolean).join(' · ');
  const num = n => Number(n).toLocaleString('en-IN');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = d => (/^\d{4}-\d{2}-\d{2}$/.test(d ?? '') ? `${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}` : d ?? '');
  const initials = n => esc(String(n ?? '?').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?');
  const indName = s => INDS[s]?.lang ?? s;
  const indChip = (s, n) => `<a class="chip" href="/cinema/browse?ind=${s}">${esc(indName(s))}${n ? ` <span class="muted">${num(n)}</span>` : ''}</a>`;
  // Same paths as SACI pages (pipeline/lib/routes.mjs: slugify, catalogSection): /movie/, /actors/ or /directors/, /studios/<slug>-<TMDB id>.
  const slug = s => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  const section = r => (r.credits.filter(c => c.jobs.some(j => j.j === 'Director')).length > r.credits.filter(c => c.act).length ? 'directors' : 'actors');
  // A person link from a list carries the role it was listed in; the server settles a wrong section with a 301.
  const path = (k, id, n, sec) => `${BASE}/${k === 'person' ? sec ?? 'actors' : k === 'company' ? 'studios' : 'movie'}/${[slug(n), id].filter(Boolean).join('-')}`;
  const href = { film: (id, saci, n) => saci ?? path('film', id, n), person: (id, saci, n, sec) => saci ?? path('person', id, n, sec), company: (id, saci, n) => saci ?? path('company', id, n) };
  // The person and studio templates are served under /actors, /directors or /studios: highlight that header item.
  const navTo = sec => document.querySelectorAll('nav[aria-label=Main] a').forEach(l => (l.getAttribute('href') === `${BASE}/${sec}` ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current')));
  const crumbs = (sec, n) => `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="${BASE}/${sec}">${esc(SEC[sec] ?? sec)}</a> › <span aria-current="page">${esc(n)}</span></nav>`;
  // A record reached by an old /cinema/<kind>?id= link or another slug settles on its one path.
  const canon = (k, id, n, sec) => { const p = path(k, id, n, sec); if (location.pathname !== p) history.replaceState(null, '', p + location.hash); document.querySelector('link[rel=canonical]')?.setAttribute('href', location.origin + p); };
  const cache = new Map(), json = u => cache.get(u) ?? cache.set(u, fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })).get(u);
  const record = (kind, id) => fetch(`/data/cat/r/${kind}/${id}.json`).then(r => { if (r.status === 404) return null; if (!r.ok) throw new Error(r.status); return r.json(); });
  const setMeta = (title, desc) => { document.title = `${title} | SACI`; document.querySelector('meta[name=description]')?.setAttribute('content', desc); };
  const fail = msg => { root.innerHTML = `<div class="fopen"><div class="head nf"><div><h1>Not in the catalogue</h1><p class="muted">${esc(msg)}</p><p class="quick"><a href="/cinema/browse">Browse the catalogue</a><a href="/industries/allindia">Industries</a></p></div></div></div>`; };
  const avatar = (p, n, round = true) => p ? `<img src="${esc(img(p, 'w185'))}" alt="" width="56" height="56" loading="lazy" decoding="async"${round ? '' : ' class="sq"'}>` : `<span class="tm-av${round ? '' : ' sq'}" aria-hidden="true">${initials(n)}</span>`;
  const reel = films => `<ol class="pf-reel">${films.map(f => `<li><a href="${href.film(f.id, f.saci, f.t)}">${f.po ? `<img src="${esc(img(f.po, 'w185'))}" alt="" width="104" height="156" loading="lazy" decoding="async">` : '<span class="pf-np" aria-hidden="true"></span>'}<span class="pf-rt">${esc(f.t)}</span><span class="pf-ry">${f.y ?? 'Undated'}</span></a></li>`).join('')}</ol>`;
  const sec = (id, eyebrow, h, body, sub = '') => body ? `<section class="pf-sec" id="${id}" aria-labelledby="${id}-h"><div class="pf-hd"><div><p class="eyebrow">${eyebrow}</p><h2 id="${id}-h">${h}</h2></div>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${body}</section>` : '';
  // Profile building blocks, same markup as the SACI profiles in pipeline/12_site.mjs (profileHero, aboutBlock).
  // Same markup as refLinks in pipeline/12_site.mjs: icon buttons from /assets/icons.svg, the name as screen-reader text.
  const refIcon = t => { const k = /site/i.test(t) ? 'web' : t.toLowerCase(); return `<svg class="xi xi-${k}" aria-hidden="true" focusable="false"><use href="${ICONS}#i-${k}"/></svg>`; };
  const refsHtml = l => { const r = l.filter(([t, u]) => u && /site/i.test(t)); return r.length ? `<p class="pf-ext"><span class="pf-exl">Links</span>${r.map(([t, u]) => `<a class="xref" href="${esc(u)}" rel="nofollow noopener" title="${esc(t)}">${refIcon(t)}<span class="sr">${esc(t)}</span></a>`).join('')}</p>` : ''; };
  // Instagram (`fl`) and X (`flx`, with its source label) followers of a director or studio (an actor has X only), same markup as followersMeta in pipeline/12_site.mjs.
  const socialDt = n => `<span class="pf-soc" title="${n} followers">${refIcon(n)}<span class="sr">${n} </span>followers</span>`;
  const followers = (x, g) => [...(x ? [[socialDt('Instagram'), `<span title="${x.n.toLocaleString('en-US')} followers">${esc(x.s)}</span><small>${x.u ? 'no verified badge · ' : ''}${esc(fmtDate(x.d))}</small>`]] : []), ...(g ? [[socialDt('X'), `${esc(g.s)}<small class="pf-src">${esc(g.l)} · ${esc(fmtDate(g.d))}</small>`]] : [])];
  const hero = ({ cls = '', bg = '', media, name, roles, meta, actions, refs }) => `<div class="pf-hero${cls}">${bg}${media}<div class="pf-id"><h1>${esc(name)}</h1>
${roles.length ? `<p class="pf-roles"><span class="sr">Credited for </span>${roles.map(r => `<span>${esc(r)}</span>`).join('')}</p>` : ''}
<dl class="pf-meta">${meta.map(([l, v]) => `<div><dt>${l}</dt><dd>${v ?? '<span class="muted" title="Not on record">—</span>'}</dd></div>`).join('')}</dl>
${actions.length ? `<p class="pf-act">${actions.map(([l, h], i) => `<a class="btn ${i ? 'btn-line' : 'btn-gold'}" href="${esc(h)}">${l}</a>`).join('')}</p>` : ''}${refsHtml(refs)}</div></div>`;
  const spanHtml = s => (s ? `${s[0]}–${s[1]}${s[1] > s[0] ? `<small>${s[1] - s[0] + 1} yrs</small>` : ''}` : null);
  const indLinks = inds => inds.slice(0, 3).map(([s]) => `<a href="/cinema/browse?ind=${esc(s)}">${esc(indName(s))}</a>`).join(', ');
  let REGION; try { REGION = new Intl.DisplayNames(['en'], { type: 'region' }); } catch {}
  const countryName = c => { try { return c ? REGION?.of(c) ?? c : null; } catch { return c; } };
  // Same rule as bioSplit in 12_site.mjs: about 420 characters up front, the rest behind "Read more".
  const bioSplit = (text, max = 420) => {
    const paras = String(text ?? '').split(/\n\s*\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean), head = [], tail = []; let n = 0;
    for (const p of paras) {
      if (n >= max) { tail.push(p); continue; }
      if (n + p.length <= max * 1.4) { head.push(p); n += p.length; continue; }
      const s = p.split(/(?<=[.!?]["”’)]?)\s+(?=["“(]?[A-Z0-9])/); let h = '';
      while (s.length && (!h || n + h.length < max)) h += (h ? ' ' : '') + s.shift();
      head.push(h); n += h.length; if (s.length) tail.push(s.join(' '));
    }
    return [head, tail];
  };
  const about = (text, facts) => {
    const f = facts.filter(([, v]) => v), [head, tail] = bioSplit(text), P = l => l.map(t => `<p>${esc(t).replace(/(\*{1,2}|_)(?=\S)([^*_\n]+?)\1(?![\w*])/g, '<em>$2</em>').replace(/\*+/g, '')}</p>`).join('');
    if (!head.length && !f.length) return '';
    if (!head.length) return `<dl class="pf-stats pf-fx">${f.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`; // facts only: one full-width strip
    return `<div class="pf-about">${head.length ? `<div class="pf-bio">${P(head)}${tail.length ? `<details><summary>Read more</summary>${P(tail)}</details>` : ''}</div>` : ''}${f.length ? `<table class="kv pf-facts"><tbody>${f.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>` : ''}</div>`;
  };
  const stats = items => `<section class="pf-ov" aria-label="Overview"><dl class="pf-stats">${items.filter(Boolean).map(([v, l, s]) => `<div><dt>${l}</dt><dd>${v}${s ? `<small>${s}</small>` : ''}</dd></div>`).join('')}</dl></section>`;
  // A filmography credit confirmed by TMDB and Wikipedia (vf: ['l','d'] on a person credit, 1 on a company film).
  const VF_ROLE = { l: 'Lead role', d: 'Director credit' };
  const vfBadge = v => !v || (Array.isArray(v) && !v.length) ? '' : ` <span class="badge b-ok" title="${Array.isArray(v) ? v.map(k => VF_ROLE[k]).join(' and ') : 'Production credit'} confirmed by TMDB and Wikipedia">Confirmed</span>`;
  const filmRow = (f, role) => `<tr data-ind="${esc(f.ind)}"><td class="num">${f.y ?? '—'}</td><td><span class="tm-fr">${f.po ? `<img src="${esc(img(f.po, 'w92'))}" alt="" width="32" height="48" loading="lazy" decoding="async">` : '<span class="tm-np" aria-hidden="true"></span>'}<a href="${href.film(f.id, f.saci, f.t)}">${esc(f.t)}</a>${vfBadge(f.vf)}</span></td>${role === undefined ? '' : `<td class="small">${role}</td>`}<td class="small muted">${esc(indName(f.ind))}</td></tr>`;
  // Filmography table with role tabs and an industry filter (both client-side, no reload).
  const filmo = (rows, tabs) => {
    const inds = [...new Set(rows.map(r => r.f.ind))];
    const head = `<div class="cat-tools">${tabs.length > 1 ? `<div class="seg" role="tablist" aria-label="Credit type">${tabs.map(([k, l, n], i) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${i === 0}">${l} <span class="muted">${num(n)}</span></button>`).join('')}</div>` : ''}${inds.length > 1 ? `<label class="cat-sel"><span class="sr">Industry</span><select data-ind-sel><option value="">All industries</option>${inds.map(s => `<option value="${esc(s)}">${esc(indName(s))}</option>`).join('')}</select></label>` : ''}</div>`;
    return `${head}<div class="tw"><table class="t"><thead><tr><th class="num">Year</th><th>Film</th>${rows.some(r => r.role !== undefined) ? '<th>Credit</th>' : ''}<th>Industry</th></tr></thead><tbody>${rows.map(r => filmRow(r.f, r.role).replace('<tr ', `<tr data-tabs="${r.tabs.join(' ')}" `)).join('')}</tbody></table></div>`;
  };
  const wireFilmo = () => {
    const box = root.querySelector('#credits'); if (!box) return;
    let tab = box.querySelector('[data-tab]')?.dataset.tab ?? 'all', ind = '';
    const apply = () => box.querySelectorAll('tbody tr').forEach(tr => { tr.hidden = !(tab === 'all' || tr.dataset.tabs.split(' ').includes(tab)) || (ind && tr.dataset.ind !== ind); });
    box.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; box.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-selected', String(x === b))); apply(); });
    box.querySelector('[data-ind-sel]')?.addEventListener('change', e => { ind = e.target.value; apply(); });
    apply();
  };

  // ---------- film
  async function film(id) {
    const f = await record('films', id); if (!f) return fail('No Indian film with this TMDB id is in the catalogue.');
    if (f.saci) return location.replace(f.saci); // one page per film
    canon('film', id, f.t);
    const MV = window.SACIMovie; // shared movie layout (site/assets/movie.js), same as SACI film pages
    const crewOrder = [['director', 'Director'], ['writer', 'Writer'], ['producer', 'Producer'], ['music', 'Music'], ['cinematographer', 'Cinematography'], ['editor', 'Editing']];
    // vf: credits confirmed by the approved Wikipedia credit research (TMDB and Wikipedia name the same person by id).
    const V = f.vf ?? {}, ok = (k, id) => id != null && (V[k] ?? []).includes(String(id));
    const pp = (c, sub, sec, vk) => ({ n: c.n, img: img(c.pr, 'w185'), href: c.p == null ? null : href.person(c.p, c.saci, c.n, sec), sub, vf: !!vk && ok(vk, c.p) });
    const crew = crewOrder.flatMap(([k, l]) => (f.crew[k] ?? []).map(c => pp(c, l, l === 'Director' ? 'directors' : 'actors', l === 'Director' && 'd')));
    // Research figures (cm): resolved gross / budget with the same state badges as SACI film pages (sourced carries none).
    const cm = f.cm, cr = v => `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })} cr`, cmK = Object.entries(cm?.box ?? {});
    const ST = { verified: ['Verified', 'ok', 'Checked by an editor against a trade or press report.'], disputed: ['Disputed', 'warn', 'Sources disagree; the conservative figure is shown.'] };
    const cmBox = Object.fromEntries(cmK.map(([k, x]) => [k, `${cr(x.v)}${ST[x.st] ? ` <span class="badge b-${ST[x.st][1]}" title="${ST[x.st][2]}">${ST[x.st][0]}</span>` : ''}`]));
    const cmEv = cmK.length ? { n: cmK.length, verified: cmK.filter(([, x]) => x.st === 'verified').length, disputed: cmK.filter(([, x]) => x.st === 'disputed').map(([k]) => k), ranges: false } : null;
    setMeta(`${f.t}${f.y ? ` (${f.y})` : ''}`, f.ov ? `${f.t}: ${f.ov.slice(0, 150)}` : `${f.t}, ${indName(f.ind)} film${f.y ? ` (${f.y})` : ''}: cast, crew and production from TMDB.`);
    const leads = f.ld ? f.ld.map(i => f.cast[i]) : f.cast.slice(0, 2); // ld: set where an editor rejected one of the first two
    root.innerHTML = MV.render({ backdrop: img(f.bd, 'w1280'), poster: img(f.po, 'w342'), t: f.t, y: f.y, ot: f.ot, otLang: f.l,
      crumbsHtml: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › ${INDS[f.ind]?.page ? `<a href="/industries/${esc(f.ind)}">${esc(INDS[f.ind].name)}</a>` : '<a href="/films">Films</a>'} › <span aria-current="page">${esc(f.t)}</span></nav>`,
      facts: [f.d ? `Released ${fmtDate(f.d)}` : f.y ? String(f.y) : '', f.rt && `${f.rt} min`, f.g.join(', ')].filter(Boolean),
      chipsHtml: `<p class="cat-chips">${f.inds.map(s => indChip(s)).join('')}</p>`,
      refsHtml: refsHtml([['IMDb', f.ids.imdb && `https://www.imdb.com/title/${f.ids.imdb}/`], ['TMDB', `https://www.themoviedb.org/movie/${f.id}`], ['Official site', f.hp]]),
      credits: [['Directed by', (f.crew.director ?? []).map(c => pp(c, '', 'directors'))], ['Starring', leads.map(c => pp(c, '', 'actors'))]],
      sum: { t: f.t, y: f.y, ind: f.inds.length === 1 ? indName(f.inds[0]) : null, genres: f.g, dirs: (f.crew.director ?? []).map(c => c.n), leads: leads.map(c => c.n), studios: f.co.slice(0, 2).map(c => c.n),
        gross: cmBox['Worldwide gross'] ? cr(cm.box['Worldwide gross'].v) : null, grossDisputed: Object.values(cm?.box ?? {}).some(x => x.st === 'disputed'), verdict: cm?.v ? { ...cm.v, until: fmtDate(cm.v.until) } : null, mult: cm?.mult ?? null, budget: cm?.mult != null ? cr(cm.box.Budget.v) : null },

      verdict: cm?.v ? { ...cm.v, until: fmtDate(cm.v.until) } : { status: 'unavailable', reason: 'SACI has not yet sourced a verdict for this film.' },
      tg: f.tg, ov: f.ov, wk: f.wk, md: f.md, box: cmBox, held: cm?.held, ev: cmEv, boxNote: cm ? '' : '<p class="small muted mv-ev">SACI has not yet sourced box-office figures for this film.</p>',
      cast: f.cast.map(c => pp(c, castSub(c.c, c.b), 'actors', 'l')), crew, crewSub: f.nc > crew.length ? `Key roles. <a href="https://www.themoviedb.org/movie/${f.id}/cast" rel="nofollow noopener">Full crew of ${num(f.nc)} on TMDB</a>` : '',
      co: f.co.map(c => ({ n: c.n, img: img(c.lg, 'w185'), href: href.company(c.id, null, c.n), sub: 'Production', vf: ok('p', c.id) })),
      details: { 'Release date': fmtDate(f.d), Runtime: f.rt ? `${f.rt} min` : '', Genres: f.g.join(', '), 'Original language': MV.lang(f.l), 'Spoken languages': f.sl.map(MV.lang).join(', '),
        'Production countries': f.pc.map(MV.country).join(', '), Status: f.st ?? '', Industry: f.inds.map(indName).join(', ') } });
  }

  // Editor-sourced facts (person_facts.csv), as on the pre-rendered profiles (12_site beyondSecs).
  const BEYOND = [['did_you_know', 'Did you know?'], ['craft', 'The craft'], ['impact', 'Impact beyond cinema'], ['legacy', 'Legacy']];
  const beyond = l => l?.length ? `<ul class="pf-tl pf-by">${BEYOND.map(([k, h]) => [h, l.filter(x => x.s === k)]).filter(g => g[1].length).map(([h, xs]) => `<li><h3>${h}</h3>${xs.map(x => `<p>${esc(x.t)} <span class="muted small">Source: ${esc(x.by)}</span></p>`).join('')}</li>`).join('')}</ul>` : '';

  // ---------- person
  async function person(id) {
    const p = await record('people', id); if (!p) return fail('No one with this TMDB id is credited on an Indian film in the catalogue.');
    if (p.saci) return location.replace(p.saci); // one page per person: the SACI profile carries the whole career
    const psec = section(p); canon('person', id, p.n, psec); navTo(psec);
    const acting = p.credits.filter(c => c.act), directing = p.credits.filter(c => c.jobs.some(j => j.j === 'Director')), crewOnly = p.credits.filter(c => c.jobs.some(j => j.j !== 'Director'));
    const depts = new Map(); for (const c of p.credits) for (const j of c.jobs) if (j.j !== 'Director') depts.set(j.dp || 'Crew', (depts.get(j.dp || 'Crew') ?? 0) + 1);
    const yrs = p.credits.map(c => c.y).filter(Boolean), span = yrs.length ? [Math.min(...yrs), Math.max(...yrs)] : null;
    const role = c => [c.act ? esc(castSub(c.act.c, c.act.b) || 'Actor') : '', ...c.jobs.map(j => esc(j.j))].filter(Boolean).join(' · ');
    const rows = p.credits.map(c => ({ f: c, role: role(c), tabs: [c.act && 'acting', c.jobs.some(j => j.j === 'Director') && 'directing', ...c.jobs.filter(j => j.j !== 'Director').map(j => `d-${(j.dp || 'Crew').toLowerCase()}`)].filter(Boolean) }));
    const tabs = [['all', 'All', p.credits.length], acting.length && ['acting', 'Acting', acting.length], directing.length && ['directing', 'Directing', directing.length],
      ...[...depts].sort((a, b) => b[1] - a[1]).map(([d, n]) => [`d-${d.toLowerCase()}`, d, n])].filter(Boolean);
    const dept = p.dept ?? (acting.length >= crewOnly.length && acting.length >= directing.length ? 'Acting' : directing.length ? 'Directing' : [...depts.keys()][0]);
    const age = (b, d) => { if (!b) return null; const e = d ? new Date(d) : new Date(), s = new Date(b); let a = e.getFullYear() - s.getFullYear(); if (e < new Date(e.getFullYear(), s.getMonth(), s.getDate())) a--; return a; };
    const known = p.known.map(fid => p.credits.find(c => c.id === fid)).filter(Boolean);
    const inds = Object.entries(p.inds).sort((a, b) => b[1] - a[1]);
    const x = p.ids ?? {};
    setMeta(p.n, `${p.n}${dept ? `, ${dept.toLowerCase()}` : ''} in ${inds.slice(0, 2).map(([s]) => indName(s)).join(' and ')} cinema: ${p.credits.length} Indian film credits${span ? `, ${span[0]}–${span[1]}` : ''}.`);
    const facts = [['Known for', dept], ['Born', p.bd && `${fmtDate(p.bd)}${!p.dd && age(p.bd) ? ` (age ${age(p.bd)})` : ''}`], ['Place of birth', p.pob], ['Died', p.dd && `${fmtDate(p.dd)}${age(p.bd, p.dd) ? ` (aged ${age(p.bd, p.dd)})` : ''}`], ['Also known as', p.aka?.length && p.aka.join(', ')]];
    const ROLE = { Acting: 'Actor', Directing: 'Director', Writing: 'Writer', Production: 'Producer', Sound: 'Music & sound', Camera: 'Cinematography', Editing: 'Editing', Art: 'Art direction', 'Costume & Make-Up': 'Costume & make-up', 'Visual Effects': 'Visual effects', Crew: 'Crew', Lighting: 'Lighting' };
    const roles = [...new Set([dept, ...tabs.slice(1).map(t => t[1])].filter(Boolean).map(r => ROLE[r] ?? r))].slice(0, 4);
    const first = p.credits.filter(c => c.y).sort((a, b) => (a.d ?? `${a.y}`).localeCompare(b.d ?? `${b.y}`))[0];
    const portrait = p.pr ? `<img class="pf-por" src="${esc(img(p.pr, 'w185'))}" srcset="${esc(img(p.pr, 'w185'))} 185w, ${esc(img(p.pr, 'h632'))} 421w" sizes="(max-width:640px) 104px, 232px" alt="${esc(p.n)}" width="184" height="276" fetchpriority="high">` : '<span class="pf-por pf-np" aria-hidden="true"></span>';
    root.innerHTML = `<div class="fopen">${crumbs(psec, p.n)}
${hero({ cls: dept === 'Acting' ? ' pf-k-actor' : dept === 'Directing' ? ' pf-dir' : '', media: portrait, name: p.n, roles,
  meta: [['First credit', first ? `<a href="${href.film(first.id, first.saci, first.t)}">${esc(first.t)}</a><small>${first.y}</small>` : null], ['Career span', spanHtml(span)], ['Indian film credits', num(p.credits.length)], ...followers(p.fl, p.flx)],
  actions: [['Filmography', '#credits']],
  refs: [['Wikidata', x.wikidata && `https://www.wikidata.org/wiki/${x.wikidata}`], ['IMDb', x.imdb && `https://www.imdb.com/name/${x.imdb}/`], ['TMDB', `https://www.themoviedb.org/person/${p.id}`], ['Instagram', x.instagram && `https://www.instagram.com/${x.instagram}/`], ['X', x.twitter && `https://x.com/${x.twitter}`], ['Facebook', x.facebook && `https://www.facebook.com/${x.facebook}`], ['YouTube', x.youtube && `https://www.youtube.com/${x.youtube}`], ['Website', /^https?:\/\//.test(p.hp ?? '') && p.hp]] })}</div>
${stats([[num(p.credits.length), 'Indian film credits'], acting.length && [num(acting.length), 'Acting'], directing.length && [num(directing.length), 'Directing'], crewOnly.length && [num(crewOnly.length), 'Other crew'], [inds.length, inds.length === 1 ? 'Industry' : 'Industries', indLinks(inds)], span && [span[1] - span[0] + 1, 'Years active', `${span[0]}–${span[1]}`]])}
${sec('about', 'Profile', 'About', about(p.bio, facts), 'Biography and personal details from TMDB.')}
${sec('beyond', 'Beyond the screen', 'Life and work beyond the box office', beyond(p.by), 'Sourced facts, separate from SACI RANK.')}
${sec('known', 'Highlights', 'Known for', known.length ? reel(known) : '', 'Their most-viewed Indian films on TMDB.')}
${sec('credits', 'Credits', 'Filmography', filmo(rows, tabs), 'Indian films crediting them on TMDB, newest first.')}`;
    wireFilmo();
  }

  // ---------- company
  async function company(id) {
    const c = await record('companies', id); if (!c) return fail('No studio with this TMDB id is credited on an Indian film in the catalogue.');
    if (c.saci) return location.replace(c.saci); // one page per company
    canon('company', id, c.n); navTo('studios');
    const inds = Object.entries(c.inds).sort((a, b) => b[1] - a[1]);
    const yrs = c.films.map(f => f.y).filter(Boolean), span = yrs.length ? [Math.min(...yrs), Math.max(...yrs)] : null;
    setMeta(c.n, `${c.n}: ${c.films.length} Indian films${span ? `, ${span[0]}–${span[1]}` : ''}, in ${inds.slice(0, 3).map(([s]) => indName(s)).join(', ')} cinema.`);
    const known = (c.known ?? []).map(fid => c.films.find(f => f.id === fid)).filter(Boolean);
    const posters = (known.length ? known : c.films).filter(f => f.po).slice(0, 8);
    const logo = c.lg ? `<span class="pf-por co-logo co-img"><img src="${esc(img(c.lg, 'w300'))}" alt="${esc(c.n)} logo" width="152" height="152" decoding="async"></span>` : `<span class="pf-por co-logo" aria-hidden="true">${initials(c.n)}</span>`;
    root.innerHTML = `<div class="fopen">${crumbs('studios', c.n)}
${hero({ cls: ' pf-co', media: logo, name: c.n, roles: ['Studio'],
  bg: posters.length ? `<div class="co-bd" aria-hidden="true">${posters.map(f => `<img src="${esc(img(f.po, 'w185'))}" alt="" decoding="async">`).join('')}</div>` : '',
  meta: [['Active since', span ? `<span title="Year of the first film on record; the founding year is not in our sources">${span[0]}</span>` : null], ['Portfolio period', spanHtml(span)], ['Indian films', num(c.films.length)], ...followers(c.fl, c.flx)],
  actions: [['Filmography', '#credits']],
  refs: [['TMDB', `https://www.themoviedb.org/company/${c.id}`], ['Website', /^https?:\/\//.test(c.hp ?? '') && c.hp]] })}</div>
${stats([[num(c.films.length), 'Indian films'], [inds.length, inds.length === 1 ? 'Industry' : 'Industries', indLinks(inds)], span && [span[1] - span[0] + 1, 'Years active', `${span[0]}–${span[1]}`]])}
${sec('about', 'Profile', 'About', about(c.desc, [['Headquarters', c.hq], ['Country', countryName(c.cc)], ['Parent company', c.parent]]), 'Company details from TMDB.')}
${sec('known', 'Highlights', 'Known for', known.length ? reel(known) : '', 'Its most-viewed Indian films on TMDB.')}
${sec('credits', 'Credits', 'Filmography', filmo(c.films.map(f => ({ f, tabs: [] })), []), 'Indian films it produced, newest first.')}`;
    wireFilmo();
  }

  // ---------- browse: one industry (or All India) and one list; text filter, sort and pages of 60.
  const KINDS = [['films', 'Films'], ['actors', 'Actors'], ['directors', 'Directors'], ['companies', 'Studios']];
  const norm = s => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  async function browse() {
    const inds = Object.keys(INDS), stored = (() => { try { return localStorage.getItem('saci-ind'); } catch { return null; } })();
    const st = { ind: P.get('ind') ?? (inds.includes(stored) ? stored : 'all'), kind: P.get('kind'), q: P.get('q') ?? '', sort: P.get('sort') ?? '', page: Math.max(1, +P.get('p') || 1), y: +P.get('y') || 0 };
    if (st.ind !== 'all' && !INDS[st.ind]) st.ind = 'all';
    const meta = await json('/data/cat/meta.json');
    const intro = [...root.children].filter(el => !el.classList.contains('cat-load')).map(el => el.outerHTML).join('');
    // One page of one list from the server (same filters and sorts as the controls below).
    const list = o => { const s = { ...st, ...o }, u = new URLSearchParams({ ind: s.ind, kind: s.kind, p: s.page }); if (s.q) u.set('q', s.q); if (s.sort) u.set('sort', s.sort); if (s.y && s.kind === 'films') u.set('y', s.y); return json(`/data/cat/list?${u}`); };
    // A search with no list named opens the list that answers it best (`fit`: level, then matching names; lib/catapi.mjs); the first one wins a tie.
    if (!KINDS.some(([k]) => k === st.kind)) {
      st.kind = 'films';
      let best = [0, 0];
      if (st.q) for (const k of ['actors', 'directors', 'films', 'companies']) { const r = await list({ kind: k, page: 1 }); if (r.fit[0] > best[0] || (r.fit[0] === best[0] && r.fit[1] > best[1])) { best = r.fit; st.kind = k; } if (best[0] === 5) break; }
    }
    const counts = st.ind === 'all' ? { films: meta.totals.films, actors: null, directors: null, companies: null } : meta.counts[st.ind] ?? {};
    const url = o => { const s = { ...st, ...o }, u = new URLSearchParams(); u.set('ind', s.ind); u.set('kind', s.kind); if (s.q) u.set('q', s.q); if (s.sort) u.set('sort', s.sort); if (s.y && s.kind === 'films') u.set('y', s.y); if (s.page > 1) u.set('p', s.page); return `/cinema/browse?${u}`; };
    const indBar = `<div class="indf catf" role="group" aria-label="Industry"><span class="eyebrow">Industry</span><div class="seg indf-chips">${[['all', 'All India'], ...inds.map(s => [s, INDS[s].lang])].map(([s, l]) => `<a href="${url({ ind: s, page: 1 })}" aria-pressed="${s === st.ind}">${esc(l)}</a>`).join('')}</div></div>`;
    const kindBar = `<div class="seg cat-kinds" role="tablist" aria-label="List">${KINDS.map(([k, l]) => `<a role="tab" href="${url({ kind: k, page: 1, sort: '' })}" aria-selected="${k === st.kind}">${l}${counts[k] != null ? ` <span class="muted">${num(counts[k])}</span>` : ''}</a>`).join('')}</div>`;
    const sorts = st.kind === 'films' ? [['', 'Latest releases'], ['new', 'Upcoming first'], ['old', 'Oldest first'], ['az', 'Title A–Z']] : [['', 'Most films'], ['az', 'Name A–Z'], ['recent', 'Most recent']];
    root.innerHTML = `${intro}${indBar}<div class="cat-bar">${kindBar}<form class="cat-tools" role="search" action="/cinema/browse"><input type="hidden" name="ind" value="${esc(st.ind)}"><input type="hidden" name="kind" value="${esc(st.kind)}">${st.y && st.kind === 'films' ? `<input type="hidden" name="y" value="${st.y}">` : ''}
<label class="cat-q"><span class="sr">Filter by name</span><input type="search" name="q" value="${esc(st.q)}" placeholder="Filter ${esc(KINDS.find(k => k[0] === st.kind)[1].toLowerCase())} by name…" autocomplete="off"></label>
<label class="cat-sel"><span class="sr">Sort</span><select name="sort">${sorts.map(([v, l]) => `<option value="${v}"${v === st.sort ? ' selected' : ''}>${l}</option>`).join('')}</select></label></form></div><div class="cat-res" aria-live="polite"><p class="muted">Loading…</p></div>`;
    const res = root.querySelector('.cat-res'), form = root.querySelector('form.cat-tools');
    form.querySelector('select').addEventListener('change', () => form.requestSubmit());
    try { localStorage.setItem('saci-ind', st.ind); } catch {}
    let out;
    try { out = await list({}); } catch { res.innerHTML = '<p class="note">This list could not be loaded. Please try again.</p>'; return; }
    const t = norm(st.q), film = st.kind === 'films';
    const { per: PER, pages, page: pg, rows: slice } = out, rows = { length: out.total };
    const where = st.ind === 'all' ? 'Indian' : INDS[st.ind].lang, noun = { films: 'films', actors: 'actors', directors: 'directors', companies: 'studios' }[st.kind];
    const summary = `<p class="small muted">${rows.length ? `${num((pg - 1) * PER + 1)}–${num((pg - 1) * PER + slice.length)} of ${num(rows.length)} ${where} ${noun}${t ? ` matching “${esc(st.q)}”` : ''}${film && st.y ? ` released in ${st.y} · <a href="${url({ y: 0, page: 1 })}">all years</a>` : ''}` : `No ${where} ${noun}${t ? ` match “${esc(st.q)}”` : ''}.`}${film ? '' : ' · Counted from credits on catalogue films'}${st.kind === 'actors' ? ' · Women are not in this list; see <a href="/rankings/female-leads">Female Lead Actors</a>' : ''}${st.ind === 'all' ? ' · Bhojpuri and Meitei films are in the <a href="/films">film archive</a>' : ''}</p>`;
    const body = film
      ? `<ol class="cat-grid">${slice.map(([id, title, po, y, d, g, saci, status]) => `<li><a href="${href.film(id, saci, title)}">${po ? `<img src="${esc(img(po, 'w185'))}" alt="" width="140" height="210" loading="lazy" decoding="async">` : `<span class="pf-np" aria-hidden="true"><b>${esc(title)}</b></span>`}<span class="pf-rt">${esc(title)}</span><span class="pf-ry">${esc([d ? fmtDate(d) : y ?? 'Undated', status].filter(Boolean).join(' · '))}</span>${g ? `<span class="pf-ry">${esc(g)}</span>` : ''}</a></li>`).join('')}</ol>`
      : `<ul class="tm-cast cat-people">${slice.map(([id, name, pic, n, y0, y1, s]) => {
        return `<li>${avatar(pic, name, st.kind !== 'companies')}<span><b><a href="${href[st.kind === 'companies' ? 'company' : 'person'](id, s, name, st.kind === 'directors' ? 'directors' : 'actors')}">${esc(name)}</a></b><small>${num(n)} ${n === 1 ? 'film' : 'films'}${{ actors: ' as actor', directors: ' directed' }[st.kind] ?? ''}${y0 ? ` · ${y0 === y1 ? y0 : `${y0}–${y1}`}` : ''}</small></span></li>`; }).join('')}</ul>`;
    const pager = pages > 1 ? `<nav class="pager cat-pager" aria-label="Pages">${pg > 1 ? `<a href="${url({ page: pg - 1 })}" rel="prev">← Previous</a>` : ''}<span class="muted small">Page ${pg} of ${num(pages)}</span>${pg < pages ? `<a href="${url({ page: pg + 1 })}" rel="next">Next →</a>` : ''}</nav>` : '';
    res.innerHTML = summary + body + pager;
    setMeta(`${st.ind === 'all' ? 'Indian' : INDS[st.ind].name} ${noun}`, `Every ${where} ${noun.replace(/s$/, '')} in the SACI catalogue, from TMDB.`);
  }

  const id = location.pathname.slice(BASE.length).match(/^\/(?:movie|person|company|actors|directors|studios)\/(?:[^/]*-)?(\d+)\/?$/)?.[1] ?? P.get('id') ?? P.get('slug')?.match(/(\d+)$/)?.[1];
  const run = { film: () => film(id), person: () => person(id), company: () => company(id), browse }[KIND];
  if (KIND !== 'browse' && !/^\d+$/.test(id ?? '')) return fail('This link does not name a catalogue record.');
  run().catch(() => fail('The catalogue could not be loaded. Please try again.'));
})();
