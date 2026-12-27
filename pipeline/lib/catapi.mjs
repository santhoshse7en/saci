// Catalogue data API: the one gate in front of data/cat (Pages Function functions/data/cat and pipeline/serve.mjs).
// The raw shards (all records of one kind in 64–128 files) and the full browse lists are never served to clients:
// a request gets one record (/data/cat/r/<kind>/<id>.json) or one page of one list (/data/cat/list?…). Bulk copying
// then costs one request per record or per 60 rows, which the per-client rate limit and the bot screen slow down.
// Public pages stay scrapable one at a time by design; this protects the dataset as a whole, not any single page.
// site/assets/catalog.js is the client. The edge resolver (lib/routes.mjs) reads shards through env.ASSETS, not here.

export const PER = 60, KINDS = ['films', 'actors', 'directors', 'companies'], RECORD_KINDS = ['films', 'people', 'companies'];
export const LIMIT = { window: 60_000, max: 240 }; // per client per isolate: a reader opens a few records a minute

// Automation libraries and headless browsers. Search crawlers are allowed (the catalogue templates are noindex anyway).
const BOT = /\b(curl|wget|python|aiohttp|httpx|scrapy|go-http-client|okhttp|java\/|libwww|httpclient|node-fetch|axios|undici|got\/|headlesschrome|phantomjs|puppeteer|playwright|selenium|colly|crawler|spider|scrap)/i;
const SEARCH = /\b(googlebot|bingbot|duckduckbot|applebot|yandexbot|baiduspider)\b/i;

const norm = s => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// Spelling variants of transliterated names differ mostly in doubled letters (Baahubali, Bahubali): fold them to one. Digits stay.
// Same rule as the quick search (site/assets/app.js); tests/search.test.mjs holds the two together.
const fold = s => s.replace(/([a-z])\1+/g, '$1');
// Folded and without spaces, so "shahrukh" finds "Shah Rukh Khan": five letters or more, starting where a word starts.
const joined = (text, words) => { const j = fold(words.join('')); return j.length > 4 && fold(text.replace(/ /g, '')).includes(j) && text.split(' ').some((w, i, a) => fold(a.slice(i).join('')).startsWith(j)); };
// The initials of a name of three words or more ("srk", "ddlj").
const initials = (text, words) => words.length === 1 && words[0].length > 2 && text.split(' ').map(w => w[0]).join('') === words[0];
// 2 = every word as typed, 1 = every word once folded (a word folded below 3 letters must match as typed) or joined, 0.5 = initials, 0 = no match.
export const nameMatch = (name, q) => {
  const text = norm(name), words = norm(q).split(' '); if (words.every(w => text.includes(w))) return 2;
  const folded = fold(text); return words.every(w => { const v = fold(w); return v.length < 3 ? text.includes(w) : folded.includes(v); }) || joined(text, words) ? 1 : initials(text, words) ? 0.5 : 0;
};
// The rows whose name (at position n) answers the search. Initials count only when no name does.
const matching = (rows, q, n) => { const m = rows.map(r => [r, nameMatch(r[n], q)]).filter(x => x[1]), named = m.filter(x => x[1] >= 1); return (named.length ? named : m).map(x => x[0]); };

// How well a list answers a search, for picking which list to open: [level, names at stake].
// Level 5 = a name that is the search, 4 = one that begins with it, 3 = one whose words start with the typed words,
// 2 = the same on a close spelling, 1 = letters inside a word only, 0 = no match. On an equal level the list with more
// matching names answers better ("bahubali": five films, one actor); two full names tie, and the first list keeps it.
const listFit = (rows, q) => {
  const typed = norm(q); if (!typed || !rows.length) return [0, 0];
  const starts = (text, words) => words.every(w => ` ${text}`.includes(` ${w}`)), words = typed.split(' '), close = words.map(fold), usable = close.every(w => w.length > 2);
  let level = 1, asTyped = 0, near = 0;
  for (const r of rows) {
    const t = norm(r[1]); if (t === typed) return [5, 0];
    if (starts(t, words)) { asTyped++; level = Math.max(level, t.startsWith(typed) ? 4 : 3); } else if ((usable && starts(fold(t), close)) || joined(t, words)) near++;
  }
  return asTyped ? [level, asTyped] : near ? [2, near] : [1, rows.length];
};

