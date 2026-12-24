// GitHub Pages only: it cannot run functions/, so this does their work in the browser with the same modules
// (pipeline/lib/catapi.mjs and routes.mjs, copied to assets/ by pages-base.mjs, which also fills in __BASE__).
//  1. /data/cat/r/… and /data/cat/list are answered from the published catalogue files.
//  2. On 404.html: a film, person or studio path that names a catalogue record opens its template at that address.
(() => {
  const BASE = '__BASE__', me = document.currentScript, root = document.documentElement;
  if (!window.saciCatalogue) {
    const get = window.fetch.bind(window), files = new Map();
    const asset = p => { if (!files.has(p)) { const r = get(BASE + p).then(x => { if (x.ok) return x.json(); if (x.status === 404) return null; throw new Error(x.status); }); files.set(p, r); r.catch(() => files.delete(p)); } return files.get(p); };
    const record = async (kind, id) => { const n = (await asset('/data/cat/meta.json'))?.shards?.[kind]; return n ? (await asset(`/data/cat/${kind}/${Number(id) % n}.json`))?.[id] ?? null : null; };
    window.saciCatalogue = { get, record };
    window.fetch = async (input, init) => {
      const u = new URL(input?.url ?? input, location.href);
      if (u.origin !== location.origin || !u.pathname.startsWith(`${BASE}/data/cat/`)) return get(input, init);
      const { handle } = await import(`${BASE}/assets/catapi.mjs`);
      return handle({ url: u.origin + u.pathname.slice(BASE.length) + u.search, headers: new Headers({ 'user-agent': 'SACI page', 'sec-fetch-site': 'same-origin' }) }, { asset }, () => 0);
    };
  }
  if (!me.hasAttribute('data-404')) return;
  const path = location.pathname.slice(BASE.length), film = path.match(/^\/movie\/(?:[^/]*-)?(\d+)\/?$/);
  if (!film && !/^\/(actors|directors|studios)\/(?:[^/]*-)?\d+\/?$/.test(path)) return;
  const show = () => { root.style.visibility = ''; }, { get, record } = window.saciCatalogue;
  root.style.visibility = 'hidden'; const slow = setTimeout(show, 6000); // never leave a blank page behind
  (async () => {
    const template = film ? (await record('films', film[1])) && '/cinema/film' : (await (await import(`${BASE}/assets/routes.mjs`)).resolveEntity(path, { record }))?.template;
    const page = template && await get(`${BASE}${template}.html`);
    if (!page?.ok) return show();
    const html = await page.text(); clearTimeout(slow);
    document.open(); document.write(html); document.close();
  })().catch(show);
})();
