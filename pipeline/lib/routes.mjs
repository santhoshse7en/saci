// One source of truth for entity URLs and breadcrumbs. Used by the export (catalogue links to SACI
// pages), the site renderer, the Pages Functions (functions/) and the local preview (pipeline/serve.mjs).
// site/assets/catalog.js runs in the browser without modules and mirrors slugify and catalogSection; keep them in step.
//
// Canonical entity paths: /actors/<slug>-<id>, /directors/<slug>-<id>, /studios/<slug>-<id>. A SACI page's slug ends
// in its SACI id tail; a catalogue record's ends in its TMDB id. Pages link to the exact path; there are no redirects
// or aliases: any other path is a 404.

export function slugify(s) {
  return String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
}

export const SECTIONS = { actors: 'Actors', directors: 'Directors', studios: 'Studios' };

// A SACI person sits under the role they are ranked in, else the role with more credits (a tie stays with Actors).
export const personSection = p => (p.rank?.actor ? 'actors' : p.rank?.director ? 'directors'
  : (p.filmography?.director?.length ?? 0) > (p.filmography?.acting?.length ?? 0) ? 'directors' : 'actors');
// A catalogue person (TMDB credits): more directing than acting credits puts them under Directors.
export const catalogSection = r => ((r?.credits ?? []).filter(c => c.jobs?.some(j => j.j === 'Director')).length > (r?.credits ?? []).filter(c => c.act).length ? 'directors' : 'actors');

export const entityPath = (section, slug) => `/${section}/${slug}`;
export const catalogPath = (section, id, name) => `/${section}/${[slugify(name), id].filter(Boolean).join('-')}`;
// Home › Category › Name. Every step but the last is a link (see crumbNav in 12_site.mjs and catalog.js).
// Every film page, whatever its source (SACI, list record, catalogue): Home › <Industry> Cinema › Title (catalog.js mirrors it).
export const movieTrail = (indName, indPath, title, path) => [['Home', '/'], [indName, indPath], [title, path]];
export const entityTrail = (section, name, path) => [['Home', '/'], [SECTIONS[section], `/${section}`], [name, path]];

// Paths the edge resolver handles. /movie/ film pages keep their own rule (catalogRoute).
export const ENTITY_PATH = /^\/(actors|directors|studios)\/([^/]+?)\/?$/;
export const CATALOG_PATH = /^\/(movie|actors|directors|studios)\/(?:[^/]*-)?\d+\/?$/;

// Resolve an entity path the static site could not serve: a catalogue record at its exact canonical path renders the
// catalogue template. io.record(kind, id) -> Promise<record|null> from the catalogue shards (kind 'people' | 'companies').
// Returns { template } or null (404). A record with a SACI page, a wrong section or another slug is not served here.
export async function resolveEntity(pathname, io) {
  const m = pathname.match(ENTITY_PATH); if (!m) return null;
  const [, seg, slug] = m, here = `/${seg}/${slug}`.replace(/\/$/, ''), id = slug.match(/(?:^|-)(\d+)$/)?.[1]; if (!id) return null;
  const kind = seg === 'studios' ? 'companies' : 'people', r = await io.record(kind, id); if (!r) return null;
  const target = r.saci ?? catalogPath(kind === 'companies' ? 'studios' : catalogSection(r), id, r.n);
  return target === here ? { template: `/cinema/${kind === 'companies' ? 'company' : 'person'}` } : null;
}

// /movie/<slug>-<TMDB id>: a pre-rendered SACI or list-record film page wins; any other such path renders the catalogue film template.
export const catalogRoute = kind => async ({ request, env, next }) => {
  const res = await next();
  if (res.status !== 404 || !CATALOG_PATH.test(new URL(request.url).pathname)) return res;
  const page = await env.ASSETS.fetch(new URL(`/cinema/${kind}`, request.url));
  return page.ok ? new Response(page.body, { status: 200, headers: page.headers }) : res;
};

// Pages Functions glue: pre-rendered pages answer first; a 404 under an entity path is resolved here.
let shardCount = null;
export const pagesEntityRoute = async ({ request, env, next }) => {
  const u = new URL(request.url), res = await next();
  if (res.status !== 404) return res;
  const get = async p => { const r = await env.ASSETS.fetch(new URL(p, u)); return r.ok ? r.json() : null; };
  const io = {
    record: async (kind, id) => { shardCount ??= (await get('/data/cat/meta.json'))?.shards; if (!shardCount?.[kind]) return null; return (await get(`/data/cat/${kind}/${Number(id) % shardCount[kind]}.json`))?.[id] ?? null; },
  };
  const out = await resolveEntity(u.pathname, io);
  if (out?.template) { const page = await env.ASSETS.fetch(new URL(out.template, u)); return new Response(page.body, { status: 200, headers: page.headers }); }
  return res;
};