// Who may read: a same-origin fetch from a SACI page (Sec-Fetch-Site, else Referer) by a browser-like client.
// Returns null (allowed) or the reason for a 403. Headers can be forged; this screens out default scraping tools.
export function screen(headers, host) {
  const ua = headers.get('user-agent') ?? '';
  if (!ua) return 'no-user-agent';
  if (BOT.test(ua) && !SEARCH.test(ua)) return 'automation-user-agent';
  const site = headers.get('sec-fetch-site');
  if (site) return site === 'same-origin' ? null : 'cross-site';
  const ref = headers.get('referer');
  try { return ref && new URL(ref).host === host ? null : 'no-referer'; } catch { return 'no-referer'; }
}

// Fixed-window counter per client key. State lives in one isolate, so it throttles a heavy client on one edge
// location; the Cloudflare rate-limiting rule in docs/OPERATIONS.md is the account-wide limit.
export function limiter({ window, max } = LIMIT, now = () => Date.now()) {
  const hits = new Map();
  return key => {
    const t = now(), h = hits.get(key);
    if (!h || t - h.start >= window) { if (hits.size > 10_000) hits.clear(); hits.set(key, { start: t, n: 1 }); return 0; }
    h.n++; return h.n > max ? Math.ceil((h.start + window - t) / 1000) : 0;
  };
}

// One page of a browse list. rows: lists/<ind>-<kind>.json. Same filters and sorts the browse page offers.
// Films: [id, title, poster, year, date, genres, saci, status]; people and studios: [id, name, pic, n, y0, y1, saci].
// Films open on the latest releases; films still to come, or without a date, follow them.
export function listPage(rows, { kind, q = '', sort = '', y = 0, p = 1, today = new Date().toISOString().slice(0, 10) }) {
  const film = kind === 'films';
  if (norm(q)) rows = matching(rows, q, 1);
  const out = r => r[3] && (!r[7] || r[7] === 'Released') && (r[4] ? r[4] <= today : r[3] <= +today.slice(0, 4));
  if (film && y) rows = rows.filter(r => r[3] === y && out(r)); // a year is its releases (as /releases)
  if (film) { if (!sort) rows = [...rows.filter(out), ...rows.filter(r => !out(r))]; else if (sort === 'old') rows = [...rows.filter(out).reverse(), ...rows.filter(r => !out(r))]; else if (sort === 'az') rows = rows.slice().sort((a, b) => a[1].localeCompare(b[1])); }
  else if (sort === 'az') rows = rows.slice().sort((a, b) => a[1].localeCompare(b[1]));
  else if (sort === 'recent') rows = rows.slice().sort((a, b) => (b[5] ?? 0) - (a[5] ?? 0) || b[3] - a[3]);
  const pages = Math.max(1, Math.ceil(rows.length / PER)), page = Math.min(Math.max(1, p | 0), pages);
  return { total: rows.length, fit: listFit(rows, q), page, pages, per: PER, rows: rows.slice((page - 1) * PER, page * PER) };
}

