// Films page (/films). The first part renders cards, table rows and the pager from the rows of the data gate
// (pipeline/lib/catapi.mjs archivePage); pipeline/12_site.mjs runs it with node:vm for the page that ships in the HTML.
// The second part is the browser: search, filters, sorting, pages and view. The state lives in the URL, so Back from a
// film returns to the same list; the view is remembered per browser. The industry follows the shared selector (#gind).
(g => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const num = v => Number(v).toLocaleString('en-IN'), cr = v => `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })} cr`;
  const vcls = v => `v v-${v.toLowerCase().replace(/\s+/g, '-')}`;
  // H: { hrefOf(row), img(path, size), names: { ind: { slug: name }, lang: { code: name } } }
  const inds = (r, H) => r[7].map(s => H.names.ind[s]).filter(Boolean), lang = (r, H) => H.names.lang[r[8]] ?? '';
  const poster = (r, H, w, h, eager) => r[2] ? `<img src="${esc(H.img(r[2], w > 100 ? 'w185' : 'w92'))}"${w > 100 ? ` srcset="${esc(H.img(r[2], 'w185'))} 185w, ${esc(H.img(r[2], 'w342'))} 342w" sizes="(max-width:600px) 46vw, 200px"` : ''} alt="${w > 100 ? `Poster of ${esc(r[1])}` : ''}" width="${w}" height="${h}"${eager ? '' : ' loading="lazy"'} decoding="async">` : `<span class="fx-np" aria-hidden="true">${w > 100 ? `<b>${esc(r[1])}</b><small>No poster</small>` : ''}</span>`;
  const state = r => r[6] ? `<span class="fx-st">${esc(r[6])}</span>` : '';
  const card = (r, H, i) => { const I = inds(r, H), L = lang(r, H);
    return `<li><a class="fx-card" href="${esc(H.hrefOf(r))}"><span class="fx-po">${poster(r, H, 185, 278, i < 6)}${state(r)}</span><span class="fx-b"><b class="fx-ti">${esc(r[1])}</b><span class="fx-m">${[r[3] ?? 'Year unknown', I.slice(0, 2).join(', ') || null, L && !I.includes(L) ? L : null].filter(Boolean).map(esc).join(' · ')}</span>${r[9].length ? `<span class="fx-d"><span class="sr">Directed by </span>${esc(r[9].slice(0, 2).join(', '))}</span>` : ''}${r[11] != null || r[13] ? `<span class="fx-g">${r[11] != null ? `<b>${esc(cr(r[11]))}</b>${r[12] ? ' <i>Disputed</i>' : ''}` : ''}${r[13] ? `<span class="${vcls(r[13])}">${esc(r[13])}${r[14] && !r[12] ? ' <i>Disputed</i>' : ''}</span>` : ''}</span>` : ''}</span></a></li>`; };
  const grid = (rows, H) => `<ul class="fx-grid">${rows.map((r, i) => card(r, H, i)).join('')}</ul>`;
  const none = '<span class="muted" aria-hidden="true">—</span><span class="sr">Not available</span>';
  const th = (l, cls, s, sort) => { const [a, b] = s ?? [], on = s && s.includes(sort); return `<th scope="col"${cls ? ` class="${cls}"` : ''}${on ? ` aria-sort="${sort === 'old' || sort === 'az' || sort === 'low' ? 'ascending' : 'descending'}"` : ''}>${s ? `<button type="button" data-sort="${sort === a ? b : a}">${l}</button>` : l}</th>`; };
  const table = (rows, H, sort = '') => `<div class="tw fx-tw"><table class="t fx-t sortable"><caption class="sr">Films matching your search and filters</caption><thead><tr>${th('Film', '', ['az', 'za'], sort)}${th('Year', 'num', ['', 'old'], sort)}${th('Industry', 'fx-c1')}${th('Language', 'fx-c3')}${th('Director', 'fx-c1')}${th('Production house', 'fx-c2')}${th('Verdict', 'fx-c2')}${th('Worldwide gross', 'num', ['gross', 'low'], sort)}</tr></thead><tbody>${rows.map(r => `<tr><th scope="row"><a href="${esc(H.hrefOf(r))}">${poster(r, H, 40, 60)}<span><b>${esc(r[1])}</b>${state(r)}<small>${[inds(r, H).slice(0, 2).join(', '), r[9][0]].filter(Boolean).map(esc).join(' · ')}</small></span></a></th><td class="num">${r[3] ?? none}</td><td class="fx-c1">${esc(inds(r, H).join(', ')) || none}</td><td class="fx-c3">${esc(lang(r, H)) || none}</td><td class="fx-c1">${esc(r[9].slice(0, 2).join(', ')) || none}</td><td class="fx-c2">${esc(r[10].slice(0, 2).join(', ')) || none}${r[10].length > 2 ? ` <span class="muted">+${r[10].length - 2}</span>` : ''}</td><td class="fx-c2">${r[13] ? `<span class="${vcls(r[13])}">${esc(r[13])}</span>${r[14] ? '<small>Disputed</small>' : ''}` : none}</td><td class="num">${r[11] != null ? `${esc(cr(r[11]))}${r[12] ? '<small>Disputed</small>' : ''}` : none}</td></tr>`).join('')}</tbody></table></div>`;
  const pager = d => { if (d.pages < 2) return ''; const p = d.page, l = [...new Set([1, p - 1, p, p + 1, d.pages])].filter(x => x >= 1 && x <= d.pages).sort((a, b) => a - b);
    const b = (to, t, x = '') => `<button type="button" data-p="${to}"${x}>${t}</button>`;
    return `${b(p - 1, '← Previous', p === 1 ? ' disabled' : ' aria-label="Previous page"')}<span class="fx-pn">${l.map((x, i) => `${i && x - l[i - 1] > 1 ? '<span aria-hidden="true">…</span>' : ''}${b(x, num(x), x === p ? ' aria-current="page"' : ` aria-label="Page ${num(x)}"`)}`).join('')}</span><span class="fx-pc">Page ${num(p)} of ${num(d.pages)}</span>${b(p + 1, 'Next →', p === d.pages ? ' disabled' : ' aria-label="Next page"')}`; };
  g.SACIFilms = { grid, table, pager, cr };

  if (typeof document === 'undefined') return;
  const $ = id => document.getElementById(id), out = $('fx-out'), form = $('fx-f'); if (!out || !form) return;
  const BASE = new URL(document.currentScript?.src ?? '/assets/', location.href).pathname.replace(/\/assets\/.*$/, '');
  const names = JSON.parse(document.querySelector('[data-films-names]').dataset.filmsNames);
  const slug = s => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, ''); // as lib/routes.mjs slugify
  const H = { names, img: (p, s) => `https://image.tmdb.org/t/p/${s}${p}`, hrefOf: r => BASE + (r[5] ?? `/${'movie'}/${[slug(r[1]), r[0]].filter(Boolean).join('-')}`) };
  const q = $('fx-q'), sortEl = $('fx-sort'), pg = $('fx-pg'), chips = $('fx-chips'), countEl = $('fx-n'), hint = $('fx-hint'), more = document.querySelector('.fx-fb'), gind = $('gind');
  const KEYS = ['q', 'from', 'to', 'box', 'verdict', 'lang', 'genre', 'st', 'dir', 'co'], field = k => k === 'q' ? q : form.elements[k];
  const ind = () => gind?.querySelector('[aria-pressed=true]')?.dataset.v ?? 'all';
  const S = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  let view = S.get('saci-films-view') === 'table' ? 'table' : 'grid', page = 1, last = null, ctl = null, shown = 'all|';

  const readUrl = () => { const u = new URLSearchParams(location.search); for (const k of KEYS) { const el = field(k), v = u.get(k) ?? ''; el.value = v; if (el.value !== v) el.value = ''; } sortEl.value = u.get('sort') ?? ''; if (sortEl.selectedIndex < 0) sortEl.value = ''; page = Math.max(1, +u.get('p') || 1); };
  const val = k => { const v = String(field(k).value).trim(); return (k === 'from' || k === 'to') && !/^(18|19|20)\d\d$/.test(v) ? '' : v; };
  const state_ = () => { const u = new URLSearchParams(); for (const k of KEYS) if (val(k)) u.set(k, val(k)); if (sortEl.value) u.set('sort', sortEl.value); if (page > 1) u.set('p', page); return u; };
  const writeUrl = push => { const u = state_(), old = new URLSearchParams(location.search).get('ind'), v = ind(); if (old || v !== 'all') u.set('ind', v); const s = u.toString(), to = `${location.pathname}${s ? `?${s}` : ''}`; if (to !== location.pathname + location.search) history[push ? 'pushState' : 'replaceState'](null, '', to); };

  const LABEL = { q: v => `Title: ${v}`, from: v => `From ${v}`, to: v => `To ${v}`, dir: v => `Director: ${v}`, co: v => `Production house: ${v}` };
  const drawChips = () => { const on = KEYS.filter(val), i = ind();
    chips.innerHTML = [...(i !== 'all' ? [['ind', `${names.ind[i] ?? i} cinema`]] : []), ...on.map(k => [k, LABEL[k] ? LABEL[k](val(k)) : field(k).selectedOptions[0].textContent])].map(([k, l]) => `<button type="button" class="chip" data-x="${k}" aria-label="Remove filter: ${esc(l)}">${esc(l)} <span aria-hidden="true">×</span></button>`).join('') + (on.length || i !== 'all' ? '<button type="button" class="linkbtn" data-x="*">Reset all</button>' : '');
    chips.hidden = !on.length && i === 'all'; const c = more.querySelector('.fx-c'), n = on.filter(k => k !== 'q').length; c.hidden = !n; c.innerHTML = n ? `${n}<span class="sr"> active</span>` : ''; };
  const what = () => ({ '': 'released film', upcoming: 'upcoming film', all: 'film' })[val('st')] ?? 'film';
  const draw = d => { last = d; out.classList.remove('fx-wait'); out.removeAttribute('aria-busy');
    const t = `${num(d.total)} ${what()}${d.total === 1 ? '' : 's'}`; countEl.textContent = d.pages > 1 ? `${t}, showing ${num((d.page - 1) * d.per + 1)}–${num((d.page - 1) * d.per + d.rows.length)}` : t;
    hint.textContent = val('q') ? `${d.total ? t : 'No matches'}` : '';
    out.innerHTML = d.rows.length ? (view === 'table' ? table(d.rows, H, sortEl.value) : grid(d.rows, H))
      : `<div class="fx-empty"><h3>${val('q') ? `No film titled “${esc(val('q'))}” here` : 'No films match these filters'}</h3><p class="muted">${val('q') ? 'Check the spelling, try part of the title, or remove a filter.' : 'Remove a filter or widen the years to see more.'}${!val('st') ? ' Announced films are under Release status, Upcoming.' : ''}</p><button type="button" class="btn btn-soft" data-x="*">Reset all</button></div>`;
    pg.innerHTML = pager(d); };
  const skeleton = () => { out.setAttribute('aria-busy', 'true'); out.classList.add('fx-wait'); countEl.textContent = 'Loading films…'; };
  const load = async ({ push = false, focus = false } = {}) => {
    writeUrl(push); drawChips();
    const u = state_(); u.set('kind', 'archive'); u.set('ind', ind()); const key = `${ind()}|${state_()}`; ctl?.abort(); const my = ctl = new AbortController();
    const slow = setTimeout(skeleton, last || out.classList.contains('fx-wait') ? 150 : 0);
    try { let d = null; try { const c = JSON.parse(sessionStorage.getItem('saci-films')); if (c?.k === key) d = c.d; } catch {}
      if (!d) { const r = await fetch(`/data/cat/list?${u}`, { signal: my.signal }); if (!r.ok) throw new Error(r.status); d = await r.json(); try { sessionStorage.setItem('saci-films', JSON.stringify({ k: key, d })); } catch {} }
      clearTimeout(slow); if (my !== ctl) return; page = d.page; shown = key; draw(d);
      if (focus) { $('find').scrollIntoView(); $('fx-h').focus({ preventScroll: true }); }
    } catch (e) { clearTimeout(slow); if (e.name === 'AbortError' || my !== ctl) return; out.classList.remove('fx-wait'); out.removeAttribute('aria-busy'); countEl.textContent = 'Films could not be loaded'; hint.textContent = ''; pg.innerHTML = '';
      out.innerHTML = `<div class="fx-empty" role="alert"><h3>The film list could not be loaded</h3><p class="muted">${e.message === '429' ? 'Too many requests in a short time. Wait a minute, then try again.' : 'Check your connection and try again.'} Films by year are also on <a href="${BASE}/${'releases'}">Releases</a>.</p><button type="button" class="btn btn-soft" data-retry>Try again</button></div>`; }
  };
  let timer = 0; const soon = (ms = 0) => { clearTimeout(timer); page = 1; timer = setTimeout(load, ms); };
  const setView = v => { view = v; S.set('saci-films-view', v); document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v))); };
  const reset = k => { if (k === '*') { KEYS.forEach(x => { field(x).value = ''; }); if (ind() !== 'all') { gind.querySelector('[data-v=all]').click(); return; } } else if (k === 'ind') { gind.querySelector('[data-v=all]').click(); return; } else field(k).value = ''; soon(); };

  form.addEventListener('submit', e => { e.preventDefault(); soon(); $('find').scrollIntoView({ block: 'start' }); });
  q.addEventListener('input', () => soon(280)); q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); soon(); $('find').scrollIntoView({ block: 'start' }); } });
  form.addEventListener('input', e => soon(e.target.tagName === 'SELECT' ? 0 : 400));
  sortEl.addEventListener('change', () => soon());
  more.addEventListener('click', () => { const o = more.getAttribute('aria-expanded') !== 'true'; more.setAttribute('aria-expanded', String(o)); form.classList.toggle('open', o); });
  document.querySelector('.fx-view').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (!b || b.dataset.view === view) return; setView(b.dataset.view); last ? draw(last) : load(); });
  gind?.addEventListener('change', () => soon());
  // an industry bar is handled by app.js, which sets the selector without a change event; reload the list after it has
  document.addEventListener('click', e => { if (!e.target.closest('main [data-ind-pick]')) return; clearTimeout(timer); page = 1; timer = setTimeout(() => load({ focus: true })); });
  document.addEventListener('click', e => { const t = e.target.closest('[data-x],[data-p],[data-sort],[data-retry],[data-dec],[data-genre]'); if (!t || !t.closest('main')) return; const d = t.dataset;
    if (d.x) { reset(d.x); countEl.tabIndex = -1; countEl.focus({ preventScroll: true }); }
    else if (d.p) { page = +d.p; load({ push: true, focus: true }); }
    else if (d.sort != null) { sortEl.value = d.sort; soon(); }
    else if (d.retry != null) load();
    else { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (d.dec) { field('from').value = d.dec; field('to').value = +d.dec + 9; } else field('genre').value = d.genre; page = 1; load({ push: true, focus: true }); } });
  addEventListener('popstate', () => { const i = new URLSearchParams(location.search).get('ind') ?? 'all'; if (i !== ind()) { [...gind?.querySelectorAll('[data-v]') ?? []].find(b => b.dataset.v === i)?.click(); clearTimeout(timer); } readUrl(); load(); });

  $('fx-h').tabIndex = -1; readUrl(); setView(view);
  if (form.elements.lang.value || form.elements.genre.value || form.elements.st.value || val('dir') || val('co')) more.click();
  const start = () => { if (`${ind()}|${state_()}` !== shown || view === 'table') load(); else drawChips(); };
  start(); if (document.prerendering) document.addEventListener('prerenderingchange', () => setTimeout(start), { once: true });
})(globalThis);