// The Films page (/films): one page of the film archive, lists/archive.json (built by lib/filmspage.mjs archiveData).
// data: { inds, people, studios, az, rows }, rows newest first, undated last; az = row positions in title order.
// Row: [id, title, poster, year, date, path, status, industries, language, directors, studios, gross, gross disputed,
// verdict, verdict disputed, genres, box-office list records]. directors and studios are positions in the name lists.
// status null = Released; path null = the catalogue path the client builds; gross and verdict null = none on record.
export const UPCOMING = ['Upcoming', 'Planned', 'In Production', 'Post Production'];
export function archivePage(data, { ind = 'all', q = '', dir = '', co = '', sort = '', from = 0, to = 0, lang = '', genre = '', box = '', verdict = '', st = '', p = 1 } = {}) {
  const has = (names, text) => { const hit = new Set(); names.forEach((x, i) => { if (nameMatch(x, text)) hit.add(i); }); return hit; };
  const D = norm(dir) ? has(data.people, dir) : null, C = norm(co) ? has(data.studios, co) : null, Q = norm(q);
  const keep = r => (ind === 'all' || r[7].includes(ind)) && (st === 'all' || (st === 'upcoming' ? UPCOMING.includes(r[6]) : !r[6] || r[6] === 'Released'))
    && (!from || (r[3] && r[3] >= from)) && (!to || (r[3] && r[3] <= to)) && (!lang || r[8] === lang) && (!genre || r[15].includes(genre)) && (!verdict || r[13] === verdict)
    && (!box || (box === 'gross' ? r[11] != null : r[16] > 0)) && (!D || r[9].some(i => D.has(i))) && (!C || r[10].some(i => C.has(i))) && (!Q || nameMatch(r[1], q));
  let rows = (sort === 'az' || sort === 'za' ? data.az.map(i => data.rows[i]) : data.rows).filter(keep);
  if (sort === 'za') rows.reverse();
  else if (sort === 'old') rows = [...rows.filter(r => r[3]).reverse(), ...rows.filter(r => !r[3])];
  else if (sort === 'gross' || sort === 'low') rows.sort((a, b) => (a[11] == null) - (b[11] == null) || (sort === 'low' ? a[11] - b[11] : b[11] - a[11])); // no figure sorts last either way
  const pages = Math.max(1, Math.ceil(rows.length / PER)), page = Math.min(Math.max(1, p | 0), pages);
  return { total: rows.length, page, pages, per: PER, rows: rows.slice((page - 1) * PER, page * PER).map(r => { const o = r.slice(); o[9] = r[9].map(i => data.people[i]); o[10] = r[10].map(i => data.studios[i]); return o; }) };
}

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': status === 200 ? 'private, max-age=3600' : 'no-store', 'x-robots-tag': 'noindex', ...extra } });

// Handle one /data/cat request. io.asset(path) -> Promise<object|null> reads an export file (bypassing this gate);
// io.log(event) records a refusal for monitoring. Returns a Response, or null when the path is not ours.
export async function handle(request, io, allow) {
  const u = new URL(request.url), p = u.pathname;
  if (!p.startsWith('/data/cat/')) return null;
  const why = screen(request.headers, u.host);
  if (why) { io.log?.({ event: 'catalogue_refused', why, path: p }); return json({ error: 'Not available' }, 403); }
  const wait = allow(request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for') ?? 'local');
  if (wait) { io.log?.({ event: 'catalogue_throttled', path: p }); return json({ error: 'Too many requests' }, 429, { 'retry-after': String(wait) }); }
  const meta = await io.asset('/data/cat/meta.json');
  if (!meta) return json({ error: 'Catalogue missing' }, 503);
  if (p === '/data/cat/meta.json') return json({ industries: meta.industries, counts: meta.counts, totals: meta.totals, snapshot: meta.snapshot, source: meta.source });
  const rec = p.match(/^\/data\/cat\/r\/(films|people|companies)\/(\d{1,9})\.json$/);
  if (rec) {
    const [, kind, id] = rec, n = meta.shards?.[kind]; if (!n) return json({ error: 'Not found' }, 404);
    const r = (await io.asset(`/data/cat/${kind}/${Number(id) % n}.json`))?.[id];
    return r ? json(r) : json({ error: 'Not found' }, 404);
  }
  if (p === '/data/cat/list') {
    const q = u.searchParams, ind = q.get('ind') ?? 'all', kind = q.get('kind');
    if (kind === 'archive') {
      const data = await io.asset('/data/cat/lists/archive.json'); if (!data) return json({ error: 'Not found' }, 404);
      if (ind !== 'all' && !data.inds.includes(ind)) return json({ error: 'Unknown list' }, 400);
      const o = { ind }; for (const k of ['q', 'dir', 'co', 'sort', 'lang', 'genre', 'box', 'verdict', 'st']) o[k] = (q.get(k) ?? '').slice(0, 80);
      for (const k of ['from', 'to', 'p']) o[k] = +q.get(k) || 0;
      return json(archivePage(data, o));
    }
    if (!KINDS.includes(kind) || !(ind === 'all' || meta.industries?.includes(ind))) return json({ error: 'Unknown list' }, 400);
    const rows = await io.asset(`/data/cat/lists/${ind}-${kind}.json`); if (!rows) return json({ error: 'Not found' }, 404);
    return json(listPage(rows, { kind, q: (q.get('q') ?? '').slice(0, 80), sort: q.get('sort') ?? '', y: +q.get('y') || 0, p: +q.get('p') || 1 }));
  }
  return json({ error: 'Not found' }, 404); // raw shards and full lists are not served
}
